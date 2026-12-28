@echo off
rem Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
setlocal DisableDelayedExpansion
chcp 65001 >nul
title Cease
rem No name stands on a command line here: a sign in it, such as the one for "and", would end the line and run what stands behind it.
rem So the words are handed over one by one in variables. lib\words.js tells more.
set "CEASE_LINE=%cmdcmdline:"=%"
set "CEASE_WORDS=0"
:next
if "%~1%~2"=="" goto begin
set /a CEASE_WORDS+=1 >nul
set "CEASE_WORD_%CEASE_WORDS%=%~1"
shift /1
goto next
:begin
where node >nul 2>nul || echo Cease needs Node.js. It is free, at nodejs.org.
node "%~dp0cease.js"
set "CEASE_END=%errorlevel%"
rem Whoever dropped a folder here or clicked twice has a window of its own: it waits if something went wrong, and nothing else of the line is run.
if "%CEASE_LINE:cease.bat=%"=="%CEASE_LINE%" exit /b %CEASE_END%
if not "%CEASE_END%"=="0" pause
exit %CEASE_END%
