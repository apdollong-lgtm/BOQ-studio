/**
 * BOQ Studio — Google Apps Script
 *
 * กด Run ฟังก์ชัน `run` หนึ่งครั้ง:
 * 1) สร้าง Google Sheet จากข้อมูลในเว็บ (ถ้ายังไม่มี)
 * 2) ใส่หัวตาราง + ข้อมูลตัวอย่างเมื่อชีตว่าง
 * 3) เก็บ Spreadsheet ID ไว้ใน Project Properties เพื่อให้เว็บเชื่อมอัตโนมัติ
 */

const APP_NAME = 'BOQ Studio';
const SPREADSHEET_TITLE = 'BOQ Studio Database';
const PROP_SPREADSHEET_ID = 'SPREADSHEET_ID';
const PROP_SPREADSHEET_URL = 'SPREADSHEET_URL';
const TZ = 'Asia/Bangkok';

const TABS = {
  SETTINGS: 'Settings',
  ITEMS: 'Items',
  SUMMARY: 'Summary',
};

const ITEM_HEADERS = [
  'ID', 'หมวดงาน', 'รายการ', 'หน่วย', 'ปริมาณ',
  'ราคาวัสดุ/หน่วย', 'ค่าแรง/หน่วย', 'ค่าวัสดุรวม', 'ค่าแรงรวม', 'ราคารวม', 'อัปเดตล่าสุด',
];
const ITEM_WIDTHS = [110, 160, 280, 80, 90, 130, 120, 120, 120, 120, 150];

const SETTING_HEADERS = ['Key', 'Value'];
const CAT_ORDER = [
  'งานโครงสร้าง', 'งานสถาปัตยกรรม', 'งานระบบไฟฟ้า', 'งานระบบสุขาภิบาล',
  'งานระบบปรับอากาศ', 'งานภายนอก/ภูมิทัศน์', 'งานอื่นๆ',
];

const SEED_PROJECT = 'อาคารสำนักงาน 2 ชั้น (ตัวอย่าง)';
const SEED_FACTOR = 1.3;
const SEED_ITEMS = [
  { category: 'งานโครงสร้าง', desc: 'งานขุดดินฐานราก', unit: 'ลบ.ม.', qty: 120, matPrice: 0, laborPrice: 180 },
  { category: 'งานโครงสร้าง', desc: "คอนกรีตโครงสร้าง fc' 240", unit: 'ลบ.ม.', qty: 85, matPrice: 2350, laborPrice: 450 },
  { category: 'งานโครงสร้าง', desc: 'เหล็กเสริม SD40', unit: 'ตัน', qty: 9.5, matPrice: 26500, laborPrice: 3800 },
  { category: 'งานโครงสร้าง', desc: 'ไม้แบบและค้ำยัน', unit: 'ตร.ม.', qty: 640, matPrice: 180, laborPrice: 145 },
  { category: 'งานสถาปัตยกรรม', desc: 'ผนังก่ออิฐมอญ ฉาบเรียบ 2 หน้า', unit: 'ตร.ม.', qty: 520, matPrice: 285, laborPrice: 220 },
  { category: 'งานสถาปัตยกรรม', desc: 'กระเบื้องพื้นแกรนิตโต้ 60x60', unit: 'ตร.ม.', qty: 310, matPrice: 420, laborPrice: 180 },
  { category: 'งานสถาปัตยกรรม', desc: 'ฝ้าเพดานยิปซัมโครงเคร่าอลูมิเนียม', unit: 'ตร.ม.', qty: 290, matPrice: 210, laborPrice: 120 },
  { category: 'งานสถาปัตยกรรม', desc: 'ประตู-หน้าต่างอลูมิเนียมพร้อมกระจก', unit: 'ตร.ม.', qty: 78, matPrice: 2800, laborPrice: 350 },
  { category: 'งานสถาปัตยกรรม', desc: 'งานสีภายใน-ภายนอก', unit: 'ตร.ม.', qty: 1040, matPrice: 65, laborPrice: 55 },
  { category: 'งานระบบไฟฟ้า', desc: 'ตู้ MDB พร้อมอุปกรณ์', unit: 'ชุด', qty: 1, matPrice: 85000, laborPrice: 12000 },
  { category: 'งานระบบไฟฟ้า', desc: 'เดินสายไฟและท่อร้อยสาย', unit: 'จุด', qty: 145, matPrice: 480, laborPrice: 280 },
  { category: 'งานระบบไฟฟ้า', desc: 'โคมไฟ LED panel', unit: 'ชุด', qty: 88, matPrice: 850, laborPrice: 120 },
  { category: 'งานระบบสุขาภิบาล', desc: 'สุขภัณฑ์พร้อมอุปกรณ์', unit: 'ชุด', qty: 12, matPrice: 8500, laborPrice: 1500 },
  { category: 'งานระบบสุขาภิบาล', desc: 'ท่อประปา PPR และท่อระบายน้ำ', unit: 'จุด', qty: 36, matPrice: 650, laborPrice: 420 },
  { category: 'งานระบบปรับอากาศ', desc: 'เครื่องปรับอากาศ Split type 24000 BTU', unit: 'ชุด', qty: 14, matPrice: 22000, laborPrice: 3500 },
  { category: 'งานภายนอก/ภูมิทัศน์', desc: 'ถนนคอนกรีตและลานจอดรถ', unit: 'ตร.ม.', qty: 420, matPrice: 380, laborPrice: 150 },
  { category: 'งานภายนอก/ภูมิทัศน์', desc: 'งานจัดสวนและปูหญ้า', unit: 'ตร.ม.', qty: 180, matPrice: 120, laborPrice: 90 },
];

