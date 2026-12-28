@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
rem Drag a .seed file onto this to make the file again (the seed is left as it is).
setlocal DisableDelayedExpansion
set "HERE=%~dp0"
rem Beside the file anything may be called node or where. Only the real ones are to be found.
set "NoDefaultCurrentDirectoryInExePath=1"
chcp 65001 >nul
title Seed
rem A name with an ampersand but without a space comes without quote marks. It would be cut there, and the rest would be run as
rem a command. So the whole line is handed on as it is, and this window is closed before the rest can run.
setlocal EnableDelayedExpansion
set "SEED_LINE=!cmdcmdline!"
where $PATH:node >nul 2>nul
if errorlevel 1 goto nonode
node "!HERE!seed.js" --dropped-on UNFOLD.bat %*
echo.
pause
goto end
:nonode
echo Seed needs Node.js. It is free at nodejs.org. Install it, and then try again.
pause
:end
if not "!SEED_LINE:unfold.bat=!"=="!SEED_LINE!" exit
