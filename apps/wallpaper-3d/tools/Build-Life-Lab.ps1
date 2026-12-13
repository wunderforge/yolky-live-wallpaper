
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
if(!(Test-Path -LiteralPath 'dist/web/index.html')){throw 'Run npm run build first.'}
$lab=Join-Path $root ('dist/lab-android-'+[guid]::NewGuid().ToString('N'))
Copy-Item -LiteralPath (Join-Path $root 'android') -Destination $lab -Recurse
foreach($name in @('AndroidManifest.xml','PreviewActivity.java','SnowWebView.java','SnowWallpaperService.java','Build-Preview.ps1')){
 $file=Join-Path $lab $name
 $str=(Get-Content -LiteralPath $file -Raw).Replace('org.wunderforge.yolky.snowpreview','org.wunderforge.yolky.lifelab')
 if($name -eq 'AndroidManifest.xml'){
   $str=$str.Replace('android:label="Yolky 3D Snow"','android:label="Yolky 3D Lab"')
   $str=[regex]::Replace($str,'(?s)    <service\b.*?</service>','')
 }
 if($name -eq 'SnowWebView.java'){
   $str=$str.Replace('forWallpaper?"":"&preview=1"','forWallpaper?"":"&preview=1&review=life-auto"')
 }
 if($name -eq 'PreviewActivity.java'){$str=$str.Replace('actions.addView(review);actions.addView(set);','actions.addView(review);')}
 if($name -eq 'Build-Preview.ps1'){
  $str=$str.Replace('Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)','Set-Location -LiteralPath (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent)')
 }
 [IO.File]::WriteAllText($file,$str,[Text.UTF8Encoding]::new($false))
}
& (Join-Path $lab 'Build-Preview.ps1') -VersionCode 18 -OutputName Yolky-3D-Life-Lab-V18.apk

