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
