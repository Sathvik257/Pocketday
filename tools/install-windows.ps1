$ErrorActionPreference = 'Stop'
$binary = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\build\Pocketday.exe')).Path
$dest = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Pocketday'
$target = Join-Path $dest 'Pocketday.exe'
$desktop = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Pocketday.lnk'
$startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Pocketday.lnk'
$shell = New-Object -ComObject WScript.Shell
foreach ($link in @($desktop,$startMenu)) {
    if ((Test-Path -LiteralPath $link) -and $shell.CreateShortcut($link).TargetPath -ne $target) {
        throw "An existing shortcut uses this name at $link"
    }
}
if (!(Test-Path -LiteralPath $dest)) { New-Item -ItemType Directory -Path $dest | Out-Null }
Copy-Item -LiteralPath $binary -Destination $target
if ((Get-FileHash -LiteralPath $binary).Hash -ne (Get-FileHash -LiteralPath $target).Hash) { throw 'App copy failed verification.' }
foreach ($link in @($desktop,$startMenu)) {
    $shortcut = $shell.CreateShortcut($link)
    $shortcut.TargetPath = $target
    $shortcut.WorkingDirectory = $dest
    $shortcut.IconLocation = $target + ',0'
    $shortcut.Description = 'Pocketday daily expense tracker'
    $shortcut.Save()
    if ($shell.CreateShortcut($link).TargetPath -ne $target) { throw 'Shortcut check failed.' }
    Write-Output $link
}
Write-Output $target