/**
 * กด Run ฟังก์ชันนี้ใน Apps Script Editor
 */
function run() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const result = connectAndSeed_();
    Logger.log('===== BOQ Studio Setup เสร็จแล้ว =====');
    Logger.log('Spreadsheet : ' + result.name);
    Logger.log('Spreadsheet ID: ' + result.spreadsheetId);
    Logger.log('URL: ' + result.url);
    Logger.log('สถานะ: ' + result.status);
    Logger.log('รายการในชีต: ' + result.itemCount);
    Logger.log('ใส่ข้อมูลตัวอย่าง: ' + (result.seeded ? 'ใช่' : 'ไม่ (มีข้อมูลอยู่แล้ว)'));
    Logger.log('ID ถูกบันทึกใน Project Properties แล้ว (Project Settings > Script Properties)');
    Logger.log('Web App URL: ' + (safeWebAppUrl_() || 'ยังไม่ได้ deploy · Deploy > New deployment > Web app'));
    return result;
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  e = e || { parameter: {} };
  const p = e.parameter || {};
  if (p.api || p.action) {
    return json_(handleApi_(p.action || p.api, p));
  }
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle(APP_NAME + ' — ระบบจัดการบัญชีปริมาณงานก่อสร้าง')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (error) {
    return HtmlService.createHtmlOutput(
      '<meta charset="UTF-8"><div style="padding:24px;font-family:sans-serif">' +
      '<h2>โหลดหน้าเว็บไม่สำเร็จ</h2><pre>' +
      String(error && error.message ? error.message : error) +
      '</pre></div>'
    );
  }
}

function doPost(e) {
  let body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'invalid_json' });
  }
  const payload = body.payload != null ? body.payload : body;
  return json_(handleApi_(body.action, payload));
}

