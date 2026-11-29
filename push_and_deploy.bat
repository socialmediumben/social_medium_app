@echo off
title Push Updates to GitHub & Render
echo ===================================================
echo Authenticating & Pushing to GitHub...
echo (If prompted, click 'Sign in with your browser')
echo ===================================================

cd /d "C:\Users\Ben Personal\.gemini\antigravity\scratch\neon_kiosk"
echo.
echo [1/3] Pushing backend (neon_kiosk) to Render...
"C:\Program Files\Git\cmd\git.exe" push origin main

cd /d "C:\Users\Ben Personal\Documents\antigravity\cool-meitner"
echo.
echo [2/3] Pushing frontend (cool-meitner) main branch...
"C:\Program Files\Git\cmd\git.exe" push origin main

echo.
echo [3/3] Deploying frontend to GitHub Pages...
call "C:\Program Files\nodejs\npm.cmd" run deploy

echo.
echo ===================================================
echo Done! Updates successfully pushed and deployed!
echo ===================================================
pause
