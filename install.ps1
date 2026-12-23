function Install-Drift {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

  $repo = 'https://raw.githubusercontent.com/rootmeerkat/spotify-theme/main'
  $spotify = "$env:APPDATA\Spotify"
  $bin = "$env:LOCALAPPDATA\spicetify"
  $theme = "$env:APPDATA\spicetify\Themes\Drift"

  $me = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
  if ($me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host 'Run this in a normal PowerShell window, not as admin.' -ForegroundColor Red
    return
  }
  if (-not (Test-Path "$spotify\Spotify.exe")) {
    Write-Host 'Spotify from spotify.com was not found.' -ForegroundColor Red
    Write-Host 'Get it at https://www.spotify.com/download (not the Microsoft Store version), log in, then run this again.'
    return
  }
  if (-not (Test-Path "$spotify\prefs")) {
    Write-Host 'Open Spotify and log in first, then run this again.' -ForegroundColor Red
    return
  }

  $exe = "$bin\spicetify.exe"
  if (-not (Test-Path $exe)) {
    $found = Get-Command spicetify -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found) { $exe = $found.Source }
    else {
      Write-Host 'Installing Spicetify...'
      $arch = switch ($env:PROCESSOR_ARCHITECTURE) { 'AMD64' { 'x64' } 'ARM64' { 'arm64' } default { 'x32' } }
      $v = (Invoke-RestMethod 'https://api.github.com/repos/spicetify/cli/releases/latest').tag_name -replace '^v', ''
      $zip = Join-Path ([IO.Path]::GetTempPath()) "spicetify-$v.zip"
      Invoke-WebRequest "https://github.com/spicetify/cli/releases/download/v$v/spicetify-$v-windows-$arch.zip" -OutFile $zip -UseBasicParsing
      Expand-Archive $zip $bin -Force
      Remove-Item $zip -Force

      $path = [Environment]::GetEnvironmentVariable('PATH', 'User')
      if (($path -split ';') -notcontains $bin) { [Environment]::SetEnvironmentVariable('PATH', "$path;$bin", 'User') }
      if (($env:PATH -split ';') -notcontains $bin) { $env:PATH += ";$bin" }
    }
  }

  Write-Host 'Downloading Drift...'
  New-Item -ItemType Directory -Force $theme | Out-Null
  foreach ($f in 'color.ini', 'user.css', 'theme.js') {
    Invoke-WebRequest "$repo/$f" -OutFile "$theme\$f" -UseBasicParsing
  }

  Write-Host 'Applying...'
  Get-Process Spotify -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep 1
  & $exe config current_theme Drift color_scheme Base inject_css 1 inject_theme_js 1 replace_colors 1 | Out-Null

  $css = "$spotify\Apps\xpui\user.css"
  $on = { (Test-Path $css) -and (Select-String $css -Pattern 'drift-bg' -Quiet) }
  if (Test-Path "$spotify\Apps\xpui.spa") { & $exe backup apply -n } else { & $exe apply -n }
  if (-not (& $on)) { & $exe restore backup apply -n }

  if (& $on) {
    Start-Process "$spotify\Spotify.exe"
    Write-Host 'Done. Drift is on.' -ForegroundColor Green
  } else {
    Write-Host 'Something went wrong, see the messages above.' -ForegroundColor Red
  }
}

Install-Drift
