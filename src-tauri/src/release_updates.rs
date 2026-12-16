use semver::Version;
use serde::Deserialize;
use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

const REPOSITORY: &str = "lame-winter492/cali";

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<GitHubAsset>,
}

#[derive(Deserialize)]
struct GitHubAsset {
    name: String,
}

#[tauri::command]
pub async fn list_older_releases(app: AppHandle) -> Result<Vec<String>, String> {
    let installer = match std::env::consts::OS {
        "windows" => "Cali-Windows-Setup.exe",
        "macos" => "Cali-macOS.app.tar.gz",
        "linux" => "Cali-Linux.AppImage",
        _ => return Ok(Vec::new()),
    };
    let current = &app.package_info().version;
    let client = reqwest::Client::builder()
        .user_agent("Cali")
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|error| error.to_string())?;
    let mut versions = Vec::new();
    for page in 1.. {
        let releases = client
            .get(format!(
                "https://api.github.com/repos/{REPOSITORY}/releases"
            ))
            .query(&[("per_page", 100), ("page", page)])
            .send()
            .await
            .and_then(reqwest::Response::error_for_status)
            .map_err(|error| error.to_string())?
            .json::<Vec<GitHubRelease>>()
            .await
            .map_err(|error| error.to_string())?;
        let last_page = releases.len() < 100;
        versions.extend(releases.into_iter().filter_map(|release| {
            if release.draft
                || release.prerelease
                || !release
                    .assets
                    .iter()
                    .any(|asset| asset.name == "latest.json")
                || !release.assets.iter().any(|asset| asset.name == installer)
            {
                return None;
            }
            let version = Version::parse(release.tag_name.strip_prefix('v')?).ok()?;
            (version.pre.is_empty() && &version < current).then_some(version)
        }));
        if last_page {
            break;
        }
    }
    versions.sort_unstable_by(|a, b| b.cmp(a));
    versions.dedup();
    Ok(versions
        .into_iter()
        .map(|version| version.to_string())
        .collect())
}

#[tauri::command]
pub async fn install_older_release(app: AppHandle, version: String) -> Result<(), String> {
    let selected = Version::parse(&version).map_err(|error| error.to_string())?;
    if !selected.pre.is_empty() || &selected >= &app.package_info().version {
        return Err("Select an older stable Cali version.".into());
    }
    let endpoint =
        format!("https://github.com/{REPOSITORY}/releases/download/v{selected}/latest.json")
            .parse::<reqwest::Url>()
            .map_err(|error| error.to_string())?;
    let update = app
        .updater_builder()
        .endpoints(vec![endpoint])
        .map_err(|error| error.to_string())?
        .version_comparator(move |current, release| {
            release.version == selected && release.version < current
        })
        .build()
        .map_err(|error| error.to_string())?
        .check()
        .await
        .map_err(|error| error.to_string())?
        .ok_or("The selected release has no matching updater manifest.")?;

    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|error| error.to_string())
}