function handleApi_(action, payload) {
  action = String(action || '').toLowerCase();
  if (action === 'bootstrap' || action === 'all' || action === 'get' || action === '1') {
    return getBootstrapData();
  }
  if (action === 'save' || action === 'sync') {
    const state = payload && payload.state ? payload.state : payload;
    return saveBoqState(state || {});
  }
  if (action === 'info') return getSheetInfo();
  return { ok: false, error: 'unknown_action' };
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getBootstrapData() {
  const storedId = PropertiesService.getScriptProperties().getProperty(PROP_SPREADSHEET_ID);
  try {
    const ss = getOrCreateSpreadsheet_();
    ensureSchema_(ss);
    const seeded = seedIfEmpty_(ss);
    rememberSpreadsheet_(ss);
    const state = readState_(ss);
    return {
      ok: true,
      needsSetup: false,
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      spreadsheetName: ss.getName(),
      seeded: seeded,
      state: state,
    };
  } catch (error) {
    return {
      ok: false,
      needsSetup: true,
      spreadsheetId: storedId || '',
      spreadsheetUrl: '',
      state: emptyState_(),
      error: String(error.message || error),
    };
  }
}

function saveBoqState(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = getOrCreateSpreadsheet_();
    ensureSchema_(ss);
    writeState_(ss, payload || {});
    rememberSpreadsheet_(ss);
    return {
      ok: true,
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      itemCount: Math.max(0, ss.getSheetByName(TABS.ITEMS).getLastRow() - 1),
    };
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  } finally {
    lock.releaseLock();
  }
}

function getSheetInfo() {
  const props = PropertiesService.getScriptProperties();
  return {
    spreadsheetId: props.getProperty(PROP_SPREADSHEET_ID) || '',
    spreadsheetUrl: props.getProperty(PROP_SPREADSHEET_URL) || '',
    webAppUrl: safeWebAppUrl_() || '',
  };
}

function UNLINK_SPREADSHEET() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty(PROP_SPREADSHEET_ID);
  props.deleteProperty(PROP_SPREADSHEET_URL);
  Logger.log('ยกเลิกการผูก Spreadsheet แล้ว · เรียก run() อีกครั้งเพื่อสร้างเล่มใหม่');
}

function connectAndSeed_() {
  const existingId = PropertiesService.getScriptProperties().getProperty(PROP_SPREADSHEET_ID);
  const ss = getOrCreateSpreadsheet_();
  ensureSchema_(ss);
  const seeded = seedIfEmpty_(ss);
  rememberSpreadsheet_(ss);
  writeSetting_(ss, 'Web App URL', safeWebAppUrl_() || '(ยังไม่ได้ deploy)');
  writeSetting_(ss, 'Setup At', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'));
  refreshSummary_(ss);
  return {
    ok: true,
    status: existingId && existingId === ss.getId() ? 'เชื่อมชีตเดิม' : 'สร้างชีตใหม่',
    name: ss.getName(),
    spreadsheetId: ss.getId(),
    url: ss.getUrl(),
    seeded: seeded,
    itemCount: Math.max(0, ss.getSheetByName(TABS.ITEMS).getLastRow() - 1),
  };
}

function getOrCreateSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(PROP_SPREADSHEET_ID);
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (err) {
      Logger.log('เปิด Spreadsheet เดิมไม่ได้ (' + id + ') · จะสร้างเล่มใหม่: ' + err);
    }
  }
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) {
      rememberSpreadsheet_(active);
      return active;
    }
  } catch (err) {
    // standalone script
  }
  const ss = SpreadsheetApp.create(SPREADSHEET_TITLE);
  ss.setSpreadsheetTimeZone(TZ);
  rememberSpreadsheet_(ss);
  return ss;
}

function rememberSpreadsheet_(ss) {
  PropertiesService.getScriptProperties().setProperties({
    [PROP_SPREADSHEET_ID]: ss.getId(),
    [PROP_SPREADSHEET_URL]: ss.getUrl(),
  }, false);
}

function ensureSchema_(ss) {
  ensureSettings_(ss);
  ensureItems_(ss);
  ensureSummary_(ss);
  deleteDefaultSheet_(ss);
}

