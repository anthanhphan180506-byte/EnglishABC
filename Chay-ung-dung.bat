@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Chua cai Node.js. Hay tai ban LTS tai https://nodejs.org, cai xong roi chay lai file nay.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Dang cai thu vien lan dau, vui long cho...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)
if not exist dist\index.html (
  echo Dang dong goi ung dung...
  call npm run build
  if errorlevel 1 ( pause & exit /b 1 )
)
echo.
echo Ung dung chay tai http://localhost:5173
echo KHONG dong cua so nay khi dang su dung. Muon tat: nhan Ctrl+C hoac dong cua so.
echo.
call npm run preview
pause
