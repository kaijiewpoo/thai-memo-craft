@echo off
chcp 65001 >nul
rem เปิดระบบแบบเบื้องหลัง (ไม่มีหน้าต่างค้าง) แล้วเปิดเว็บ ใส่ /nobrowser ถ้าไม่ต้องเปิดเว็บ
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0saraban.ps1" start "%~1"
if errorlevel 1 (
  pause
  exit /b 1
)
if /i not "%~1"=="/nobrowser" timeout /t 8 >nul
