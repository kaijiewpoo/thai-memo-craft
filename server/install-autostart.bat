@echo off
chcp 65001 >nul
rem ให้ระบบเปิดเองทุกครั้งที่ผู้ใช้ Windows คนนี้เข้าสู่ระบบ (สร้างทางลัดในโฟลเดอร์ Startup)
cd /d "%~dp0"
powershell -NoProfile -Command "$s = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup') + '\Saraban.lnk'); $s.TargetPath = '%~dp0start.bat'; $s.WorkingDirectory = '%~dp0'; $s.Arguments = '/nobrowser'; $s.WindowStyle = 7; $s.Save()"
if errorlevel 1 (
  echo ตั้งค่าไม่สำเร็จ
) else (
  echo ตั้งค่าแล้ว: ระบบจะเปิดเองทุกครั้งที่เข้าสู่ระบบ Windows ^(หน้าต่างย่อไว้ที่แถบงาน^)
  echo ยกเลิกได้ด้วย remove-autostart.bat
)
pause
