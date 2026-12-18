import os
import re
import sqlite3
from datetime import datetime, timezone
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "change-this-for-production")
DB_PATH = os.environ.get("DATABASE_PATH", "cybersafe.db")

def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection

def init_db():
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

@app.get("/")
def home():
    return render_template("index.html")

@app.post("/api/check-message")
def check_message():
    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()
    if not message:
        return jsonify({"error": "Please paste a message or link to check."}), 400
    if len(message) > 3000:
        return jsonify({"error": "Please keep the text under 3,000 characters."}), 400

    checks = [
        (r"\b(otp|one.time.password|verification code)\b", "Requests for OTPs or verification codes"),
        (r"\b(urgent|immediately|act now|account blocked|suspended)\b", "Urgent or threatening language"),
        (r"\b(prize|lottery|won|winner|claim reward|cashback)\b", "Unexpected prize or reward claims"),
        (r"\b(password|pin|cvv|card number|bank details)\b", "Requests for sensitive financial or login details"),
        (r"https?://|www\.", "Contains a web link"),
        (r"\b(upi|payment|refund|kyc|bank)\b", "Mentions banking, payments or KYC"),
    ]
    findings = [label for pattern, label in checks if re.search(pattern, message, re.IGNORECASE)]
    level = "Caution" if findings else "No common warning words detected"
    advice = (
        "Do not click links, share OTPs/PINs, or transfer money based only on this message. "
        "Verify independently using the organisation's official app or website."
        if findings else
        "This simple checker did not find its listed warning patterns. That does NOT prove the message or link is safe. "
        "Verify the sender independently and never share OTPs, passwords or PINs."
    )
    return jsonify({"level": level, "findings": findings, "advice": advice})

@app.post("/api/feedback")
def feedback():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    message = str(data.get("message", "")).strip()
    if not name or not message:
        return jsonify({"error": "Please enter your name and feedback."}), 400
    if len(name) > 80 or len(message) > 1000:
        return jsonify({"error": "Name or feedback is too long."}), 400
    with get_db() as db:
        db.execute(
            "INSERT INTO feedback (name, message, created_at) VALUES (?, ?, ?)",
            (name, message, datetime.now(timezone.utc).isoformat())
        )
    return jsonify({"message": "Thank you. Your feedback has been saved."})

@app.get("/health")
def health():
    return jsonify({"status": "ok"})

init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=True)
