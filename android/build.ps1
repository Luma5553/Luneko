$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
Set-Location $PSScriptRoot
$tools=(Resolve-Path ../droid-tools).Path
$jdk="$tools/jdk-17.0.21.1+2/bin"
$bt="$tools/android-15"
$jar="$tools/android-35/android.jar"
$b="$tools/build-$([guid]::NewGuid())"
New-Item -ItemType Directory -Force "$b/gen","$b/classes","$b/dex","../../outputs" | Out-Null
$out="$PSScriptRoot/../../outputs/Luneko-Android-0.2.1-alpha.apk"
& "$bt/aapt2.exe" compile --dir res -o "$b/res.zip"
& "$bt/aapt2.exe" link -o "$b/base.apk" -I $jar --manifest AndroidManifest.xml -A assets --java "$b/gen" "$b/res.zip"
$aar="$tools/webkit-1.12.1.aar"
if(!(Test-Path $aar)){Invoke-WebRequest -Uri https://dl.google.com/dl/android/maven2/androidx/webkit/webkit/1.12.1/webkit-1.12.1.aar -OutFile $aar}
if((Get-FileHash $aar).Hash -ne "18A0A51AD129E0C8563F031D46C8A7E61169F56AE84E562A0D75686941262111"){throw 'Unexpected WebKit AAR'}
$z=[IO.Compression.ZipFile]::OpenRead($aar)
try{[IO.Compression.ZipFileExtensions]::ExtractToFile($z.GetEntry("classes.jar"),"$b/webkit.jar")}finally{$z.Dispose()}
$zx="$tools/zxing-core-3.5.3.jar"
if(!(Test-Path $zx)){Invoke-WebRequest -Uri https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.3/core-3.5.3.jar -OutFile $zx}
if((Get-FileHash $zx).Hash -ne "8D8064C1636FDAEF7189DD9055C7D59950A8940A12F2293956446EC3C109FD82"){throw 'Unexpected ZXing JAR'}
$sources=(Get-ChildItem src,"$b/gen" -Filter *.java -Recurse).FullName
& "$jdk/javac.exe" -encoding UTF-8 -source 8 -target 8 -classpath "$b/webkit.jar;$zx" -bootclasspath "$jar;$bt/core-lambda-stubs.jar" -d "$b/classes" $sources
& "$jdk/jar.exe" cf "$b/code.jar" -C "$b/classes" .
& "$jdk/java.exe" -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $jar --output "$b/dex" "$b/code.jar" "$b/webkit.jar" $zx
& "$jdk/jar.exe" uf "$b/base.apk" -C "$b/dex" classes.dex
& "$bt/zipalign.exe" -f 4 "$b/base.apk" "$b/aligned.apk"
$key="$tools/luneko-debug.jks"
if(!(Test-Path $key)){
 & "$jdk/keytool.exe" -genkeypair -alias luneko -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Luneko Android Prototype" -storepass android -keypass android -keystore $key
}
& "$jdk/java.exe" -jar "$bt/lib/apksigner.jar" sign --ks $key --ks-pass pass:android --out $out "$b/aligned.apk"
& "$jdk/java.exe" -jar "$bt/lib/apksigner.jar" verify --verbose $out
& "$bt/aapt2.exe" dump badging $out | Select-Object -First 14
