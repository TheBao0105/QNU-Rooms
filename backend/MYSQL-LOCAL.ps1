# QNU Rooms - the Windows MySQL80 service (not a private MySQL process).
param([switch]$FromSource,[switch]$BackupOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
Import-Module Microsoft.PowerShell.Security
$local = Join-Path $env:LOCALAPPDATA 'QNU-Rooms'
$clientDir = Join-Path $env:ProgramFiles 'MySQL\MySQL Server 8.0\bin'
$config = Join-Path $local 'mysql80.json'
if(!(Test-Path -LiteralPath $config)){
    throw 'Chua co cau hinh MySQL80 cua tai khoan Windows nay. Xem README muc 5.'
}
$db = Get-Content -LiteralPath $config -Raw | ConvertFrom-Json
if($db.port -ne 3306 -or $db.database -notmatch '^qnu_rooms(_l_[a-z0-9]+)?$' -or $db.user -notmatch '^qnu_app_[a-z0-9]+$'){
    throw 'Cau hinh MySQL80 khong hop le.'
}
if((Get-Service -Name MySQL80).Status -ne 'Running'){
    throw 'MySQL80 chua chay. Mo Services, chon MySQL80 va bam Start.'
}
$secret = Get-Content -LiteralPath (Join-Path $local ($db.user+'.sec')) | ConvertTo-SecureString
$opts = @('--no-defaults','--protocol=tcp','--host=127.0.0.1','--port=3306',("--user="+$db.user),'--default-character-set=utf8mb4')
$oldPwd=$env:MYSQL_PWD
$oldDb=$env:DB_PASSWORD
try {
    $env:MYSQL_PWD = [System.Net.NetworkCredential]::new('', $secret).Password
    $id = & "$clientDir\mysql.exe" @opts --batch --skip-column-names "--database=$($db.database)" -e 'SELECT @@server_uuid'
    if($LASTEXITCODE -ne 0 -or $id -ne $db.uuid){throw 'Khong ket noi duoc dung phien ban MySQL80 da cau hinh.'}
    if($BackupOnly){
        $null=New-Item -ItemType Directory -Force -Path "$local\backups"
        $file=Join-Path "$local\backups" ("mysql80-"+$db.database+"-"+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+'.sql')
        & "$clientDir\mysqldump.exe" @opts --column-statistics=0 --single-transaction --no-tablespaces --skip-triggers --skip-lock-tables --skip-add-locks --skip-disable-keys --skip-add-drop-table --set-gtid-purged=OFF "--result-file=$file" $db.database
        if($LASTEXITCODE -ne 0){throw 'Sao luu that bai.'}
        Write-Host "Da sao luu: $file"
        return
    }
    $env:DB_PASSWORD=$env:MYSQL_PWD
    $env:MYSQL_PWD=$null
    $env:DB_USER=$db.user
    $env:DB_URL="jdbc:mysql://127.0.0.1:3306/$($db.database)?connectionTimeZone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8"
    $env:PORT='8098'
    $env:PUBLIC_URL='http://localhost:8098'
    $env:BIND_ADDRESS='127.0.0.1'
    $env:DEMO='true'
    $listeners=[System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
    if($listeners.Port -contains 8098){
        Write-Host 'Cong 8098 da duoc su dung. Mo http://localhost:8098/ neu QNU Rooms da chay.'
        return
    }
    Write-Host "QNU Rooms | MySQL80 127.0.0.1:3306 | $($db.database) | http://localhost:8098/"
    Write-Host 'Cho Started RoomsApplication, sau do mo trinh duyet. Ctrl+C de dung web.'
    if($FromSource){
        & mvn.cmd spring-boot:run '-Dspring-boot.run.profiles=demo'
    } else {
        if(!(Test-Path -LiteralPath '.\dist\qnu-rooms.jar')){throw 'Thieu dist\qnu-rooms.jar. Xem README muc 4.'}
        & java.exe -jar dist/qnu-rooms.jar --spring.profiles.active=demo
    }
    if($LASTEXITCODE -ne 0){throw 'Spring Boot khong khoi dong duoc.'}
} finally {
    $env:MYSQL_PWD=$oldPwd
    $env:DB_PASSWORD=$oldDb
}
