# FirstOption Sales Intelligence - Local Dev Launcher (Windows PowerShell)
# Starts FastAPI backend on port 8000 and Vite React frontend on port 5173

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$PythonExe = "C:\Users\FIRST OPTION\AppData\Local\Programs\Python\Python312\python.exe"
if (-not (Test-Path $PythonExe)) {
    $PythonExe = "python"
}

Write-Host "Starting FirstOption Backend API on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; & '$PythonExe' -m uvicorn app.main:app --reload --port 8000"

Write-Host "Starting FirstOption Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\frontend'; npm.cmd run dev"

Write-Host "Dashboard launching. Default local admin login: admin@firstoptiontech.com / FirstOption@2026" -ForegroundColor Green
