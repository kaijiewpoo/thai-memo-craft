@echo off
chcp 65001 >nul
rem ปิดระบบที่ทำงานเบื้องหลัง
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0saraban.ps1" stop
pause
