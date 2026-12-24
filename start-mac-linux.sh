#!/bin/bash
# Туршилтын горим: PostgreSQL шаардахгүй (SQLite). Python 3.11+ ба Node 20+ хэрэгтэй.
cd "$(dirname "$0")/backend" && pip install -r requirements.txt
export DB_ENGINE=sqlite
python3 manage.py migrate && python3 manage.py seed --demo
python3 manage.py runserver 8000 &
cd ../frontend && npm install && npm run dev -- --open
