const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
const TOKEN_SECRET = process.env.TOKEN_SECRET || "local-dev-secret-change-this-before-deploying";
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || "change-this-admin-key";
const GOV_PORTAL = "https://cybercrime.gov.in/";
const HELPLINE = "1930";

app.disable("x-powered-by");
app.use(express.json({ limit: "30kb" }));
app.use(express.static(path.join(__dirname, "public")));

function initialDb() { return { users: [], reports: [], activities: [], counters: { scans: 0 }, lessons: [] }; }
function loadDb() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(initialDb(), null, 2));
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (e) {
    console.error("Database read error:", e.message);
    return initialDb();
  }
}
let db = loadDb();
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
const now = () => new Date().toISOString();
const safeUser = u => ({ id: u.id, name: u.name, email: u.email, lessons: u.lessons || [], quizScore: u.quizScore || 0, createdAt: u.createdAt });
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}
function makeToken(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  return payload + "." + sig;
}
function verifyToken(token) {
  try {
    const [payload, sig] = token.split(".");
    const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
    if (!sig || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.exp < Date.now()) return null;
    return db.users.find(u => u.id === data.id) || null;
  } catch { return null; }
}
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const user = verifyToken(token);
  if (!user) return res.status(401).json({ error: "Please sign in to continue." });
  req.user = user; next();
}
function admin(req, res, next) {
  const key = req.headers["x-admin-key"];
  if (!key || key !== ADMIN_API_KEY) return res.status(401).json({ error: "Invalid admin key." });
  next();
}
function activity(userId, message) {
  db.activities.unshift({ id: crypto.randomUUID(), userId, message, createdAt: now() });
  db.activities = db.activities.slice(0, 500);
}
function score(user) { return Math.min(100, 25 + (user.lessons || []).length * 12 + (user.quizScore || 0) * 4); }

app.get("/api/health", (req, res) => res.json({ ok: true, service: "CyberSafe API", time: now() }));
app.get("/api/config", (req, res) => res.json({ governmentPortal: GOV_PORTAL, helpline: HELPLINE }));

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 50);
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (name.length < 2) return res.status(400).json({ error: "Name must contain at least 2 characters." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 10) return res.status(400).json({ error: "Use a password with at least 10 characters." });
  if (db.users.some(u => u.email === email)) return res.status(409).json({ error: "An account with this email already exists." });
  const salt = crypto.randomBytes(16).toString("hex");
  const user = { id: crypto.randomUUID(), name, email, salt, passwordHash: hashPassword(password, salt), lessons: [], quizScore: 0, createdAt: now() };
  db.users.push(user); activity(user.id, "Created a CyberSafe account"); saveDb();
  res.status(201).json({ token: makeToken(user), user: safeUser(user) });
});
app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = db.users.find(u => u.email === email);
  if (!user || hashPassword(password, user.salt) !== user.passwordHash) return res.status(401).json({ error: "Email or password is incorrect." });
  activity(user.id, "Signed in"); saveDb();
  res.json({ token: makeToken(user), user: safeUser(user) });
});
app.get("/api/me", auth, (req, res) => res.json({ user: safeUser(req.user), securityScore: score(req.user) }));
app.post("/api/progress/lesson", auth, (req, res) => {
  const lesson = String(req.body.lesson || "").trim().slice(0, 100);
  if (!lesson) return res.status(400).json({ error: "Lesson name is required." });
  if (!req.user.lessons.includes(lesson)) req.user.lessons.push(lesson);
  activity(req.user.id, "Completed lesson: " + lesson); saveDb();
  res.json({ user: safeUser(req.user), securityScore: score(req.user) });
});
app.post("/api/progress/quiz", auth, (req, res) => {
  const correct = req.body.correct === true;
  if (correct) req.user.quizScore = (req.user.quizScore || 0) + 1;
  activity(req.user.id, correct ? "Answered a quiz question correctly" : "Attempted a quiz question"); saveDb();
  res.json({ user: safeUser(req.user), securityScore: score(req.user) });
});
app.get("/api/activity", auth, (req, res) => res.json({ activities: db.activities.filter(a => a.userId === req.user.id).slice(0, 12) }));

app.post("/api/analyze", (req, res) => {
  const text = String(req.body.text || "").trim().slice(0, 5000);
  if (text.length < 3) return res.status(400).json({ error: "Paste a message or URL to analyse." });
  const t = text.toLowerCase(), flags = [];
  if (/\b(otp|one.time password|pin|password|cvv)\b/.test(t)) flags.push("Mentions sensitive authentication information.");
  if (/\b(urgent|immediately|blocked|suspend|expire|within \d+ hours|last warning)\b/.test(t)) flags.push("Uses urgency, threats or time pressure.");
  if (/\b(click|verify|update|claim|win|prize|reward|login)\b/.test(t)) flags.push("Pushes you to click, log in or claim something.");
  if (/https?:\/\/|www\./i.test(text)) flags.push("Contains a web address. Check the exact domain independently.");
  if (/\b(pay|transfer|fee|deposit|upi|refund|bank)\b/.test(t)) flags.push("Mentions money, a payment or a refund.");
  if (/\b(remote access|screen share|anydesk|teamviewer)\b/.test(t)) flags.push("Mentions remote access or screen-sharing software.");
  if (!flags.length) flags.push("No common keyword warning signs were found. That does not mean the message is safe.");
  const level = flags.length >= 4 ? "Many warning signs" : flags.length >= 2 ? "Some warning signs" : "A few or no common warning signs";
  db.counters.scans++; saveDb();
  res.json({ level, flags, disclaimer: "Automated rule-based educational check only. It is not an AI model, antivirus scan, URL reputation service or proof of safety." });
});

app.post("/api/reports", auth, (req, res) => {
  const type = String(req.body.type || "").trim().slice(0, 80);
  const date = String(req.body.date || "").slice(0, 20);
  const details = String(req.body.details || "").trim().slice(0, 1500);
  if (!type || !date || details.length < 10) return res.status(400).json({ error: "Choose an incident type, date and provide at least 10 characters of detail." });
  const report = { id: crypto.randomUUID(), userId: req.user.id, type, date, details, status: "Saved in CyberSafe (not filed with authorities)", createdAt: now() };
  db.reports.unshift(report); activity(req.user.id, "Saved an incident record in CyberSafe"); saveDb();
  res.status(201).json({ report: { id: report.id, type, date, status: report.status }, officialPortal: GOV_PORTAL, helpline: HELPLINE,
    message: "This record is saved in CyberSafe only. To file an official complaint, continue to the government portal and submit it there." });
});
app.get("/api/reports", auth, (req, res) => res.json({ reports: db.reports.filter(r => r.userId === req.user.id).map(({id,type,date,status,createdAt}) => ({id,type,date,status,createdAt})) }));

app.get("/api/admin/summary", admin, (req, res) => {
  res.json({ users: db.users.length, reports: db.reports.length, scans: db.counters.scans,
    recentReports: db.reports.slice(0, 20).map(r => ({ id:r.id, type:r.type, date:r.date, status:r.status, createdAt:r.createdAt })) });
});
app.get("/api/admin/reports/:id", admin, (req, res) => {
  const r = db.reports.find(x => x.id === req.params.id);
  if (!r) return res.status(404).json({ error: "Report not found." });
  res.json({ report: { id:r.id, type:r.type, date:r.date, details:r.details, status:r.status, createdAt:r.createdAt } });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: "Unexpected server error." }); });

app.listen(PORT, () => console.log(`CyberSafe running at http://localhost:${PORT}`));
