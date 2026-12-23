@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [1/3] Syncing Windows system proxy for git (if enabled)...
powershell -NoProfile -Command "$i=Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'; if($i.ProxyEnable -eq 1 -and $i.ProxyServer){ $p=$i.ProxyServer; if($p -notmatch '^https?://'){$p='http://'+$p}; git config http.proxy $p; git config https.proxy $p }"
echo [2/3] Committing latest Piggy Kingdom updates...
git add -A
git commit -m "Update Piggy Kingdom"
echo [3/3] Pushing to GitHub Pages (https://daichenwang.github.io/piggy-kingdom/)...
git push origin main
echo.
echo Done! GitHub Pages will auto-update the same URL in ~30-60 seconds.
pause
