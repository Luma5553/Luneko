fn main() {
    println!("cargo:rerun-if-changed=luma.ico");
    let out = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    let rc = out.join("luma.rc");
    let obj = out.join("icon.o");
    std::fs::write(&rc, r#"1 ICON "luma.ico"
1 VERSIONINFO
FILEVERSION 2,1,3,0
PRODUCTVERSION 2,1,3,0
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "040904b0"
  BEGIN
   VALUE "FileDescription", "Luneko\0"
   VALUE "ProductName", "Luneko\0"
   VALUE "FileVersion", "2.1.3\0"
   VALUE "ProductVersion", "2.1.3\0"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
  VALUE "Translation", 0x409, 1200
 END
END"#).unwrap();
    if std::env::var("CARGO_CFG_TARGET_ENV").unwrap() == "gnu"
        && std::process::Command::new("windres")
            .arg(rc)
            .arg(&obj)
            .status()
            .is_ok_and(|s| s.success())
    {
        println!("cargo:rustc-link-arg={}", obj.display());
    }
}
