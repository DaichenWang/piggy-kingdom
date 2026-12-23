@echo off
chcp 65001 >nul
cd /d "%~dp0"
git add -A
git commit -m "Update Piggy Kingdom"
git push origin main
echo.
echo Pushed to GitHub! GitHub Pages will auto-update the same URL in ~30-60 seconds.
