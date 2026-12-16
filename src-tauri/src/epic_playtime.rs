use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

static IMPORTS_LOCK: Mutex<()> = Mutex::new(());

#[derive(Clone, Copy, Deserialize, Serialize)]
pub struct EpicPlaytimeImport {
    total_minutes: u64,
    tracked_minutes_at_import: u64,
}

impl EpicPlaytimeImport {
    pub fn total_with_new_sessions(self, tracked_minutes: u64) -> u64 {
        self.total_minutes
            .saturating_add(tracked_minutes.saturating_sub(self.tracked_minutes_at_import))
    }
}

pub fn tracked_minutes(
    daily_playtime: &HashMap<String, HashMap<String, u32>>,
    game_id: &str,
) -> u64 {
    daily_playtime.get(game_id).map_or(0, |days| {
        days.values().map(|&minutes| u64::from(minutes)).sum()
    })
}

fn imports_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("epic_playtime.json"))
        .map_err(|error| error.to_string())
}

fn read_imports(path: &std::path::Path) -> Result<HashMap<String, EpicPlaytimeImport>, String> {
    match fs::read(path) {
        Ok(data) => serde_json::from_slice(&data).map_err(|error| error.to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(HashMap::new()),
        Err(error) => Err(error.to_string()),
    }
}

pub fn epic_playtime_imports(app: &AppHandle) -> HashMap<String, EpicPlaytimeImport> {
    let _guard = IMPORTS_LOCK
        .lock()
        .unwrap_or_else(|error| error.into_inner());
    imports_path(app)
        .and_then(|path| read_imports(&path))
        .unwrap_or_default()
}

pub fn save_import(
    app: &AppHandle,
    game_id: String,
    total_minutes: Option<u64>,
    tracked_minutes_at_import: u64,
) -> Result<(), String> {
    let _guard = IMPORTS_LOCK
        .lock()
        .unwrap_or_else(|error| error.into_inner());
    let path = imports_path(app)?;
    let mut imports = read_imports(&path)?;
    match total_minutes {
        Some(total_minutes) => {
            imports.insert(
                game_id,
                EpicPlaytimeImport {
                    total_minutes,
                    tracked_minutes_at_import,
                },
            );
        }
        None if imports.remove(&game_id).is_none() => return Ok(()),
        None => (),
    }

    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    let data = serde_json::to_vec_pretty(&imports).map_err(|error| error.to_string())?;
    let temp_path = path.with_extension("tmp");
    fs::write(&temp_path, data).map_err(|error| error.to_string())?;
    fs::rename(&temp_path, &path).map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn imports_total_without_recounting_existing_cali_minutes() {
        let import = EpicPlaytimeImport {
            total_minutes: 240_000,
            tracked_minutes_at_import: 90,
        };
        assert_eq!(import.total_with_new_sessions(90), 240_000);
        assert_eq!(import.total_with_new_sessions(120), 240_030);
        assert_eq!(import.total_with_new_sessions(0), 240_000);
    }
}
