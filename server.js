'use strict';

/**
 * server.js — Solomie Addisu Portfolio Backend
 * ─────────────────────────────────────────────
 * Setup:
 *   1. npm install
 *   2. Copy .env.example → .env and fill in your values
 *   3. node server.js   (or: npm start)
 */

const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
const path      = require('path');
const fs        = require('fs');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;

// ── LOGGING ──────────────────────────────────────────
function log(level, msg, data = {}) {
  const ts = new Date().toISOString();
  const line = `[${ts}] [${level.toUpperCase()}] ${msg} ${Object.keys(data).length ? JSON.stringify(data) : ''}`;
  console.log(line);
  // Append to log file
  fs.appendFileSync(path.join(__dirname, 'server.log'), line + '\n');
}

// ── SECURITY MIDDLEWARE ──────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
      scriptSrc:  ["'self'"],
      imgSrc:     ["'self'", "data:", "blob:"],
      frameSrc:   ["'self'"],   // allow PDF iframes
    }
  }
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || `http://localhost:${PORT}`,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ── REQUEST LOGGER ───────────────────────────────────
app.use((req, _res, next) => {
  log('info', `${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// ── RATE LIMITERS ────────────────────────────────────
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, error: 'Too many requests. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(globalLimiter);

// ── STATIC FILES ─────────────────────────────────────
app.use(express.static(path.join(__dirname), {
  maxAge: '1d',
  etag: true,
}));

// ── EMAIL TRANSPORTER ────────────────────────────────
function createTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    log('warn', 'EMAIL_USER / EMAIL_PASS not set — emails will be logged only');
    return null;
  }
  return nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,   // Gmail App Password (not your login password)
    },
  });
}

const transporter = createTransporter();

// ── INPUT VALIDATION ─────────────────────────────────
function validateContact({ firstName, lastName, email, subject, message }) {
  const errors = [];
  const trim = (v) => (typeof v === 'string' ? v.trim() : '');

  if (trim(firstName).length < 2)  errors.push('First name must be at least 2 characters.');
  if (trim(lastName).length < 2)   errors.push('Last name must be at least 2 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trim(email)))
                                    errors.push('A valid email address is required.');
  if (!trim(subject))               errors.push('Subject is required.');
  if (trim(message).length < 20)   errors.push('Message must be at least 20 characters.');
  if (trim(message).length > 500)  errors.push('Message must not exceed 500 characters.');

  return errors;
}

// ── SANITIZE ─────────────────────────────────────────
function sanitize(str, max) {
  return String(str).trim().replace(/[<>]/g, '').substring(0, max);
}

// ── CONTACT ENDPOINT ─────────────────────────────────
app.post('/api/contact', contactLimiter, async (req, res) => {
  const { firstName, lastName, email, subject, message } = req.body;

  const errors = validateContact({ firstName, lastName, email, subject, message });
  if (errors.length) {
    return res.status(400).json({ success: false, errors });
  }

  const data = {
    firstName: sanitize(firstName, 50),
    lastName:  sanitize(lastName,  50),
    email:     sanitize(email,    100).toLowerCase(),
    subject:   sanitize(subject,  100),
    message:   sanitize(message,  500),
  };

  log('info', 'Contact form submission', { name: `${data.firstName} ${data.lastName}`, email: data.email, subject: data.subject });

  // ── SEND EMAIL ──────────────────────────────────────
  if (transporter) {
    try {
      await transporter.sendMail({
        from:    `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
        to:      process.env.EMAIL_TO || process.env.EMAIL_USER,
        replyTo: data.email,
        subject: `[Portfolio] ${data.subject} — from ${data.firstName} ${data.lastName}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#0f1629;color:#e2e8f0;padding:32px;border-radius:12px;">
            <h2 style="color:#00d4ff;margin-top:0;">📬 New Portfolio Message</h2>
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="padding:8px 0;color:#94a3b8;width:100px;">Name</td>
                  <td style="padding:8px 0;font-weight:600;">${data.firstName} ${data.lastName}</td></tr>
              <tr><td style="padding:8px 0;color:#94a3b8;">Email</td>
                  <td style="padding:8px 0;"><a href="mailto:${data.email}" style="color:#00d4ff;">${data.email}</a></td></tr>
              <tr><td style="padding:8px 0;color:#94a3b8;">Subject</td>
                  <td style="padding:8px 0;">${data.subject}</td></tr>
            </table>
            <hr style="border-color:#1e293b;margin:20px 0;"/>
            <p style="color:#94a3b8;margin-bottom:8px;">Message:</p>
            <p style="background:#111827;padding:16px;border-radius:8px;border-left:3px solid #00d4ff;line-height:1.7;">
              ${data.message.replace(/\n/g, '<br/>')}
            </p>
            <p style="color:#64748b;font-size:12px;margin-top:24px;">Sent from solomie.dev portfolio — ${new Date().toUTCString()}</p>
          </div>
        `,
      });
      log('info', 'Email sent successfully', { to: process.env.EMAIL_TO || process.env.EMAIL_USER });
    } catch (err) {
      log('error', 'Email send failed', { error: err.message });
      // Still return success to user — message was received even if email failed
    }
  }

  return res.status(200).json({
    success: true,
    message: 'Message received! I will get back to you within 24 hours.',
  });
});

// ── HEALTH CHECK ─────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    emailConfigured: !!transporter,
  });
});

// ── CATCH-ALL → index.html ───────────────────────────
app.get('*', (req, res) => {
  // Only serve index.html for non-file requests
  const ext = path.extname(req.path);
  if (ext && ext !== '.html') {
    return res.status(404).json({ error: 'Not found' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ── GLOBAL ERROR HANDLER ─────────────────────────────
app.use((err, _req, res, _next) => {
  log('error', 'Unhandled error', { error: err.message });
  res.status(500).json({ success: false, error: 'Internal server error.' });
});

// ── START ────────────────────────────────────────────
app.listen(PORT, () => {
  log('info', `Server started on http://localhost:${PORT}`);
  log('info', `Email: ${transporter ? 'configured ✓' : 'not configured (log-only mode)'}`);
});

module.exports = app;
