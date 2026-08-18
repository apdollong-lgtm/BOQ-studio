const GAS_WEBAPP_URL =
  process.env.GAS_WEBAPP_URL ||
  'https://script.google.com/macros/s/AKfycbxPGycVSthvpqgNT8r7Ji6kkvpw9M1EX3EqwaQzQSAn1GBa_9KA7_JbMD3iORiJcX8NWg/exec';

async function postGas(action, payload) {
  const body = JSON.stringify({ action, payload: payload != null ? payload : {} });
  const headers = { 'Content-Type': 'text/plain;charset=utf-8' };
  let url = GAS_WEBAPP_URL;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { method: 'POST', headers, body, redirect: 'manual' });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get('location');
      if (!loc) break;
      url = loc;
      continue;
    }
    return r;
  }
  return fetch(GAS_WEBAPP_URL, { method: 'POST', headers, body, redirect: 'follow' });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const incoming =
      req.method === 'GET'
        ? { action: (req.query && (req.query.action || req.query.api)) || 'bootstrap', payload: req.query || {} }
        : typeof req.body === 'string'
          ? JSON.parse(req.body || '{}')
          : req.body || {};

    const action = incoming.action || 'bootstrap';
    const payload = incoming.payload != null ? incoming.payload : incoming;
    let r;
    if (req.method === 'GET' || action === 'bootstrap' || action === 'info') {
      const qs = new URLSearchParams({ action }).toString();
      r = await fetch(GAS_WEBAPP_URL + '?' + qs, { redirect: 'follow' });
    } else {
      r = await postGas(action, payload);
    }

    const text = await r.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      return res.status(502).json({
        ok: false,
        error: 'เชื่อม Google Sheets ไม่สำเร็จ — ตรวจ Web app ของ Apps Script',
      });
    }
    return res.status(200).json(json);
  } catch (err) {
    return res.status(502).json({ ok: false, error: String(err.message || err) });
  }
};
