// Zet op false als de stembus dicht is (daarna: Implementeren > Implementaties beheren > nieuwe versie).
const STEMMEN_OPEN = true;

function blad() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName("stemmen") || ss.insertSheet("stemmen");
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Kolommen: apparaat, naam, liedjes (JSON), tijd
function doPost(e) {
  const slot = LockService.getScriptLock();
  slot.waitLock(20000);
  try {
    if (!STEMMEN_OPEN) return json({ ok: false, fout: "De stembus is dicht." });
    const d = JSON.parse(e.postData.contents);
    const kort = (t, n) => String(t || "").slice(0, n);
    const gezien = {};
    const liedjes = (d.liedjes || []).filter(l => l.sleutel && !gezien[l.sleutel] && (gezien[l.sleutel] = true))
      .slice(0, 20)
      .map(l => ({ sleutel: kort(l.sleutel, 200), titel: kort(l.titel, 100), artiest: kort(l.artiest, 100), hoes: kort(l.hoes, 300) }));
    const apparaat = kort(d.apparaat, 40), naam = kort(d.naam, 30);
    if (!apparaat || !naam || !liedjes.length) return json({ ok: false, fout: "Onvolledige stem." });
    const s = blad();
    const nr = s.getDataRange().getValues().findIndex(r => r[0] === "id:" + apparaat);
    // Voorvoegsels voorkomen dat invoer als formule wordt gelezen.
    const rij = ["id:" + apparaat, "naam: " + naam, JSON.stringify(liedjes), new Date()];
    if (nr >= 0) s.getRange(nr + 1, 1, 1, 4).setValues([rij]); else s.appendRow(rij);
    return json({ ok: true });
  } finally {
    slot.releaseLock();
  }
}

function doGet() {
  const rijen = blad().getDataRange().getValues().filter(r => String(r[0]).indexOf("id:") === 0);
  if (STEMMEN_OPEN) return json({ open: true, stemmers: rijen.length, lijst: [] });
  const totaal = {};
  rijen.forEach(r => JSON.parse(r[2]).forEach((l, i) => {
    const t = totaal[l.sleutel] || (totaal[l.sleutel] = { titel: l.titel, artiest: l.artiest, hoes: l.hoes, punten: 0, stemmen: 0 });
    t.punten += 20 - i;
    t.stemmen++;
  }));
  const lijst = Object.keys(totaal).map(k => totaal[k])
    .sort((a, b) => b.punten - a.punten || b.stemmen - a.stemmen || a.titel.localeCompare(b.titel))
    .slice(0, 50);
  return json({ open: false, stemmers: rijen.length, lijst: lijst });
}
