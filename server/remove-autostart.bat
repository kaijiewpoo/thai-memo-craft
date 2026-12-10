@echo off
chcp 65001 >nul
rem ยกเลิกการเปิดระบบเองตอนเข้าสู่ระบบ Windows
powershell -NoProfile -Command "Remove-Item -LiteralPath ([Environment]::GetFolderPath('Startup') + '\Saraban.lnk') -ErrorAction SilentlyContinue"
echo ยกเลิกแล้ว
pause
