@echo off
REM Туршилтын горим: PostgreSQL шаардахгүй (SQLite). Python 3.11+ ба Node 20+ суусан байх ёстой.
cd /d %~dp0backend
pip install -r requirements.txt
set DB_ENGINE=sqlite
python manage.py migrate
python manage.py seed --demo
start "Backend" cmd /k "set DB_ENGINE=sqlite && python manage.py runserver 8000"
cd /d %~dp0frontend
call npm install
start "Frontend" cmd /k "npm run dev"
timeout /t 8 >nul
start http://localhost:5173
