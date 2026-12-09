@echo off
title ResQSwarm - Emergency Response Command Platform
cd /d "%~dp0"
echo Starting ResQSwarm Backend (http://localhost:4000) & Frontend (http://localhost:5173)...
npm.cmd run dev
pause
