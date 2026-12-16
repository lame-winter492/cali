use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

const CLIENT_ID: &str = "34a02cf8f4414e29b15921876da36f9a";
// Shared desktop client identifier and credential distributed with Legendary.
// Account-specific tokens are created only after the user signs in to Epic.
const DESKTOP_CLIENT_CREDENTIAL: &str = "daafbccc737745039dffe53d94fc76cf";
const TOKEN_URL: &str =
    "https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/token";
const LIBRARY_URL: &str = "https://library-service.live.use1a.on.epicgames.com";
const REFRESH_INTERVAL: Duration = Duration::from_secs(600);

static STATE: Mutex<Option<Session>> = Mutex::new(None);
// Serialize connect, refresh and disconnect, especially rotating refresh tokens.
static REQUEST: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[derive(Clone, Default, Deserialize, Serialize)]
struct Session {
    protected_refresh_token: String,
    totals: HashMap<String, u64>,
    last_synced: u64,
    needs_sign_in: bool,
}

#[derive(Serialize)]
pub struct EpicSyncStatus {
    connected: bool,
    last_synced: u64,
    needs_sign_in: bool,
}

#[derive(Deserialize)]
struct Tokens {
    access_token: String,
    refresh_token: String,
    account_id: String,
}

#[derive(Deserialize)]
struct Playtime {
    #[serde(rename = "artifactId")]
    artifact_id: Option<String>,
    #[serde(rename = "totalTime")]
    total_seconds: Option<u64>,
}

fn session_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("epic_account.json"))
        .map_err(|error| error.to_string())
}

fn read(app: &AppHandle) -> Session {
    let mut state = STATE.lock().unwrap_or_else(|error| error.into_inner());
    state
        .get_or_insert_with(|| {
            session_path(app)
                .ok()
                .and_then(|path| fs::read(path).ok())
                .and_then(|data| serde_json::from_slice(&data).ok())
                .unwrap_or_default()
        })
        .clone()
}

fn save(app: &AppHandle, session: Session) -> Result<(), String> {
    let path = session_path(app)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    let bytes = serde_json::to_vec(&session).map_err(|error| error.to_string())?;
    let temp_path = path.with_extension("tmp");
    let mut options = fs::OpenOptions::new();
    options.create(true).truncate(true).write(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options
        .open(&temp_path)
        .and_then(|mut file| file.write_all(&bytes))
        .map_err(|error| error.to_string())?;
    fs::rename(&temp_path, path).map_err(|error| error.to_string())?;
    *STATE.lock().unwrap_or_else(|error| error.into_inner()) = Some(session);
    Ok(())
}

pub fn totals(app: &AppHandle) -> HashMap<String, u64> {
    read(app).totals
}

fn status(session: &Session) -> EpicSyncStatus {
    EpicSyncStatus {
        connected: !session.protected_refresh_token.is_empty() && !session.needs_sign_in,
        last_synced: session.last_synced,
        needs_sign_in: session.needs_sign_in,
    }
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent("Cali")
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|error| error.to_string())
}

async fn get_tokens(
    client: &reqwest::Client,
    grant: &str,
    key: &str,
    value: &str,
) -> Result<Tokens, (bool, String)> {
    let response = client
        .post(TOKEN_URL)
        .basic_auth(CLIENT_ID, Some(DESKTOP_CLIENT_CREDENTIAL))
        .form(&[("grant_type", grant), ("token_type", "eg1"), (key, value)])
        .send()
        .await
        .map_err(|_| (false, "Could not reach Epic sign-in.".into()))?;
    if !response.status().is_success() {
        let rejected = matches!(response.status().as_u16(), 400 | 401 | 403);
        return Err((
            rejected,
            if rejected {
                "Epic rejected the authorization. Connect your account again.".into()
            } else {
                format!("Epic sign-in returned HTTP {}.", response.status().as_u16())
            },
        ));
    }
    response
        .json()
        .await
        .map_err(|_| (false, "Epic returned an invalid sign-in response.".into()))
}

fn parse_code(input: &str) -> Result<String, String> {
    let input = input.trim();
    let code = if input.starts_with('{') {
        serde_json::from_str::<serde_json::Value>(input)
            .ok()
            .and_then(|value| value["authorizationCode"].as_str().map(str::to_owned))
            .unwrap_or_default()
    } else {
        input.trim_matches('"').to_owned()
    };
    if code.len() < 12
        || code.len() > 256
        || !code
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        return Err("Paste the authorizationCode from Epic’s sign-in page.".into());
    }
    Ok(code)
}

fn parse_totals(rows: Vec<Playtime>) -> HashMap<String, u64> {
    let mut totals: HashMap<String, u64> = HashMap::new();
    for row in rows {
        if let (Some(artifact), Some(seconds)) = (row.artifact_id, row.total_seconds) {
            let artifact = artifact.trim().to_ascii_lowercase();
            if !artifact.is_empty() {
                let total = totals.entry(artifact).or_default();
                *total = (*total).max(seconds / 60);
            }
        }
    }
    totals
}

