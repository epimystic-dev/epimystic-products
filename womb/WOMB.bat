@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
chcp 65001 >nul
title Womb
rem A folder that is dropped here comes without quote marks, and some signs in a name would cut it. The whole line still has it.
set "WOMB_LINE=%cmdcmdline:"=%"
where node >nul 2>nul || echo Womb needs Node.js. It is free, at nodejs.org.
node "%~dp0womb.js" %*
if errorlevel 1 pause
if not "%WOMB_LINE:womb.bat=%"=="%WOMB_LINE%" exit
