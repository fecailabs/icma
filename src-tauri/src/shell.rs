use serde::Serialize;

#[derive(Serialize)]
pub struct Info {
    version: &'static str,
    os: &'static str,
    arch: &'static str,
    board: String,
    root: String,
}

#[tauri::command]
pub fn info() -> Info {
    Info {
        version: env!("CARGO_PKG_VERSION"),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        board: std::env::var("ICMA_BOARD").unwrap_or_else(|_| "http://127.0.0.1:8787".into()),
        root: std::env::var("ICMA_ROOT")
            .ok()
            .or_else(|| std::env::current_dir().ok().map(|p| p.display().to_string()))
            .unwrap_or_default(),
    }
}
