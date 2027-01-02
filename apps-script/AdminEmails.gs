/** Admin Gmail allowlist backup & D1-quota fallback tab: Admin_Emails */
function ensureAdminEmailsSheet_() {
  const ss = SpreadsheetApp.openById(PROPS().getProperty('SHEET_ID'));
  let sh = ss.getSheetByName('Admin_Emails');
  if (!sh) {
    sh = ss.insertSheet('Admin_Emails');
    sh.getRange(1, 1, 1, 3).setValues([['Email', 'Added_By', 'Created_At']]);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 3).setValues([['Email', 'Added_By', 'Created_At']]);
  }
  return sh;
}

function readAdminEmailsRows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, 3).getValues();
  const out = [];
  for (let i = 0; i < vals.length; i++) {
    const email = String(vals[i][0] || '').trim().toLowerCase();
    if (!email) continue;
    out.push({
      email: email,
      addedBy: String(vals[i][1] || '').trim().toLowerCase(),
      createdAt: vals[i][2] ? String(vals[i][2]) : '',
    });
  }
  return out;
}

function sheetAdminEmailsList() {
  const sh = ensureAdminEmailsSheet_();
  return { emails: readAdminEmailsRows_(sh) };
}

function sheetAdminEmailAdd(rawEmail, rawAddedBy) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
    throw Error('รูปแบบอีเมลไม่ถูกต้อง');
  }
  const addedBy = String(rawAddedBy || '').trim().toLowerCase();
  const sh = ensureAdminEmailsSheet_();
  const rows = readAdminEmailsRows_(sh);
  if (!rows.some(function (r) { return r.email === email; })) {
    sh.appendRow([email, addedBy, new Date().toISOString()]);
  }
  return { emails: readAdminEmailsRows_(sh) };
}

function sheetAdminEmailRemove(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  const sh = ensureAdminEmailsSheet_();
  const last = sh.getLastRow();
  if (last >= 2) {
    const vals = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = vals.length - 1; i >= 0; i--) {
      if (String(vals[i][0] || '').trim().toLowerCase() === email) {
        sh.deleteRow(i + 2);
      }
    }
  }
  return { emails: readAdminEmailsRows_(sh) };
}
