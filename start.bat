@echo off
rem Startet Setting Editor for V-Amp2 unter Windows. Braucht Python 3 von python.org.
rem start.bat            Standardbrowser
rem start.bat chrome     oder edge, firefox
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (py -3 werkzeug\server.py --oeffnen %1 & goto ende)
where python >nul 2>nul
if %errorlevel%==0 (python werkzeug\server.py --oeffnen %1 & goto ende)
echo Python 3 fehlt. Bitte von https://www.python.org installieren und noch einmal starten.
echo Python 3 is missing. Please install it from https://www.python.org and start again.
:ende
pause
