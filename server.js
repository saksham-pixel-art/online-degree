'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const compression = require('compression');
const helmet = require('helmet');

/* Load .env (minimal, dependency-free) before reading any env vars. */
function loadEnv() {
  try {
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq === -1) continue;
      const key = t.slice(0, eq).trim();
      let val = t.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = val;
    }
  } catch (_) {
    /* ignore malformed .env */
  }
}
loadEnv();

const sheets = require('./sheets');

const app = express();
const PORT = process.env.PORT || 3000;
const IS_SERVERLESS = !!process.env.VERCEL; // Vercel sets this at runtime

const DATA_DIR = path.join(__dirname, 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');

/* ------------------------------------------------------------------ *
 * Middleware
 * ------------------------------------------------------------------ */

// Security headers with a CSP relaxed enough for Google Fonts + inline bootstrap.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        frameSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(compression());
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: true, limit: '32kb' }));

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

function ensureDataStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(LEADS_FILE)) fs.writeFileSync(LEADS_FILE, '[]', 'utf8');
  } catch (err) {
    // Read-only filesystem (e.g. serverless): local backup is disabled, Google Sheets is the store.
    console.warn('  [leads] local store unavailable:', err.message);
  }
}

function readLeads() {
  try {
    const raw = fs.readFileSync(LEADS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function writeLeads(leads) {
  fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf8');
}

function sanitize(value, max = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max).replace(/[<>]/g, '');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[6-9]\d{9}$/; // Indian mobile numbers

function validateLead(body) {
  const errors = {};
  const name = sanitize(body.name, 80);
  const mobile = sanitize(body.mobile, 15).replace(/\D/g, '');
  const email = sanitize(body.email, 120);
  const city = sanitize(body.city, 80);
  const qualification = sanitize(body.qualification, 80);
  const experience = sanitize(body.experience, 40);
  const program = sanitize(body.program, 80);
  const source = sanitize(body.source, 40) || 'hero-form';

  if (!name || name.length < 2) errors.name = 'Please enter your full name.';
  if (!PHONE_RE.test(mobile)) errors.mobile = 'Enter a valid 10-digit mobile number.';
  if (email && !EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';

  return {
    errors,
    lead: {
      name,
      mobile,
      email,
      city,
      qualification,
      experience,
      program,
      source,
    },
  };
}

/* ------------------------------------------------------------------ *
 * API routes
 * ------------------------------------------------------------------ */

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'learnlith-consultech', time: new Date().toISOString() });
});

// Lightweight stats used by the animated counters on the page.
app.get('/api/stats', (_req, res) => {
  const leads = readLeads();
  res.json({
    studentsEnrolled: 12480 + leads.length,
    universitiesPartnered: 42,
    placementSuccess: 94,
    googleRating: 4.8,
  });
});

app.post('/api/leads', async (req, res) => {
  const { errors, lead } = validateLead(req.body || {});

  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ ok: false, errors });
  }

  const record = {
    id: `LL-${Date.now().toString(36).toUpperCase()}`,
    ...lead,
    createdAt: new Date().toISOString(),
    ip: req.ip,
  };

  // 1) Best-effort local backup (ignored on read-only serverless filesystems).
  let savedLocally = false;
  try {
    const leads = readLeads();
    leads.push(record);
    writeLeads(leads);
    savedLocally = true;
  } catch (err) {
    console.warn(`  [leads] local save failed for ${record.id}:`, err.message);
  }

  // 2) Google Sheets — awaited so it finishes before a serverless function is frozen.
  let syncedToSheet = false;
  if (sheets.isEnabled()) {
    try {
      const r = await sheets.appendLeadToSheet(record);
      syncedToSheet = !!r.ok;
      if (r.ok) console.log(`  [sheets] synced lead ${record.id}`);
      else console.warn(`  [sheets] sync failed for ${record.id}:`, r.error || r.status || r.data);
    } catch (err) {
      console.warn(`  [sheets] sync error for ${record.id}:`, err.message);
    }
  }

  // Only fail if the lead wasn't captured anywhere.
  if (!savedLocally && !syncedToSheet) {
    return res.status(500).json({ ok: false, message: 'Could not save your enquiry. Please try again.' });
  }

  return res.status(201).json({
    ok: true,
    id: record.id,
    message: 'Thank you! Our admissions counsellor will contact you shortly.',
  });
});

/* ------------------------------------------------------------------ *
 * Static assets
 * ------------------------------------------------------------------ */

app.use(
  express.static(path.join(__dirname, 'public'), {
    extensions: ['html'],
    maxAge: '1h',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// SPA-style fallback to index for any unmatched non-API GET request.
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ------------------------------------------------------------------ *
 * Boot
 * ------------------------------------------------------------------ */

ensureDataStore();

// On Vercel the app is imported and invoked per-request, so we must not bind a port there.
if (!IS_SERVERLESS) {
  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`\n  LearnLith Consultech is running at http://localhost:${PORT}`);
    // eslint-disable-next-line no-console
    console.log(`  Google Sheets sync: ${sheets.isEnabled() ? 'ENABLED' : 'disabled (set GOOGLE_SHEETS_ID + service account key in .env)'}\n`);
  });
}

module.exports = app;
