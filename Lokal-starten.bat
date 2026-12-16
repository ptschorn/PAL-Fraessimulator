@echo off
rem PAL-Fraessimulator lokal starten (Doppelklick im Explorer)
rem Startet den lokalen Server (lokal-server.py) und oeffnet den Browser.
rem Beenden: dieses Fenster schliessen oder Strg+C druecken.
chcp 65001 >nul
cd /d "%~dp0"
set PY=
py -3 --version >nul 2>nul && set "PY=py -3"
if not defined PY python --version >nul 2>nul && set "PY=python"
if not defined PY python3 --version >nul 2>nul && set "PY=python3"
if not defined PY (
  echo Python wurde nicht gefunden.
  echo.
  echo Bitte Python installieren:
  echo   - https://www.python.org/downloads/  ^(Haken bei "Add python.exe to PATH" setzen^)
  echo   - oder im Microsoft Store "Python 3" installieren
  echo Danach diese Datei erneut doppelklicken.
  echo.
  pause
  exit /b 1
)
%PY% lokal-server.py 8000 --browser
echo.
echo Der Server wurde beendet. Falls oben eine Fehlermeldung steht, bitte melden.
pause
