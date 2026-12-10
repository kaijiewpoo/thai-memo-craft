@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist pocketbase.exe (
  echo ไม่พบ pocketbase.exe ในโฟลเดอร์นี้ ดูวิธีติดตั้งใน README.md
  pause
  exit /b 1
)
if not exist pb_public\index.html (
  echo ไม่พบหน้าเว็บใน pb_public ดูวิธีติดตั้งใน README.md
  pause
  exit /b 1
)
echo ระบบงานสารบรรณ กองการศึกษา
echo เปิดเว็บจากเครื่องนี้: http://localhost:8090
echo เครื่องอื่นในหน่วย: http://ไอพีของเครื่องนี้:8090  (ดูไอพีด้วยคำสั่ง ipconfig)
echo หน้าผู้ดูแลระบบ: http://localhost:8090/_/
echo ปิดหน้าต่างนี้ = ปิดระบบ
pocketbase.exe serve --http 0.0.0.0:8090
pause
