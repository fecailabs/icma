mod shell;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![shell::info])
        .run(tauri::generate_context!())
        .expect("icma ide başlatılamadı");
}
