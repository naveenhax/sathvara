#!/bin/bash
set -e
echo "⚡ SATHVARA — सत्वर — Starting..."
cd "$(dirname "$0")"
cd frontend && npm install -q && npm run build -q && cd ..
cd backend && pip install -r requirements.txt -q
python -m uvicorn main:app --host 0.0.0.0 --port 6969 --reload
