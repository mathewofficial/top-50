const MAX = 20;
const $ = id => document.getElementById(id);
const bewaar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const lees = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

let keuze = lees("keuze", []);
let apparaat = lees("apparaat", null);
if (!apparaat) { apparaat = crypto.randomUUID(); bewaar("apparaat", apparaat); }

const sleutel = s => (s.titel + "|" + s.artiest).toLowerCase()
  .normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/\(.*?\)|\[.*?\]| - .*?(remaster|version|edit).*?(?=\||$)/g, "")
  .replace(/[^\p{L}\p{N}|]/gu, "");

const ONLINE = !!(SUPABASE_URL && SUPABASE_KEY);
async function db(functie, gegevens = {}) {
  const r = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/${functie}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(gegevens)
  });
  const tekst = await r.text();
  if (!r.ok) throw new Error(JSON.parse(tekst || "{}").message || r.status);
  return tekst ? JSON.parse(tekst) : null;
}

const meld = t => $("melding").textContent = t;

function rij(s, nr, knoppen = []) {
  const li = document.createElement("li");
  if (nr) li.append(Object.assign(document.createElement("span"), { className: "nr", textContent: nr }));
  if (s.hoes) li.append(Object.assign(document.createElement("img"), { src: s.hoes, alt: "" }));
  const t = Object.assign(document.createElement("span"), { className: "tekst", textContent: s.titel });
  t.append(Object.assign(document.createElement("small"), { textContent: s.artiest }));
  li.append(t);
  for (const [label, actie, uit] of knoppen)
    li.append(Object.assign(document.createElement("button"), { type: "button", textContent: label, onclick: actie, disabled: !!uit }));
  return li;
}

function toonKeuze() {
  bewaar("keuze", keuze);
  $("teller").textContent = keuze.length;
  $("verstuur").disabled = !keuze.length;
  $("keuze").replaceChildren(...keuze.map((s, i) => rij(s, i + 1, [
    ["↑", () => { [keuze[i - 1], keuze[i]] = [keuze[i], keuze[i - 1]]; toonKeuze(); }, i === 0],
    ["✕", () => { keuze.splice(i, 1); toonKeuze(); }]
  ])));
}

function voegToe(s) {
  if (keuze.length >= MAX) return meld("Je hebt al 20 liedjes.");
  if (keuze.some(k => sleutel(k) === sleutel(s))) return meld("Dat liedje staat al in je lijst.");
  keuze.push(s); meld("Toegevoegd: " + s.titel); toonKeuze();
}

$("zoekForm").onsubmit = async e => {
  e.preventDefault();
  const q = $("zoek").value.trim();
  if (!q) return;
  meld("Zoeken…");
  try {
    const r = await fetch("https://itunes.apple.com/search?media=music&entity=song&limit=10&country=NL&term=" + encodeURIComponent(q));
    const d = await r.json();
    const songs = d.results.map(x => ({ titel: x.trackName, artiest: x.artistName, hoes: x.artworkUrl60 }));
    $("resultaten").replaceChildren(...songs.map(s => rij(s, "", [["+", () => voegToe(s)]])));
    meld(songs.length ? "" : "Niets gevonden. Voeg het zelf toe.");
  } catch { meld("Zoeken lukt nu niet. Voeg het liedje zelf toe."); }
};

$("eigenForm").onsubmit = e => {
  e.preventDefault();
  const titel = $("eTitel").value.trim(), artiest = $("eArtiest").value.trim();
  if (titel && artiest) { voegToe({ titel, artiest, hoes: "" }); e.target.reset(); }
};

$("verstuurForm").onsubmit = async e => {
  e.preventDefault();
  const stem = { apparaat, naam: $("naam").value.trim(), liedjes: keuze.map(s => ({ ...s, sleutel: sleutel(s) })) };
  if (!stem.naam || !keuze.length) return;
  $("verstuur").disabled = true; meld("Versturen…");
  try {
    if (ONLINE) await db("stem", { p_apparaat: stem.apparaat, p_naam: stem.naam, p_liedjes: stem.liedjes });
    else bewaar("demoStem", stem);
    meld("Bedankt, je stem is opgeslagen! Opnieuw versturen vervangt je oude stem.");
  } catch (err) { meld("Versturen mislukt: " + err.message); }
  $("verstuur").disabled = false;
};

function demoUitslag() {
  const s = lees("demoStem", null);
  return { open: true, stemmers: s ? 1 : 0, lijst: s ? s.liedjes.map((l, i) => ({ ...l, punten: MAX - i })) : [] };
}

let timer;
async function toonLijst() {
  clearInterval(timer);
  $("status").textContent = "Laden…";
  $("top").replaceChildren(); $("aftel").hidden = true;
  let d;
  try { d = ONLINE ? await db("uitslag") : demoUitslag(); }
  catch { return $("status").textContent = "De lijst kon niet geladen worden."; }
  if (ONLINE && d.open) return $("status").textContent = `Het stemmen is nog open (${d.stemmers} stemmers). De lijst verschijnt als de stembus dicht is.`;
  $("status").textContent = (ONLINE ? "" : "Demostand. ") + `${d.stemmers} stemmers`;
  // Nummer 50 bovenaan, nummer 1 onderaan.
  const rijen = d.lijst.map((s, i) => rij(s, i + 1)).reverse();
  $("top").replaceChildren(...rijen);
  $("aftel").hidden = !rijen.length;
  $("aftel").onclick = () => {
    clearInterval(timer);
    rijen.forEach(r => r.hidden = true);
    let i = 0;
    const volgende = () => {
      if (i >= rijen.length) return clearInterval(timer);
      rijen[i].hidden = false; rijen[i++].scrollIntoView({ block: "end", behavior: "smooth" });
    };
    volgende(); timer = setInterval(volgende, 4000);
  };
}

function tab(lijst) {
  $("lijst").hidden = !lijst; $("stem").hidden = lijst;
  $("tabLijst").classList.toggle("actief", lijst); $("tabStem").classList.toggle("actief", !lijst);
  meld("");
  if (lijst) toonLijst(); else clearInterval(timer);
}
$("tabStem").onclick = () => tab(false);
$("tabLijst").onclick = () => tab(true);
$("ververs").onclick = toonLijst;
$("titel").textContent = document.title = TITEL;
toonKeuze();
