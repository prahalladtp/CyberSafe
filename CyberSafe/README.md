# CyberSafe – Cyber Safety & Digital Fraud Awareness

A responsive Flask web application for digital fraud awareness.

## Features
- Common digital fraud awareness cards
- Practical cyber safety tips
- Rule-based suspicious-message indicator (not a link scanner)
- Interactive cyber safety quiz
- Indian cybercrime reporting information
- Feedback form stored in SQLite

## Run locally (Windows PowerShell)
```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000

## Deploy on Render
Push this folder to a GitHub repository, then create a new Render Web Service from that repository. Render can read `render.yaml` automatically.

## Important
This is an educational awareness project, not a professional security scanner or reporting service. The message checker only looks for basic text patterns and cannot certify links or messages as safe. Do not enter real credentials or sensitive personal data.
