param([string]$Web='dist/web',[string]$OutputName='Yolky-3D-Snow-V26.apk',[int]$VersionCode=26)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$java=$env:JAVA_HOME
$sdk=if($env:ANDROID_HOME){$env:ANDROID_HOME}elseif($env:ANDROID_SDK_ROOT){$env:ANDROID_SDK_ROOT}else{Join-Path $env:USERPROFILE 'AppData\Local\Android\Sdk'}
if(!$java -or !(Test-Path -LiteralPath (Join-Path $java 'bin\javac.exe'))){throw 'Set JAVA_HOME to a JDK (17 or 21).'}
if(!(Test-Path -LiteralPath (Join-Path $sdk 'platforms\android-35\android.jar'))){throw 'Android SDK Platform 35 is required.'}
$bt=Join-Path $sdk 'build-tools\35.0.0'
$jar=Join-Path $sdk 'platforms\android-35\android.jar'
$env:JAVA_HOME=$java
$stage=Join-Path $env:TEMP ('YolkySnowAPK-'+[guid]::NewGuid().ToString('N'))
$null=New-Item -Path $stage -ItemType Directory
$classes=Join-Path $stage 'classes';$dex=Join-Path $stage 'd8';$assets=Join-Path $stage 'assets'
foreach($dir in @($classes,$dex,$assets)){$null=New-Item -Path $dir -ItemType Directory}
if(!(Test-Path -LiteralPath (Join-Path $Web 'snow-fallback.jpg') -PathType Leaf)){throw 'Run npm run build first; snow-fallback.jpg is missing.'}
Copy-Item -Path (Join-Path (Resolve-Path -LiteralPath $Web).Path '*') -Destination $assets -Recurse
Copy-Item -LiteralPath .\LICENSE -Destination (Join-Path $assets 'PAPERTRAILS-LICENSE.txt')
$manifest=Join-Path $PSScriptRoot 'AndroidManifest.xml'
if($VersionCode -ne 7){
  if($VersionCode -lt 8 -or $VersionCode -gt 99){throw 'Unexpected local preview version'}
  $source=Get-Content -LiteralPath $manifest -Raw
  $manifest=Join-Path $stage 'AndroidManifest.xml'
  $source.Replace('android:versionCode="7" android:versionName="0.7-preview"',('android:versionCode="{0}" android:versionName="0.{0}-preview"' -f $VersionCode)) | Set-Content -LiteralPath $manifest -Encoding utf8
}
$base=Join-Path $stage 'unsigned.apk'
$generated=Join-Path $stage 'generated'
$null=New-Item -Path $generated -ItemType Directory
$packed=Join-Path $stage 'resources.zip'
& (Join-Path $bt 'aapt2.exe') compile --dir (Join-Path $PSScriptRoot 'res') -o $packed
if($LASTEXITCODE -ne 0){throw 'Resource compile failed'}
& (Join-Path $bt 'aapt2.exe') link --manifest $manifest --java $generated -I $jar -o $base $packed
if($LASTEXITCODE -ne 0){throw 'AAPT2 failed'}
$src=@(Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.java' -File | ForEach-Object FullName)
$src+=@(Get-ChildItem -LiteralPath $generated -Recurse -Filter '*.java' -File | ForEach-Object FullName)
& (Join-Path $java 'bin\javac.exe') --release 8 -encoding UTF-8 -classpath $jar -d $classes @src
if($LASTEXITCODE -ne 0){throw 'javac failed'}
$sources=@(Get-ChildItem -LiteralPath $classes -Recurse -Filter '*.class' | ForEach-Object FullName)
& (Join-Path $bt 'd8.bat') --lib $jar --min-api 24 --output $dex @sources
if($LASTEXITCODE -ne 0){throw 'D8 failed'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::Open($base,[IO.Compression.ZipArchiveMode]::Update)
try {
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $dex 'classes.dex'),'classes.dex',[IO.Compression.CompressionLevel]::Optimal)|Out-Null
  foreach($file in (Get-ChildItem -LiteralPath $assets -Recurse -File)){
    $entry='assets/'+[IO.Path]::GetRelativePath($assets,$file.FullName).Replace([char]92,[char]47)
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$entry,[IO.Compression.CompressionLevel]::Optimal)|Out-Null
  }
  if(@($zip.Entries|Where-Object{$_.FullName.Contains([char]92)}).Count){throw 'Noncanonical APK path'}
  $html=Get-Content -LiteralPath (Join-Path $assets 'index.html') -Raw
  foreach($needed in [regex]::Matches($html,'src="\./(assets/[^"]+)"')){
    if(!$zip.GetEntry('assets/'+$needed.Groups[1].Value)){throw 'Packaged JS module is missing'}
  }
  foreach($path in @('index.html','snow-fallback.jpg','models/yolky.glb','models/companion.glb','models/traveller-horse.glb','map-review/map.mjs','models/yolky-draco/draco_decoder.wasm')){
    if(!$zip.GetEntry('assets/'+$path)){throw "Missing required packaged asset $path"}
  }
} finally {$zip.Dispose()}
$aligned=Join-Path $stage 'aligned.apk'
& (Join-Path $bt 'zipalign.exe') -f -p 4 $base $aligned
if($LASTEXITCODE -ne 0){throw 'Zipalign failed'}
if($OutputName -ne [IO.Path]::GetFileName($OutputName) -or $OutputName -notlike '*.apk'){throw 'OutputName must be an APK file name.'}
$outDir=Join-Path $PWD.Path 'dist/android'
New-Item -ItemType Directory -Path $outDir -Force | Out-Null
$destination=Join-Path $outDir $OutputName
$debugKey=Join-Path $env:USERPROFILE '.android\debug.keystore'
if(!(Test-Path -LiteralPath $debugKey)){throw 'Android debug keystore not found. Build any debug Android project once, or use the original preview signing environment.'}
& (Join-Path $bt 'apksigner.bat') sign --ks $debugKey --ks-pass pass:android --key-pass pass:android --out $destination $aligned
if($LASTEXITCODE -ne 0){throw 'Signing failed'}
& (Join-Path $bt 'apksigner.bat') verify --verbose $destination
if($LASTEXITCODE -ne 0){throw 'Signature verification failed'}
& (Join-Path $bt 'aapt.exe') dump badging $destination | Select-String 'package:|launchable-activity|sdkVersion|targetSdkVersion'
Get-Item -LiteralPath $destination | Select-Object FullName,Length
Get-FileHash -LiteralPath $destination -Algorithm SHA256





