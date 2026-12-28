@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
rem What this file starts shall not be taken from the folder in which it is started: there may lie something from a stranger that has the same name.
set "NoDefaultCurrentDirectoryInExePath=1"
chcp 65001 >nul
title Deed
rem A file that is dropped here can come without quote marks, and some signs in its name would cut the line and run what stands behind them. The whole line still has it.
set "DEED_LINE=%cmdcmdline:"=%"
where node >nul 2>nul || echo Deed needs Node.js. It is free, at nodejs.org.
node "%~dp0deed.js" %*
if errorlevel 1 pause
if not "%DEED_LINE:deed.bat=%"=="%DEED_LINE%" exit
