# Chạy trong PowerShell tại thư mục backend, với MySQL đã được thiết lập.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not $env:DB_URL -and (Test-Path -LiteralPath "$env:LOCALAPPDATA\QNU-Rooms\mysql80.json")) {
    & "$PSScriptRoot\MYSQL-LOCAL.ps1"
    return
}
if (-not $env:DB_PASSWORD) {
    $secret = Read-Host 'Mat khau tai khoan MySQL (mac dinh qnu)' -AsSecureString
    $env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
}
if (($env:DEMO -ne 'true') -and (-not $env:ADMIN_PASSWORD)) {
    $secret = Read-Host 'Mat khau tao admin lan dau (bo trong neu database da co tai khoan)' -AsSecureString
    $env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
}
try {
    java -jar dist/qnu-rooms.jar --spring.profiles.active=mysql
} finally {
    Remove-Item Env:ADMIN_PASSWORD,Env:DB_PASSWORD -ErrorAction SilentlyContinue
}
