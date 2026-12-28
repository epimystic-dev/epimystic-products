@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
rem Double click this file to look at the moments. A folder may also be dropped on it.
setlocal DisableDelayedExpansion
set "HERE=%~dp0"
rem In a folder that is kept, anything may be called node or where. Only the real ones are to be found.
set "NoDefaultCurrentDirectoryInExePath=1"
chcp 65001 >nul
title Abide
rem A name with an ampersand but without a space comes without quote marks. It would be cut there, and the rest would be run as
rem a command. So the whole line is handed on as it is, and this window is closed before the rest can run.
setlocal EnableDelayedExpansion
set "ABIDE_LINE=!cmdcmdline!"
where $PATH:node >nul 2>nul
if errorlevel 1 goto nonode
node "!HERE!abide.js" %*
if errorlevel 1 pause
goto end
:nonode
echo Abide needs Node.js. It is free at nodejs.org. Install it, and then try again.
pause
:end
if not "!ABIDE_LINE:abide.bat=!"=="!ABIDE_LINE!" exit
