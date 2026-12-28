@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
chcp 65001 >nul
title Mend
rem What is dropped here comes without quote marks, and some signs in a name would cut it. The whole line still has it.
set "MEND_LINE=%cmdcmdline:"=?%"
where node >nul 2>nul || echo Mend needs Node.js. It is free, at nodejs.org.
node "%~dp0mend.js" %*
if errorlevel 1 pause
if not "%MEND_LINE:mend.bat=%"=="%MEND_LINE%" exit