async fn fetch_totals(
    client: &reqwest::Client,
    tokens: &Tokens,
) -> Result<HashMap<String, u64>, String> {
    if tokens.account_id.is_empty() || !tokens.account_id.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Epic returned an invalid account identifier.".into());
    }
    let response = client
        .get(format!(
            "{LIBRARY_URL}/library/api/public/playtime/account/{}/all",
            tokens.account_id
        ))
        .bearer_auth(&tokens.access_token)
        .send()
        .await
        .map_err(|_| "Could not reach Epic’s playtime service.".to_string())?;
    if !response.status().is_success() {
        return Err(format!(
            "Epic playtime returned HTTP {}.",
            response.status().as_u16()
        ));
    }
    response
        .json()
        .await
        .map(parse_totals)
        .map_err(|_| "Epic returned an invalid playtime list.".into())
}

async fn finish_sync(
    app: &AppHandle,
    client: &reqwest::Client,
    tokens: Tokens,
    mut session: Session,
) -> Result<EpicSyncStatus, String> {
    // Persist the rotated credential even if Epic's playtime service is offline.
    session.protected_refresh_token = crate::protect::protect(&tokens.refresh_token)
        .ok_or("Could not protect the Epic sign-in token.")?;
    session.needs_sign_in = false;
    save(app, session.clone())?;
    session.totals = fetch_totals(client, &tokens).await?;
    session.last_synced = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let result = status(&session);
    save(app, session)?;
    let _ = app.emit("playtime-updated", ());
    Ok(result)
}

#[tauri::command]
pub fn epic_sync_status(app: AppHandle) -> EpicSyncStatus {
    status(&read(&app))
}

#[tauri::command]
pub fn open_epic_playtime_login() -> Result<(), String> {
    let mut redirect = reqwest::Url::parse("https://www.epicgames.com/id/api/redirect")
        .map_err(|error| error.to_string())?;
    redirect
        .query_pairs_mut()
        .append_pair("clientId", CLIENT_ID)
        .append_pair("responseType", "code");
    let mut login = reqwest::Url::parse("https://www.epicgames.com/id/login")
        .map_err(|error| error.to_string())?;
    login
        .query_pairs_mut()
        .append_pair("redirectUrl", redirect.as_str());
    crate::commands::open_link(login.to_string())
}

#[tauri::command]
pub async fn connect_epic_playtime(
    app: AppHandle,
    authorization_code: String,
) -> Result<EpicSyncStatus, String> {
    let code = parse_code(&authorization_code)?;
    let _request = REQUEST.lock().await;
    let client = client()?;
    let tokens = get_tokens(&client, "authorization_code", "code", &code)
        .await
        .map_err(|(_, message)| message)?;
    let result = finish_sync(&app, &client, tokens, Session::default()).await;
    if result.is_err() {
        let _ = app.emit("playtime-updated", ());
    }
    result
}

async fn refresh(app: &AppHandle) -> Result<EpicSyncStatus, String> {
    let _request = REQUEST.lock().await;
    let mut session = read(app);
    if !status(&session).connected {
        return Ok(status(&session));
    }
    let token = crate::protect::unprotect(&session.protected_refresh_token)
        .ok_or("Could not read the Epic token. Connect your account again.")?;
    let client = client()?;
    let tokens = match get_tokens(&client, "refresh_token", "refresh_token", &token).await {
        Ok(tokens) => tokens,
        Err((rejected, message)) => {
            if rejected {
                session.needs_sign_in = true;
                save(app, session)?;
            }
            return Err(message);
        }
    };
    finish_sync(app, &client, tokens, session).await
}

#[tauri::command]
pub async fn refresh_epic_playtime(app: AppHandle) -> Result<EpicSyncStatus, String> {
    refresh(&app).await
}

#[tauri::command]
pub async fn disconnect_epic_playtime(app: AppHandle) -> Result<EpicSyncStatus, String> {
    let _request = REQUEST.lock().await;
    let session = Session::default();
    let result = status(&session);
    save(&app, session)?;
    let _ = app.emit("playtime-updated", ());
    Ok(result)
}

pub fn start_sync(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            let _ = refresh(&app).await;
            tokio::time::sleep(REFRESH_INTERVAL).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn imports_epic_seconds_by_artifact_id() {
        let rows = serde_json::from_str(
            r#"[
            {"artifactId":"Fortnite","totalTime":16773480},
            {"artifactId":"fortnite","totalTime":60},
            {"artifactId":"unavailable"}
        ]"#,
        )
        .unwrap();
        assert_eq!(
            parse_totals(rows),
            HashMap::from([("fortnite".into(), 279558)])
        );
    }

    #[test]
    fn accepts_the_epic_response_or_code() {
        let code = "63dd3154bd8b4991b6d521ce2dac5f01";
        assert_eq!(parse_code(code).unwrap(), code);
        assert_eq!(
            parse_code(&format!(r#"{{"authorizationCode":"{code}"}}"#)).unwrap(),
            code
        );
        assert!(parse_code("https://example.com").is_err());
    }
}