function ensureSettings_(ss) {
  let sh = ss.getSheetByName(TABS.SETTINGS);
  if (!sh) sh = ss.insertSheet(TABS.SETTINGS);
  const header = sh.getRange(1, 1, 1, SETTING_HEADERS.length);
  header.setValues([SETTING_HEADERS])
    .setFontWeight('bold')
    .setBackground('#233F58')
    .setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 200);
  sh.setColumnWidth(2, 520);
}

function ensureItems_(ss) {
  let sh = ss.getSheetByName(TABS.ITEMS);
  if (!sh) sh = ss.insertSheet(TABS.ITEMS);
  sh.getRange(1, 1, 1, ITEM_HEADERS.length)
    .setValues([ITEM_HEADERS])
    .setFontWeight('bold')
    .setBackground('#233F58')
    .setFontColor('#FFFFFF')
    .setHorizontalAlignment('center');
  sh.setFrozenRows(1);
  ITEM_WIDTHS.forEach(function (w, i) {
    sh.setColumnWidth(i + 1, w);
  });
  sh.getRange('E2:J').setNumberFormat('#,##0.00');
}

function ensureSummary_(ss) {
  let sh = ss.getSheetByName(TABS.SUMMARY);
  if (!sh) sh = ss.insertSheet(TABS.SUMMARY, 0);
  buildSummary_(sh);
}

function buildSummary_(sh) {
  sh.clear();
  sh.setColumnWidth(1, 240);
  sh.setColumnWidth(2, 220);
  sh.setColumnWidth(3, 160);
  sh.getRange('A1:C1').merge()
    .setValue('BOQ Studio — สรุปบัญชีปริมาณงาน')
    .setFontWeight('bold')
    .setFontSize(16)
    .setBackground('#233F58')
    .setFontColor('#FFFFFF');
  sh.setRowHeight(1, 36);

  const rows = [
    ['โครงการ', "=IFERROR(VLOOKUP(\"projectName\",Settings!A:B,2,FALSE),\"\")"],
    ['Factor F', "=IFERROR(VALUE(VLOOKUP(\"factorF\",Settings!A:B,2,FALSE)),1.3)"],
    ['จำนวนรายการ', '=COUNTA(Items!A2:A)'],
    ['รวมค่าวัสดุ', '=IFERROR(SUM(Items!H2:H),0)'],
    ['รวมค่าแรง', '=IFERROR(SUM(Items!I2:I),0)'],
    ['รวมทั้งสิ้น (ก่อน Factor F)', '=B5+B6'],
    ['ราคาสุทธิ (รวม Factor F)', '=B7*B3'],
  ];
  sh.getRange(3, 1, rows.length, 2).setValues(rows);
  sh.getRange('A3:A9').setFontWeight('bold').setBackground('#EAF0F5');
  sh.getRange('B5:B8').setNumberFormat('#,##0.00');
  sh.getRange('A9:B9').setFontWeight('bold').setBackground('#FBF0D9');

  sh.getRange('A11').setValue('สรุปตามหมวดงาน').setFontWeight('bold').setFontSize(12).setFontColor('#233F58');
  const catStart = 12;
  CAT_ORDER.forEach(function (cat, i) {
    const row = catStart + i;
    sh.getRange(row, 1).setValue(cat);
    sh.getRange(row, 2).setFormula('=IFERROR(SUMIF(Items!B:B,A' + row + ',Items!J:J),0)');
  });
  sh.getRange(catStart, 2, CAT_ORDER.length, 1).setNumberFormat('#,##0.00');
  sh.setFrozenRows(1);
}

function refreshSummary_(ss) {
  const sh = ss.getSheetByName(TABS.SUMMARY);
  if (sh) buildSummary_(sh);
}

function seedIfEmpty_(ss) {
  const itemsSh = ss.getSheetByName(TABS.ITEMS);
  if (itemsSh.getLastRow() > 1) return false;
  const project = readSetting_(ss, 'projectName');
  if (!project) writeSetting_(ss, 'projectName', SEED_PROJECT);
  if (!readSetting_(ss, 'factorF')) writeSetting_(ss, 'factorF', String(SEED_FACTOR));
  const now = new Date();
  const rows = SEED_ITEMS.map(function (it, i) {
    return itemToRow_(Object.assign({ id: 'seed-' + (i + 1) }, it), now);
  });
  itemsSh.getRange(2, 1, rows.length, ITEM_HEADERS.length).setValues(rows);
  refreshSummary_(ss);
  return true;
}

