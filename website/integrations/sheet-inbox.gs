/**
 * SABIHA — Family inbox bridge (Google Apps Script)
 * ═══════════════════════════════════════════════════════════════════════════
 *  Receives JSON POSTs from the website (website/lib/family-inbox.ts) and
 *  appends every public message and donation report to two tabs of ONE
 *  Google Sheet:
 *
 *    Messages  : ReceivedAt | Id | Name | Category | Message | Anonymous
 *    Donations : ReceivedAt | Id | Donor | Amount | Method | TrxID | Note
 *                | Verified
 *
 *  Deploy — one time, ~3 minutes
 *  ─────────────────────────────────────────────────────────────────────────
 *  1. Open the Google Sheet the family already uses for the fund ledger and
 *     choose  Extensions → Apps Script  (this "binds" the script to it —
 *     recommended), OR create a blank project at script.google.com.
 *  2. Delete the default code, paste this whole file, save (💾).
 *  3. Deploy → New deployment → gear → Web app:
 *        Execute as              : Me
 *        Who has access          : Anyone
 *  4. Authorise when asked. Copy the generated  …/exec  URL.
 *  5. Put that URL in the website environment as SHEET_INBOX_URL
 *     (Vercel → Project → Settings → Environment Variables → Redeploy).
 *
 *  Notes
 *  ▸ Keep the /exec URL secret — anyone holding it can append rows.
 *  ▸ The tabs are created automatically (with bold frozen headers) on the
 *    first message/donation. Existing tabs are never touched.
 *  ▸ Test with a browser first: GET on the /exec URL answers
 *    {"ok":true,"service":"sabiha-family-inbox"}.
 */

var MESSAGE_TAB = 'Messages';
var DONATION_TAB = 'Donations';

var MESSAGE_HEADERS = ['ReceivedAt', 'Id', 'Name', 'Category', 'Message', 'Anonymous'];
var DONATION_HEADERS = ['ReceivedAt', 'Id', 'Donor', 'Amount', 'Method', 'TrxID', 'Note', 'Verified'];

/** Optional: paste a spreadsheet ID here to force a specific sheet. */
var SPREADSHEET_ID = '';

function spreadsheet_() {
  if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);

  var ss = SpreadsheetApp.getActiveSpreadsheet(); // bound project
  if (ss) return ss;

  // Standalone project with no bound sheet → create a fresh inbox once.
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('INBOX_SPREADSHEET_ID');
  if (!id) {
    var created = SpreadsheetApp.create('Sabiha Family Inbox');
    id = created.getId();
    props.setProperty('INBOX_SPREADSHEET_ID', id);
  }
  return SpreadsheetApp.openById(id);
}

function tab_(name, headers) {
  var ss = spreadsheet_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);

    if (body.kind === 'message') {
      tab_(MESSAGE_TAB, MESSAGE_HEADERS).appendRow([
        new Date(),
        body.id || '',
        body.name || '',
        body.category || '',
        body.message || '',
        body.anonymous ? 'yes' : 'no',
      ]);
      return json_({ ok: true, tab: MESSAGE_TAB });
    }

    if (body.kind === 'donation') {
      tab_(DONATION_TAB, DONATION_HEADERS).appendRow([
        new Date(),
        body.id || '',
        body.donorName || '',
        Number(body.amount) || 0,
        body.method || '',
        body.transactionReference || '',
        body.note || '',
        body.verified ? 'yes' : 'no',
      ]);
      return json_({ ok: true, tab: DONATION_TAB });
    }

    return json_({ ok: false, error: 'unknown kind: ' + body.kind });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** Smoke test: open the /exec URL in a browser. */
function doGet() {
  return json_({ ok: true, service: 'sabiha-family-inbox' });
}