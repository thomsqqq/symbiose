#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// Frontend-only shell. The executor backend plugs in here as Tauri commands.
// The HTTP plugin is scoped (see capabilities) to Roblox avatar thumbnails,
// which the webview cannot fetch itself because of CORS.
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .run(tauri::generate_context!())
        .expect("failed to run Symbiose");
}
