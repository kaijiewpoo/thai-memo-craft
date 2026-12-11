# เปิด/ปิดระบบงานสารบรรณแบบเบื้องหลัง (ไม่มีหน้าต่างให้ปิดพลาด)
#   start.bat  -> saraban.ps1 start [/nobrowser]
#   stop.bat   -> saraban.ps1 stop
param([string]$Action = "start", [string]$Option = "")

$ErrorActionPreference = "Stop"
$dir = $PSScriptRoot
$exe = Join-Path $dir "pocketbase.exe"
$port = 8090
$url = "http://localhost:$port"
$logDir = Join-Path $dir "logs"

function Get-Server {
  Get-Process pocketbase -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
}

function Test-Server {
  try { (Invoke-WebRequest "http://127.0.0.1:$port/api/health" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false }
}

function Show-Info {
  Write-Host "เปิดเว็บจากเครื่องนี้: $url"
  Write-Host "เครื่องอื่นในหน่วย: http://ไอพีของเครื่องนี้:$port  (ดูไอพีด้วยคำสั่ง ipconfig)"
  Write-Host "หน้าผู้ดูแลระบบ: $url/_/"
  Write-Host "ระบบทำงานเบื้องหลัง ปิดหน้าต่างนี้ได้ ถ้าจะปิดระบบใช้ stop.bat"
}

if ($Action -eq "stop") {
  $procs = @(Get-Server)
  if ($procs.Count -eq 0) { Write-Host "ระบบไม่ได้เปิดอยู่"; exit 0 }
  $procs | Stop-Process -Force
  Write-Host "ปิดระบบแล้ว เครื่องอื่นจะเข้าใช้ไม่ได้จนกว่าจะเปิดด้วย start.bat"
  exit 0
}

Write-Host "ระบบงานสารบรรณ"
if (-not (Test-Path $exe)) { Write-Host "ไม่พบ pocketbase.exe ในโฟลเดอร์ $dir ดูวิธีติดตั้งใน README.md"; exit 1 }
if (-not (Test-Path (Join-Path $dir "pb_public\index.html"))) { Write-Host "ไม่พบหน้าเว็บใน pb_public ดูวิธีติดตั้งใน README.md"; exit 1 }

if (Get-Server) {
  Write-Host "ระบบเปิดอยู่แล้ว"
} else {
  $other = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($other) {
    $name = (Get-Process -Id $other.OwningProcess -ErrorAction SilentlyContinue).Path
    Write-Host "พอร์ต $port ถูกโปรแกรมอื่นใช้อยู่: $name"
    Write-Host "ปิดโปรแกรมนั้นก่อน แล้วเปิด start.bat ใหม่"
    exit 1
  }
  New-Item -ItemType Directory -Force $logDir | Out-Null
  $log = Join-Path $logDir "server.log"
  # เปิดผ่าน cmd ที่ซ่อนหน้าต่าง ให้ข้อความของระบบไปลงไฟล์ (ไม่สืบทอด handle จากหน้าต่างนี้ ปิดหน้าต่างนี้ได้)
  Start-Process -FilePath "$env:ComSpec" -ArgumentList "/c", "`"`"$exe`" serve --http 0.0.0.0:$port > `"$log`" 2>&1`"" -WorkingDirectory $dir -WindowStyle Hidden | Out-Null
  $ok = $false
  for ($i = 0; $i -lt 40 -and -not $ok; $i++) { Start-Sleep -Milliseconds 500; $ok = Test-Server }
  if (-not $ok) {
    Write-Host "เปิดระบบไม่สำเร็จ ข้อความล่าสุดจากระบบ:"
    if (Test-Path $log) { Get-Content $log -Tail 20 -Encoding UTF8 }
    exit 1
  }
  Write-Host "เปิดระบบแล้ว"
}
Show-Info
if ($Option -ne "/nobrowser") { Start-Process $url }
exit 0
