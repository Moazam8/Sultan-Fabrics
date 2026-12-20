@echo off
setlocal
title Install Agenda
pushd "%~dp0" || goto failed
if not exist "Agenda.py" (
  echo Extract the entire ZIP first, then run Install Agenda again.
  goto failed
)
set "APP=%LOCALAPPDATA%\Programs\Agenda"
set "PYTHONEXE=%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
if exist "%PYTHONEXE%" goto ready
where py >nul 2>&1
if errorlevel 1 goto checkpython
py -3 -c "import sys; sys.exit(sys.version_info < (3,9))" >nul 2>&1
if errorlevel 1 goto checkpython
for /f "delims=" %%P in ('py -3 -c "import sys; print(sys.executable)"') do set "PYTHONEXE=%%P"
if exist "%PYTHONEXE%" goto ready
:checkpython
python -c "import sys; sys.exit(sys.version_info < (3,9))" >nul 2>&1
if errorlevel 1 goto install
for /f "delims=" %%P in ('python -c "import sys; print(sys.executable)"') do set "PYTHONEXE=%%P"
if exist "%PYTHONEXE%" goto ready
:install
echo Installing Python for your Windows account. Internet access is required.
winget install --exact --id Python.Python.3.13 --source winget --scope user --silent
if not exist "%PYTHONEXE%" (
  echo Install Python 3.13 from https://www.python.org/downloads/windows/
  echo Include the Python launcher and run Install Agenda again.
  goto failed
)
:ready
"%PYTHONEXE%" -c "import sys,http.server,webbrowser; sys.exit(sys.version_info < (3,9))" || goto failed
if not exist "%APP%" mkdir "%APP%" || goto failed
for %%F in (Agenda.py index.html app.js style.css font.woff2 lucide.min.js font-license.txt lucide-license.txt README.md) do (
  copy /y "%%F" "%APP%\%%F" >nul || goto failed
)
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $desktop=[Environment]::GetFolderPath('DesktopDirectory'); $shell=New-Object -ComObject WScript.Shell; $link=$shell.CreateShortcut((Join-Path $desktop 'Agenda.lnk')); $link.TargetPath=$env:PYTHONEXE; $link.WorkingDirectory=$env:APP; $link.Arguments='Agenda.py'; $link.Description='Agenda shop management'; $link.Save()" || goto failed
echo Installed. Use the Agenda desktop shortcut next time.
echo Keep this window open while using Agenda.
cd /d "%APP%" || goto failed
"%PYTHONEXE%" Agenda.py
if errorlevel 1 goto failed
exit /b 0
:failed
echo Agenda could not finish setup or start. Check the message above.
pause
exit /b 1
