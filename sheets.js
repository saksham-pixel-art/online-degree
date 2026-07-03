'use strict';

/**
 * Google Sheets lead sink (official Google Sheets API v4, service account auth).
 *
 * Appends each lead as a row in your spreadsheet. Configured via env vars:
 *
 *   GOOGLE_SHEETS_ID                    - the spreadsheet ID from its URL (required)
 *   GOOGLE_SHEETS_TAB                   - tab/sheet name to append to (default "Leads")
 *   GOOGLE_SERVICE_ACCOUNT_KEY_FILE     - path to the service account JSON key file
 *   GOOGLE_SERVICE_ACCOUNT_CREDENTIALS  - OR the key JSON inline (takes precedence)
 *   GOOGLE_APPLICATION_CREDENTIALS      - standard fallback path if the above unset
 *
 * The spreadsheet must be shared (Editor) with the service account's client_email.
 * See README/setup notes for step-by-step instructions.
 */

const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
const DEFAULT_TAB = 'Leads';
const REQUEST_TIMEOUT_MS = 15000;
const HEADERS = [
  'Timestamp',
  'Lead ID',
  'Name',
  'Mobile',
  'Email',
  'City',
  'Qualification',
  'Experience',
  'Program',
  'Source',
];

function spreadsheetId() {
  return (process.env.GOOGLE_SHEETS_ID || '').trim();
}

function tabName() {
  return (process.env.GOOGLE_SHEETS_TAB || DEFAULT_TAB).trim() || DEFAULT_TAB;
}

/* A1 notation requires the sheet name to be single-quoted (and any inner
   single quotes doubled). This matters for names with spaces like "Sheet 1". */
function quotedTab() {
  return `'${tabName().replace(/'/g, "''")}'`;
}

/**
 * Resolve service account credentials into a GoogleAuth option object,
 * or null when nothing usable is configured.
 * @returns {null | {credentials: object} | {keyFile: string}}
 */
function resolveCredentials() {
  // 1) Inline JSON — accepted via any of these vars (a value starting with "{" is
  //    treated as the credentials JSON itself, even if pasted into *_KEY_FILE).
  const inlineCandidates = [
    process.env.GOOGLE_SERVICE_ACCOUNT_CREDENTIALS,
    process.env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE,
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
  ];
  for (const raw of inlineCandidates) {
    const v = (raw || '').trim();
    if (v.startsWith('{')) {
      try {
        return { credentials: JSON.parse(v) };
      } catch (_) {
        /* not valid JSON — fall through to the file-path check */
      }
    }
  }

  // 2) File path (local dev) — a value that isn't JSON is treated as a path.
  const keyFile = (
    process.env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    ''
  ).trim();

  if (keyFile && !keyFile.startsWith('{')) {
    const abs = path.isAbsolute(keyFile) ? keyFile : path.join(__dirname, keyFile);
    if (fs.existsSync(abs)) return { keyFile: abs };
  }
  return null;
}

function isEnabled() {
  return Boolean(spreadsheetId() && resolveCredentials());
}

/* Lazily build + cache the authenticated Sheets client. */
let clientPromise = null;
function getSheetsClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const creds = resolveCredentials();
      if (!creds) throw new Error('Google service account credentials not configured');
      const auth = new google.auth.GoogleAuth({ ...creds, scopes: SCOPES });
      const authClient = await auth.getClient();
      return google.sheets({ version: 'v4', auth: authClient });
    })().catch((err) => {
      clientPromise = null; // allow retry on the next request
      throw err;
    });
  }
  return clientPromise;
}

/* Ensure the target tab exists and has a header row (runs once per process). */
let headersEnsured = false;
async function ensureHeaders(sheets) {
  if (headersEnsured) return;
  const id = spreadsheetId();
  const tab = tabName();
  const q = quotedTab();

  let firstRow = null;
  try {
    const resp = await sheets.spreadsheets.values.get(
      {
        spreadsheetId: id,
        range: `${q}!A1:J1`,
      },
      { timeout: REQUEST_TIMEOUT_MS }
    );
    firstRow = resp.data.values ? resp.data.values[0] : null;
  } catch (err) {
    const msg = String(err && err.message);
    if (err && (err.code === 400 || /unable to parse range|not found/i.test(msg))) {
      // Tab doesn't exist yet — create it.
      await sheets.spreadsheets.batchUpdate(
        {
          spreadsheetId: id,
          requestBody: { requests: [{ addSheet: { properties: { title: tab } } }] },
        },
        { timeout: REQUEST_TIMEOUT_MS }
      );
      firstRow = null;
    } else {
      throw err;
    }
  }

  if (!firstRow || firstRow.length === 0) {
    await sheets.spreadsheets.values.update(
      {
        spreadsheetId: id,
        range: `${q}!A1`,
        valueInputOption: 'RAW',
        requestBody: { values: [HEADERS] },
      },
      { timeout: REQUEST_TIMEOUT_MS }
    );
  }
  headersEnsured = true;
}

/**
 * Append a lead as a row. Never throws — returns a result object so the caller
 * can log failures without failing the HTTP request (the local JSON file is the
 * source of truth). Uses RAW input so values like "=..." are stored as text
 * (prevents spreadsheet formula injection).
 *
 * @param {object} lead
 * @returns {Promise<{ok:boolean, skipped?:boolean, error?:string}>}
 */
async function appendLeadToSheet(lead) {
  if (!spreadsheetId()) return { ok: false, skipped: true, error: 'GOOGLE_SHEETS_ID not set' };
  if (!resolveCredentials()) return { ok: false, skipped: true, error: 'Service account credentials not configured' };

  try {
    const sheets = await getSheetsClient();
    await ensureHeaders(sheets);

    const row = [
      lead.createdAt || new Date().toISOString(),
      lead.id || '',
      lead.name || '',
      String(lead.mobile || ''),
      lead.email || '',
      lead.city || '',
      lead.qualification || '',
      lead.experience || '',
      lead.program || '',
      lead.source || '',
    ];

    await sheets.spreadsheets.values.append(
      {
        spreadsheetId: spreadsheetId(),
        range: `${quotedTab()}!A1`,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: [row] },
      },
      { timeout: REQUEST_TIMEOUT_MS }
    );

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

module.exports = { appendLeadToSheet, isEnabled };
