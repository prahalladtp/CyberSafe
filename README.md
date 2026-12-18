# CyberSafe — Full-stack cyber awareness platform

A responsive educational web app with an Express backend, account registration/login, server-stored learning progress, incident preparation notes, message red-flag analysis and a protected admin summary.

## Requirements
- Node.js 18 or newer
- npm

## Run in VS Code (local)
1. Extract the ZIP and open the `CyberSafe_FullStack` folder in VS Code.
2. Open Terminal → New Terminal.
3. Run `npm install`
4. Copy `.env.example` to `.env` and replace `TOKEN_SECRET` and `ADMIN_API_KEY` with long random values. (The app has development fallbacks, but do not deploy those.)
5. Run `npm start`
6. Open `http://localhost:3000`

If you edit frontend files, refresh the browser. Restart the server after changing server.js or environment settings.

## Deploy to Render
1. Push the contents of this folder to a GitHub repository.
2. In Render choose New → Blueprint and connect that repository (or create a Web Service with runtime Node).
3. Render reads `render.yaml`, installs dependencies, starts the Express server and provisions a persistent disk at `/var/data`.
4. Set/confirm generated `TOKEN_SECRET` and `ADMIN_API_KEY` environment variables in the Render service dashboard. Keep them private.
5. Deploy. Your site and API are served from the same origin.

The persistent disk is declared in the Blueprint and may require a paid Render plan. Do not remove it if you want JSON data to survive deploys/restarts. Without persistent storage, local JSON database data can be lost on redeploy/restart.

## Features
- Responsive animated landing page
- Fraud awareness library (UPI, OTP, phishing, QR, job, loan, investment, shopping and identity fraud)
- Register/sign-in with password hashing (Node scrypt) and signed bearer tokens
- Dashboard with server-saved lesson progress, quiz progress and activity
- Rule-based suspicious message checker
- Scam scenario simulator
- Incident preparation notes saved to the server for signed-in users
- Admin summary protected by ADMIN_API_KEY
- Official Indian cybercrime portal link and 1930 financial cyber fraud helpline

## Important safety and production limitations
- This is an educational project starter, not a certified security product or emergency service.
- The checker is keyword/rule-based, **not a real AI model**, threat-intelligence feed, antivirus or URL reputation scanner. It cannot determine that a message is safe.
- Incident notes saved here are **not official police complaints** and are not sent to the government. The user must open https://cybercrime.gov.in/ and complete the official submission there. For financial cyber fraud in India, call 1930 promptly and follow official instructions.
- Do not collect or store passwords, OTPs, PINs, full card numbers, bank credentials or unnecessary identity documents in incident descriptions.
- The admin summary is intentionally minimal. The admin key is a shared secret; for a public production system, replace this with proper admin accounts, role-based access control, audit logs, secure session/token rotation and stronger operational controls.
- Before collecting real victims' personal information, obtain appropriate legal/privacy review, add a clear privacy notice and retention/deletion controls, HTTPS, abuse prevention, rate limiting, backups, monitoring and security testing.
- The JSON file store is suitable for a small demo. For a multi-user production service, migrate to a managed database such as PostgreSQL and add robust validation, rate limiting, CSRF/session strategy as appropriate, email verification, password reset and formal access controls.