function readState_(ss) {
  return {
    projectName: readSetting_(ss, 'projectName') || '',
    factorF: Number(readSetting_(ss, 'factorF') || SEED_FACTOR) || SEED_FACTOR,
    items: readItems_(ss),
  };
}

function writeState_(ss, payload) {
  const projectName = String(payload.projectName || '');
  const factorF = Number(payload.factorF || SEED_FACTOR) || SEED_FACTOR;
  writeSetting_(ss, 'projectName', projectName);
  writeSetting_(ss, 'factorF', String(factorF));
  writeSetting_(ss, 'Updated At', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'));
  writeItems_(ss, Array.isArray(payload.items) ? payload.items : []);
  refreshSummary_(ss);
}

function readItems_(ss) {
  const sh = ss.getSheetByName(TABS.ITEMS);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(2, 1, last - 1, ITEM_HEADERS.length).getValues();
  return values.filter(function (row) {
    return String(row[0] || row[2] || '').trim();
  }).map(function (row) {
    return {
      id: String(row[0] || ''),
      category: String(row[1] || 'งานอื่นๆ'),
      desc: String(row[2] || ''),
      unit: String(row[3] || 'หน่วย'),
      qty: Number(row[4]) || 0,
      matPrice: Number(row[5]) || 0,
      laborPrice: Number(row[6]) || 0,
    };
  });
}

function writeItems_(ss, items) {
  const sh = ss.getSheetByName(TABS.ITEMS);
  const last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, ITEM_HEADERS.length).clearContent();
  if (!items.length) return;
  const now = new Date();
  const rows = items.map(function (it) {
    return itemToRow_(it, now);
  });
  sh.getRange(2, 1, rows.length, ITEM_HEADERS.length).setValues(rows);
}

function itemToRow_(it, now) {
  const qty = Number(it.qty) || 0;
  const mat = Number(it.matPrice) || 0;
  const lab = Number(it.laborPrice) || 0;
  return [
    String(it.id || uid_()),
    String(it.category || 'งานอื่นๆ'),
    String(it.desc || ''),
    String(it.unit || 'หน่วย'),
    qty,
    mat,
    lab,
    qty * mat,
    qty * lab,
    qty * mat + qty * lab,
    now,
  ];
}

function readSetting_(ss, key) {
  const map = readSettingsMap_(ss);
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : '';
}

function readSettingsMap_(ss) {
  const sh = ss.getSheetByName(TABS.SETTINGS);
  const last = sh.getLastRow();
  const map = {};
  if (last < 2) return map;
  sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (row) {
    const key = String(row[0] || '').trim();
    if (key) map[key] = row[1];
  });
  return map;
}

function writeSetting_(ss, key, value) {
  const sh = ss.getSheetByName(TABS.SETTINGS);
  const last = sh.getLastRow();
  if (last >= 2) {
    const keys = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === key) {
        sh.getRange(i + 2, 2).setValue(value);
        return;
      }
    }
  }
  sh.appendRow([key, value]);
}

function deleteDefaultSheet_(ss) {
  const sheets = ss.getSheets();
  if (sheets.length < 2) return;
  sheets.forEach(function (sh) {
    const name = sh.getName();
    if (name === 'Sheet1' || name === 'ชีต1') ss.deleteSheet(sh);
  });
}

function emptyState_() {
  return { projectName: '', factorF: SEED_FACTOR, items: [] };
}

function uid_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

function safeWebAppUrl_() {
  try {
    return ScriptApp.getService().getUrl() || '';
  } catch (err) {
    return '';
  }
}
