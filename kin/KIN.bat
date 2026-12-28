@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
rem Double click this file to look for something in your files. A folder may also be dropped on it.
setlocal DisableDelayedExpansion
set "HERE=%~dp0"
rem Among your papers anything may be called node or where. Only the real ones are to be found.
set "NoDefaultCurrentDirectoryInExePath=1"
chcp 65001 >nul
title Kin
rem A name with an ampersand but without a space comes without quote marks. It would be cut there, and the rest would be run as
rem a command. So the whole line is handed on as it is, and this window is closed before the rest can run.
setlocal EnableDelayedExpansion
set "KIN_LINE=!cmdcmdline!"
where $PATH:node >nul 2>nul
if errorlevel 1 goto nonode
node "!HERE!kin.js" %*
if errorlevel 1 pause
goto end
:nonode
echo Kin needs Node.js, and it is not on this computer. It is free: https://nodejs.org
echo When it is installed, double click KIN.bat again.
pause
:end
if not "!KIN_LINE:kin.bat=!"=="!KIN_LINE!" exit
