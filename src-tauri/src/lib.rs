use serde::Serialize;
use std::process::Command;

#[derive(Serialize)]
struct Hardware {
    gpu: Option<String>,
    vram_gb: Option<f64>,
    ram_gb: f64,
}

/// Reads "name, memory in MiB" for the largest NVIDIA card.
/// Other vendors have no common tool, so they come back as `None`
/// and the user sets the amount by hand on the Models page.
fn nvidia() -> Option<(String, f64)> {
    let mut cmd = Command::new("nvidia-smi");
    cmd.args(["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // no console window
    }
    parse_nvidia(&String::from_utf8_lossy(&cmd.output().ok()?.stdout))
}

fn parse_nvidia(text: &str) -> Option<(String, f64)> {
    text.lines()
        .filter_map(|line| {
            let (name, mib) = line.rsplit_once(',')?;
            Some((name.trim().to_string(), mib.trim().parse::<f64>().ok()? / 1024.0))
        })
        .max_by(|a, b| a.1.total_cmp(&b.1))
}

#[tauri::command(async)]
fn hardware() -> Hardware {
    let mut sys = sysinfo::System::new();
    sys.refresh_memory();
    let gpu = nvidia();
    Hardware {
        vram_gb: gpu.as_ref().map(|g| g.1),
        gpu: gpu.map(|g| g.0),
        ram_gb: sys.total_memory() as f64 / 1_073_741_824.0,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![hardware])
        .run(tauri::generate_context!())
        .expect("error while running WineWood");
}

#[cfg(test)]
mod tests {
    use super::parse_nvidia;

    #[test]
    fn picks_the_largest_card() {
        let got = parse_nvidia("NVIDIA GTX 1650, 4096\nNVIDIA RTX 4070, 12288\n").unwrap();
        assert_eq!(got, ("NVIDIA RTX 4070".to_string(), 12.0));
    }

    #[test]
    fn no_card_is_none() {
        assert!(parse_nvidia("").is_none());
        assert!(parse_nvidia("NVIDIA-SMI has failed").is_none());
    }
}
