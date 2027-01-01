'use strict';
// ---------- Speicher (alles bleibt auf dem Handy) ----------
const KEY = 'fitness-daten-v1', KEY_LAUF = 'fitness-lauf-v1';
const leer = () => ({ uebungen: [], programme: [], trainings: [] });
function lies(k, ersatz) { try { return JSON.parse(localStorage.getItem(k)) || ersatz; } catch { return ersatz; } }
let daten = lies(KEY, leer());
let lauf = lies(KEY_LAUF, null); // laufendes Workout, übersteht ein Neuladen
function speichern() {
  try { localStorage.setItem(KEY, JSON.stringify(daten)); }
  catch { alert('Speichern fehlgeschlagen! Bitte sofort eine Sicherung herunterladen.'); }
}
function laufSpeichern() {
  try { lauf ? localStorage.setItem(KEY_LAUF, JSON.stringify(lauf)) : localStorage.removeItem(KEY_LAUF); } catch {}
}
navigator.storage?.persist?.(); // Android soll die Daten nicht automatisch löschen

// ---------- Hilfen ----------
const app = document.getElementById('app');
const $ = s => app.querySelector(s);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const zwei = n => String(n).padStart(2, '0');
function zeit(sek) {
  sek = Math.max(0, Math.floor(sek));
  const h = Math.floor(sek / 3600), m = Math.floor(sek / 60) % 60;
  return (h ? h + ':' + zwei(m) : m) + ':' + zwei(sek % 60);
}
// "45" = 45 Minuten, "45:30" = mm:ss, "1:02:03" = h:mm:ss
function zeitLesen(t) {
  if (!/^\d{1,3}(:[0-5]?\d){0,2}$/.test(t.trim())) return null;
  const p = t.trim().split(':').map(Number);
  const s = p.length === 1 ? p[0] * 60 : p.reduce((a, b) => a * 60 + b, 0);
  return s > 0 ? s : null;
}
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`; };
const datumText = iso => iso.split('-').reverse().join('.');
const uebung = i => daten.uebungen.find(u => u.id === i);
const programm = i => daten.programme.find(p => p.id === i);
const sortiert = () => [...daten.uebungen].sort((a, b) => (b.favorit - a.favorit) || a.name.localeCompare(b.name, 'de'));
const trainingsVon = p => daten.trainings.filter(t => t.programmId === p).sort((a, b) => b.datum.localeCompare(a.datum));
const bestzeit = p => { const l = trainingsVon(p); return l.length ? Math.min(...l.map(t => t.sekunden)) : null; };
const schrittText = s => { const u = uebung(s.uebungId); return u.art === 'zeit' ? `${s.wert} s ${u.name}` : `${s.wert}× ${u.name}`; };
const zurueckKnopf = ziel => `<button data-a="geh" data-z="${ziel}">‹ Zurück</button>`;

// ---------- Motivation ----------
// Kennung des Ablaufs: Zwischenzeiten werden nur bei gleichem Ablauf verglichen
const ablauf = schritte => schritte.map(s => s.uebungId + ':' + s.wert).join();
// Summe je Übung (Wiederholungen bzw. Sekunden)
function summen(schritte) {
  const m = {};
  for (const s of schritte) m[s.uebungId] = (m[s.uebungId] || 0) + s.wert;
  return m;
}
function gesamtZaehler() {
  const m = {};
  for (const t of daten.trainings) {
    // Nachgetragene Zeiten ohne eigene Summe: Ablauf des Programms verwenden
    const su = t.summe || summen(programm(t.programmId)?.schritte || []);
    for (const [u, n] of Object.entries(su)) m[u] = (m[u] || 0) + n;
  }
  return m;
}
// Schnellstes Training mit Zwischenzeiten und gleichem Ablauf
function bestLauf(pid, kennung) {
  return trainingsVon(pid).filter(t => t.zwischen && t.ablauf === kennung).sort((a, b) => a.sekunden - b.sekunden)[0];
}
function abzeichen() {
  const n = daten.trainings.length, z = gesamtZaehler();
  const wdh = Object.entries(z).reduce((a, [u, x]) => a + (uebung(u)?.art === 'wdh' ? x : 0), 0);
  const morgens = daten.trainings.filter(t => t.morgens).length;
  const rekord = daten.programme.some(p => {
    const l = [...trainingsVon(p.id)].reverse();
    return l.some((t, i) => i && t.sekunden < Math.min(...l.slice(0, i).map(x => x.sekunden)));
  });
  return [
    ['🥇', 'Erster Schweiß', '1 Training', n >= 1], ['🔟', 'Zweistellig', '10 Trainings', n >= 10],
    ['💪', 'Dranbleiber', '25 Trainings', n >= 25], ['🔥', 'Feuer und Flamme', '50 Trainings', n >= 50],
    ['👑', 'Hunderter', '100 Trainings', n >= 100], ['🚀', 'Schneller als ich', 'Bestzeit verbessert', rekord],
    ['🌅', 'Frühaufsteher', '10× morgens', morgens >= 10], ['🧱', 'Tausender', '1.000 Wiederholungen', wdh >= 1000],
    ['🏔️', 'Bergfest', '5.000 Wiederholungen', wdh >= 5000], ['🦾', 'Maschine', '10.000 Wiederholungen', wdh >= 10000]
  ];
}
function kurve(pid) {
  const l = [...daten.trainings].filter(t => t.programmId === pid).sort((a, b) => a.datum.localeCompare(b.datum));
  if (l.length < 2) return '<p class="grau">Ab zwei Trainings siehst du hier deine Verlaufskurve.</p>';
  const werte = l.map(t => t.sekunden), min = Math.min(...werte), max = Math.max(...werte);
  const x = i => 10 + i * 300 / (l.length - 1), y = w => max === min ? 60 : 110 - (w - min) / (max - min) * 100;
  return `<div class="karte"><div class="zeile grau"><span class="f">Zeiten (unten = schneller)</span><span>${zeit(min)} – ${zeit(max)}</span></div>
    <svg viewBox="0 0 320 120" width="100%" role="img" aria-label="Verlauf der Zeiten">
    <polyline fill="none" stroke="var(--akzent)" stroke-width="3" stroke-linejoin="round" points="${werte.map((w, i) => x(i) + ',' + y(w)).join(' ')}"/>
    ${werte.map((w, i) => `<circle cx="${x(i)}" cy="${y(w)}" r="${w === min ? 7 : 4}" fill="${w === min ? '#f59e0b' : 'var(--akzent)'}"/>`).join('')}</svg>
    <div class="zeile grau"><span class="f">${datumText(l[0].datum)}</span><span>${datumText(l.at(-1).datum)}</span></div></div>`;
}
function konfetti() {
  navigator.vibrate?.([100, 60, 100, 60, 300]);
  const farben = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#a855f7'];
  for (let i = 0; i < 90; i++) {
    const k = document.createElement('i'); k.className = 'konfetti';
    k.style.cssText = `left:${Math.random() * 100}vw;background:${farben[i % 5]};animation-delay:${Math.random()}s`;
    document.body.append(k); setTimeout(() => k.remove(), 4000);
  }
}

// ---------- Kalender ----------
let kal = { pid: null, monat: '', tag: null }; // angezeigter Monat und gewählter Tag
function kalender(pid) {
  const [j, m] = kal.monat.split('-').map(Number);
  const leer = (new Date(j, m - 1, 1).getDay() + 6) % 7, tage = new Date(j, m, 0).getDate();
  const l = trainingsVon(pid), imMonat = l.filter(t => t.datum.startsWith(kal.monat)).length;
  let felder = '<span></span>'.repeat(leer);
  for (let d = 1; d <= tage; d++) {
    const iso = `${kal.monat}-${zwei(d)}`, t = l.filter(x => x.datum === iso);
    const klassen = [t.length ? 'da' : '', iso === heute() ? 'heute' : '', iso === kal.tag ? 'wahl' : ''].join(' ');
    felder += `<button class="${klassen}" data-a="tag" data-id="${iso}" ${!t.length && iso > heute() ? 'disabled' : ''}
      aria-label="${datumText(iso)}${t.length ? ', trainiert' : ''}">${d}${t.some(x => x.morgens) ? '<i>☀</i>' : ''}</button>`;
  }
  return `<div class="karte">
    <div class="zeile"><button class="klein" data-a="monat" data-i="-1" aria-label="Voriger Monat">‹</button>
      <div class="f" style="text-align:center"><b>${new Date(j, m - 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</b><div class="grau">${imMonat} Training${imMonat === 1 ? '' : 's'}</div></div>
      <button class="klein" data-a="monat" data-i="1" aria-label="Nächster Monat">›</button></div>
    <div class="kalender">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<span>${t}</span>`).join('')}${felder}</div></div>`;
}

// ---------- Ansichten ----------
let ansicht = ['start'];
function zeige(...a) { ansicht = a; clearInterval(takt); VIEWS[a[0]](a[1]); window.scrollTo(0, 0); }

const VIEWS = {
  start() {
    const n = daten.trainings.length;
    const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); // Montag dieser Woche
    const montag = `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
    const woche = daten.trainings.filter(t => t.datum >= montag && t.datum <= heute()).length;
    const grenze = new Date(); grenze.setDate(grenze.getDate() - 30);
    const alt = `${grenze.getFullYear()}-${zwei(grenze.getMonth() + 1)}-${zwei(grenze.getDate())}`;
    const erinnern = daten.gesichert ? daten.gesichert < alt : daten.trainings.some(t => t.datum < alt);
    app.innerHTML = `<header class="kopf">
      <h1>Fit <span>happens</span></h1>
      <div class="werte"><div><b>${woche}</b>diese Woche</div><div><b>${n}</b>Trainings</div><div><b>${abzeichen().filter(x => x[3]).length}</b>Abzeichen</div></div>
    </header>
    ${erinnern ? `<button class="breit hinweis" data-a="geh" data-z="sicherung">💾 ${daten.gesichert ? 'Letzte Sicherung: ' + datumText(daten.gesichert) : 'Noch nie gesichert'} – jetzt sichern</button>` : ''}
    <h2>Deine Programme</h2>
    ${daten.programme.map(p => { const best = bestzeit(p.id); return `<div class="karte programm">
      <div class="zeile"><div class="f"><div class="titel">${esc(p.name)}</div><div class="grau">${p.schritte.length} Schritte</div></div>
        <div class="best"><span>Bestzeit</span>${best ? zeit(best) : '–'}</div></div>
      <button class="haupt breit gross" data-a="start" data-id="${p.id}">▶ Starten</button>
      <div class="zeile leise">
        <button class="f" data-a="geh" data-z="verlauf" data-id="${p.id}">Verlauf</button>
        <button class="f" data-a="bearbeiten" data-id="${p.id}">Bearbeiten</button>
      </div></div>`; }).join('') || '<p class="grau">Noch kein Programm. Lege zuerst deine Übungen an, dann ein Programm.</p>'}
    <button class="breit neu" data-a="bearbeiten">+ Neues Programm</button>
    <nav class="kacheln">
      <button data-a="geh" data-z="erfolge"><i>🏅</i>Erfolge</button>
      <button data-a="geh" data-z="uebungen"><i>🏋️</i>Übungen</button>
      <button data-a="geh" data-z="sicherung"><i>💾</i>Sicherung</button>
    </nav>`;
  },

  erfolge() {
    const z = gesamtZaehler(), a = abzeichen();
    app.innerHTML = `${zurueckKnopf('start')}<h1>Erfolge</h1>
    <h2>Schon geschafft</h2>
    ${sortiert().filter(u => z[u.id]).map(u => `<div class="karte zeile"><div class="f">${esc(u.name)}</div>
      <b>${u.art === 'zeit' ? zeit(z[u.id]) + ' min' : z[u.id].toLocaleString('de-DE') + '×'}</b></div>`).join('') || '<p class="grau">Noch nichts gezählt. Leg los!</p>'}
    <h2>Abzeichen (${a.filter(x => x[3]).length} von ${a.length})</h2>
    <div class="raster">${a.map(([bild, name, ziel, da]) => `<div class="karte ${da ? '' : 'offen'}">
      <div style="font-size:34px">${da ? bild : '🔒'}</div><b>${name}</b><div class="grau">${ziel}</div></div>`).join('')}</div>`;
  },

  uebungen() {
    app.innerHTML = `${zurueckKnopf('start')}<h1>Übungen</h1>
    <div class="karte">
      <label>Name</label><input id="uname" autocomplete="off">
      <label>Art</label><select id="uart"><option value="wdh">Wiederholungen</option><option value="zeit">Dauer (Sekunden)</option></select>
      <button class="haupt breit" data-a="uebungNeu">Übung hinzufügen</button>
    </div>
    ${sortiert().map(u => `<div class="karte zeile">
      <button class="klein" data-a="favorit" data-id="${u.id}" aria-label="Favorit">${u.favorit ? '★' : '☆'}</button>
      <div class="f">${esc(u.name)}<div class="grau">${u.art === 'zeit' ? 'Dauer' : 'Wiederholungen'}</div></div>
      <button class="klein" data-a="umbenennen" data-id="${u.id}" aria-label="Umbenennen">✎</button>
      <button class="klein rot" data-a="uebungWeg" data-id="${u.id}" aria-label="Löschen">✕</button></div>`).join('')}`;
  },

  editor() {
    const p = entwurf, opt = sortiert().map(u => `<option value="${u.id}">${u.favorit ? '★ ' : ''}${esc(u.name)}${u.art === 'zeit' ? ' (s)' : ''}</option>`).join('');
    app.innerHTML = `${zurueckKnopf('start')}<h1>Programm</h1>
    <label>Name</label><input id="pname" value="${esc(p.name)}" autocomplete="off">
    <h2>Ablauf (${p.schritte.length})</h2>
    ${p.schritte.map((s, i) => `<div class="karte zeile"><div class="f">${i + 1}. ${esc(schrittText(s))}</div>
      <button class="klein" data-a="hoch" data-i="${i}" aria-label="Nach oben">↑</button>
      <button class="klein" data-a="doppeln" data-i="${i}" aria-label="Verdoppeln">⧉</button>
      <button class="klein rot" data-a="schrittWeg" data-i="${i}" aria-label="Entfernen">✕</button></div>`).join('')}
    ${daten.uebungen.length ? `
    <div class="karte"><b>Einzelner Schritt</b>
      <label>Übung</label><select id="su">${opt}</select>
      <label>Wiederholungen bzw. Sekunden</label><input id="sw" type="number" inputmode="numeric" min="1">
      <button class="breit" data-a="schrittNeu">Schritt anhängen</button></div>
    <div class="karte"><b>Stufen erzeugen</b>
      <div class="grau">z. B. 50× alle gewählten Übungen, dann 40× … bis 10×. Reihenfolge wie angetippt.</div>
      ${sortiert().filter(u => u.art === 'wdh').map(u => `<label class="haken"><input type="checkbox" data-stufe="${u.id}">${esc(u.name)} <span class="grau"></span></label>`).join('')}
      <div class="zeile"><div class="f"><label>Von</label><input id="von" type="number" value="50"></div>
      <div class="f"><label>Bis</label><input id="bis" type="number" value="10"></div>
      <div class="f"><label>Schritt</label><input id="um" type="number" value="10"></div></div>
      <button class="breit" data-a="stufen">Stufen anhängen</button></div>`
    : '<p class="grau">Lege zuerst unter „Übungen“ deine Übungen an.</p>'}
    <button class="haupt breit" data-a="programmSpeichern">Programm speichern</button>
    ${programm(p.id) ? '<button class="breit rot" data-a="programmWeg">Programm löschen</button>' : ''}`;
  },

  verlauf(pid) {
    const p = programm(pid), alle = trainingsVon(pid), best = bestzeit(pid);
    if (kal.pid !== pid) kal = { pid, monat: heute().slice(0, 7), tag: null };
    const l = kal.tag ? alle.filter(t => t.datum === kal.tag) : alle;
    app.innerHTML = `${zurueckKnopf('start')}<h1>${esc(p.name)}</h1>
    <div class="karte"><div class="grau">Bestzeit · ${alle.length} Trainings</div><div class="uhr">${best ? zeit(best) : '–'}</div></div>
    ${kalender(pid)}
    ${kurve(pid)}
    <button class="breit" data-a="geh" data-z="nachtragen" data-id="${pid}" style="margin-bottom:10px">+ Zeit nachtragen</button>
    ${kal.tag ? `<button class="breit" data-a="alleTage" style="margin:0 0 10px">${datumText(kal.tag)} · alle anzeigen</button>` : ''}
    ${l.map(t => `<div class="karte zeile"><div class="f"><b>${zeit(t.sekunden)}</b>${t.sekunden === best ? ' 🏆' : ''}
      <div class="grau">${datumText(t.datum)}${t.morgens ? ' · morgens' : ''}</div>${t.notiz ? `<div>${esc(t.notiz)}</div>` : ''}</div>
      <button class="klein" data-a="geh" data-z="aendern" data-id="${t.id}" aria-label="Ändern">✎</button>
      <button class="klein rot" data-a="trainingWeg" data-id="${t.id}" aria-label="Löschen">✕</button></div>`).join('')}`;
  },

  nachtragen(pid) { formular({ programmId: pid, datum: heute(), morgens: false, notiz: '' }); },
  aendern(tid) { formular({ ...daten.trainings.find(t => t.id === tid) }); },
  fertig() {
    const best = bestzeit(lauf.programmId);
    formular({ programmId: lauf.programmId, datum: lauf.datum, sekunden: lauf.ergebnis, morgens: false, notiz: '',
      zwischen: lauf.zwischen, ablauf: lauf.ablauf, summe: summen(lauf.schritte) }, true);
    if (best && lauf.ergebnis < best) {
      $('h1').textContent = '🏆 Neue Bestzeit!';
      $('.uhr').insertAdjacentHTML('afterend', `<p class="gut">${zeit(best - lauf.ergebnis)} schneller als bisher</p>`);
      konfetti();
    }
  },

  sicherung() {
    app.innerHTML = `${zurueckKnopf('start')}<h1>Sicherung &amp; alte Zeiten</h1>
    <div class="karte"><b>Sicherung</b><div class="grau">Die Daten liegen nur auf diesem Handy. Lade ab und zu eine Sicherung herunter.<br>${daten.gesichert ? 'Zuletzt gesichert: ' + datumText(daten.gesichert) : 'Noch nie gesichert'}</div>
      <button class="haupt breit" data-a="teilen">📤 Sicherung teilen (z. B. Google Drive)</button>
      <button class="breit" data-a="export">Sicherung herunterladen</button>
      <label>Sicherung einspielen (ersetzt alle Daten)</label><input type="file" id="datei" accept=".json,.txt,application/json,text/plain"></div>
    <div class="karte"><b>Alte Zeiten übernehmen</b>
      ${daten.programme.length ? `<label>Programm</label><select id="ip">${daten.programme.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <label>Eine Zeile pro Training: Datum; Zeit; Bemerkung</label>
      <textarea id="it" rows="6" placeholder="03.05.2026; 42:10; gut gelaufen"></textarea>
      <button class="breit" data-a="import">Übernehmen</button>` : '<p class="grau">Lege zuerst ein Programm an.</p>'}</div>`;
    const d = $('#datei'); if (d) d.onchange = einspielen;
  },

  workout() {
    if (!lauf) return zeige('start');
    if (lauf.ergebnis != null) return zeige('fertig');
    wachHalten();
    zeichneLauf();
    takt = setInterval(tick, 200);
  }
};

// Formular für Abschluss, Nachtragen und Ändern
let inArbeit = null;
function formular(t, fertig) {
  inArbeit = t;
  app.innerHTML = `${fertig ? '' : `<button data-a="geh" data-z="verlauf" data-id="${t.programmId}">‹ Zurück</button>`}
  <h1>${fertig ? 'Geschafft!' : t.id ? 'Training ändern' : 'Zeit nachtragen'}</h1>
  <p class="grau">${esc(programm(t.programmId)?.name)}</p>
  ${fertig ? `<div class="uhr">${zeit(t.sekunden)}</div>` : `<label>Zeit (Minuten:Sekunden)</label><input id="fz" value="${t.sekunden ? zeit(t.sekunden) : ''}" placeholder="42:10">`}
  <label>Datum</label><input id="fd" type="date" value="${t.datum}">
  <label class="haken"><input type="checkbox" id="fm" ${t.morgens ? 'checked' : ''}>Morgens trainiert</label>
  <label>Bemerkung</label><textarea id="fn" rows="3">${esc(t.notiz)}</textarea>
  <button class="haupt breit" data-a="trainingSpeichern">Speichern</button>
  ${fertig ? '<button class="breit rot" data-a="verwerfen">Nicht speichern</button>' : ''}`;
}

// ---------- Sprachansage ----------
const KEY_STUMM = 'fitness-stumm';
let stumm = lies(KEY_STUMM, false);
function sage(text) {
  if (stumm || !window.speechSynthesis) return;
  speechSynthesis.cancel(); // alte Ansage abbrechen
  const a = new SpeechSynthesisUtterance(text); a.lang = 'de-DE';
  speechSynthesis.speak(a);
}
const ansage = x => x.art === 'zeit' ? `${x.wert} Sekunden ${x.name}` : `${x.wert} ${x.name}`;

// ---------- Android-Zurück-Taste ----------
const tiefe = { start: 0, nachtragen: 2, aendern: 2 }; // alle anderen Ansichten: 1
// Pro Menü-Ebene ein Verlaufseintrag (nur nach einem Antippen, sonst ignoriert Chrome ihn)
function verlaufMerken() {
  for (let i = history.state?.t || 0; i < (tiefe[ansicht[0]] ?? 1); i++) history.pushState({ t: i + 1 }, '');
}
function frageSchliessen() { document.querySelector('.frage')?.remove(); }
addEventListener('popstate', () => {
  const v = ansicht[0];
  if (v === 'start') { if (history.state) history.back(); return; }
  if (v === 'workout') {
    if (document.querySelector('.frage')) return frageSchliessen();
    const f = document.createElement('div'); f.className = 'frage';
    f.innerHTML = `<div class="karte"><b>Workout abbrechen?</b><p class="grau">Die Uhr läuft weiter.</p>
      <button class="haupt breit" data-f="nein">Weitertrainieren</button><button class="breit rot" data-f="ja">Abbrechen ohne Speichern</button></div>`;
    f.onclick = e => {
      const w = e.target.dataset.f; if (!w) return;
      frageSchliessen();
      if (w === 'ja') { lauf = null; laufSpeichern(); wachEnde(); speechSynthesis?.cancel(); zeige('start'); }
      else verlaufMerken();
    };
    return document.body.append(f);
  }
  if (v === 'fertig') return; // Ergebnis bleibt stehen, bis gespeichert oder verworfen
  if (v === 'nachtragen') return zeige('verlauf', inArbeit.programmId);
  if (v === 'aendern') return zeige('verlauf', inArbeit.programmId);
  zeige('start');
});

// ---------- Workout ----------
let takt = null, sperre = null, ton = null, letztePiep = null;
const START_SEK = 5; // Countdown vor dem Start

async function wachHalten() {
  try { sperre = await navigator.wakeLock?.request('screen'); } catch {}
}
function wachEnde() { sperre?.release().catch(() => {}); sperre = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && ansicht[0] === 'workout') wachHalten();
});
function piep(hz = 880, dauer = 0.15) {
  try {
    ton = ton || new AudioContext(); ton.resume();
    const o = ton.createOscillator(); o.frequency.value = hz; o.connect(ton.destination);
    o.start(); o.stop(ton.currentTime + dauer);
  } catch {}
  navigator.vibrate?.(dauer * 1000);
}

// Zeiten werden aus der Uhrzeit berechnet, damit auch im Hintergrund nichts verloren geht
const jetzt = () => lauf.pause ?? Date.now();
const gesamt = () => Math.max(0, (jetzt() - lauf.start) / 1000);
const imSchritt = () => Math.max(0, (jetzt() - lauf.schrittStart) / 1000);
const vorlauf = () => (lauf.start - jetzt()) / 1000;

function starten(pid) {
  const p = programm(pid);
  if (!p.schritte.length) return alert('Das Programm hat noch keine Schritte.');
  const t = Date.now() + START_SEK * 1000;
  // Schritte werden kopiert, damit spätere Änderungen das laufende Workout nicht stören
  lauf = { programmId: pid, zwischen: [], ablauf: ablauf(p.schritte), datum: heute(), start: t, schrittStart: t, pause: null, i: 0,
    schritte: p.schritte.map(s => ({ uebungId: s.uebungId, name: uebung(s.uebungId).name, art: uebung(s.uebungId).art, wert: s.wert })) };
  laufSpeichern(); piep(440); sage('Gleich geht’s los: ' + ansage(lauf.schritte[0])); zeige('workout');
}

function zeichneLauf() {
  const s = lauf.schritte[lauf.i], n = lauf.schritte[lauf.i + 1], vor = vorlauf() > 0;
  const text = x => x.art === 'zeit' ? `${x.wert} s ${x.name}` : `${x.wert}× ${x.name}`;
  // Vergleich mit dem Bestlauf nach dem zuletzt beendeten Schritt
  const geist = bestLauf(lauf.programmId, lauf.ablauf);
  let abstand = '';
  if (geist && lauf.i) {
    const d = Math.round(lauf.zwischen[lauf.i - 1] - geist.zwischen[lauf.i - 1]);
    abstand = `<div class="abstand ${d > 0 ? 'rot' : 'gut'}">${zeit(Math.abs(d))} ${d > 0 ? 'hinter' : 'vor'} deinem Bestlauf</div>`;
  }
  app.innerHTML = `<div class="lauf">
    <button class="ton klein" data-a="ton" aria-label="Sprachansage ${stumm ? 'einschalten' : 'ausschalten'}">${stumm ? '🔇' : '🔊'}</button>
    <div class="uhr" id="uhr"></div>
    <progress max="${lauf.schritte.length}" value="${lauf.i}"></progress>
    <div class="grau">Schritt ${lauf.i + 1} von ${lauf.schritte.length}</div>${abstand}
    <div class="mitte">
      <div class="ring" id="ring"><div><div class="riesig" id="gross"></div></div></div>
      <div class="name">${esc(s.name)}</div>
      <p class="grau">${lauf.pause ? 'PAUSE' : vor ? 'Gleich geht’s los …' : n ? 'Danach: ' + esc(text(n)) : 'Letzter Schritt!'}</p>
    </div>
    <button class="haupt weiter" data-a="weiter" ${lauf.pause || vor ? 'disabled style="opacity:.4"' : ''}>${n ? 'Weiter' : 'Fertig'}</button>
    <div class="zeile" style="margin-top:10px">
      <button class="f" data-a="zurueck" ${lauf.i ? '' : 'disabled style="opacity:.4"'}>Zurück</button>
      <button class="f" data-a="pause" ${vor && !lauf.pause ? 'disabled style="opacity:.4"' : ''}>${lauf.pause ? 'Fortsetzen' : 'Pause'}</button>
      <button class="f rot" data-a="abbrechen">Abbrechen</button>
    </div></div>`;
  app.dataset.vor = vor ? '1' : '';
  anzeige();
}

function anzeige() {
  const s = lauf.schritte[lauf.i], v = vorlauf();
  $('#uhr').textContent = zeit(gesamt());
  // Ring: bei Zeitübungen der Ablauf der Zeit, sonst der Fortschritt im Programm
  const anteil = v > 0 ? 1 - v / START_SEK : s.art === 'zeit' ? imSchritt() / s.wert : lauf.i / lauf.schritte.length;
  $('#ring').style.setProperty('--p', Math.min(1, anteil) * 100 + '%');
  $('#gross').textContent = v > 0 ? Math.ceil(v) : s.art === 'zeit' ? zeit(Math.ceil(s.wert - imSchritt())) : s.wert + '×';
}

function tick() {
  if (!lauf || lauf.pause) return;
  const v = vorlauf(), s = lauf.schritte[lauf.i];
  if (v > 0) {
    const c = Math.ceil(v); if (c <= 3 && c !== letztePiep) { letztePiep = c; piep(440); }
  } else if (app.dataset.vor) { piep(1100, 0.4); return zeichneLauf(); }
  else if (s.art === 'zeit') {
    const rest = s.wert - imSchritt();
    if (rest <= 0) { piep(1100, 0.4); return weiter(); } // Zeitübung: automatisch weiter
    const c = Math.ceil(rest); if (c <= 3 && c !== letztePiep) { letztePiep = c; piep(); }
  }
  anzeige();
}

function weiter() {
  letztePiep = null;
  lauf.zwischen[lauf.i] = gesamt(); // Zwischenzeit merken
  if (lauf.i === lauf.schritte.length - 1) {
    lauf.ergebnis = Math.max(1, Math.round(gesamt()));
    laufSpeichern(); wachEnde(); frageSchliessen(); sage('Geschafft!'); return zeige('fertig');
  }
  lauf.i++; lauf.schrittStart = Date.now(); laufSpeichern(); zeichneLauf(); sage(ansage(lauf.schritte[lauf.i]));
}

// ---------- Aktionen ----------
// Verlauf neu zeichnen, ohne nach oben zu springen
function neuZeichnen() { const y = window.scrollY; VIEWS.verlauf(kal.pid); window.scrollTo(0, y); }
let entwurf = null;
const merkeName = () => { entwurf.name = $('#pname').value; };
function editorNeu() { const y = window.scrollY; VIEWS.editor(); window.scrollTo(0, y); }

const AKTION = {
  geh: (b) => { if (ansicht[0] === 'start') kal.pid = null; zeige(b.dataset.z, b.dataset.id); },
  monat(b) {
    const [j, m] = kal.monat.split('-').map(Number), d = new Date(j, m - 1 + Number(b.dataset.i), 1);
    kal.monat = `${d.getFullYear()}-${zwei(d.getMonth() + 1)}`; kal.tag = null; neuZeichnen();
  },
  tag(b) {
    const iso = b.dataset.id;
    if (trainingsVon(kal.pid).some(t => t.datum === iso)) { kal.tag = kal.tag === iso ? null : iso; return neuZeichnen(); }
    formular({ programmId: kal.pid, datum: iso, morgens: false, notiz: '' }); // leerer Tag: nachtragen
    ansicht = ['nachtragen', kal.pid]; window.scrollTo(0, 0);
  },
  alleTage() { kal.tag = null; neuZeichnen(); },
  uebungNeu() {
    const name = $('#uname').value.trim(); if (!name) return;
    daten.uebungen.push({ id: id(), name, art: $('#uart').value, favorit: false });
    speichern(); zeige('uebungen');
  },
  favorit(b) { const u = uebung(b.dataset.id); u.favorit = !u.favorit; speichern(); zeige('uebungen'); },
  umbenennen(b) {
    const u = uebung(b.dataset.id), n = prompt('Neuer Name:', u.name)?.trim();
    if (n) { u.name = n; speichern(); zeige('uebungen'); }
  },
  uebungWeg(b) {
    const u = uebung(b.dataset.id);
    const benutzt = daten.programme.filter(p => p.schritte.some(s => s.uebungId === u.id));
    if (benutzt.length) return alert('Noch in Verwendung in: ' + benutzt.map(p => p.name).join(', '));
    if (confirm(`Übung „${u.name}“ löschen?`)) { daten.uebungen = daten.uebungen.filter(x => x !== u); speichern(); zeige('uebungen'); }
  },
  bearbeiten(b) {
    const p = programm(b.dataset.id);
    entwurf = p ? structuredClone(p) : { id: id(), name: '', schritte: [] };
    zeige('editor');
  },
  schrittNeu() {
    const wert = parseInt($('#sw').value, 10); if (!(wert > 0)) return alert('Bitte eine Zahl eingeben.');
    merkeName(); entwurf.schritte.push({ uebungId: $('#su').value, wert }); editorNeu();
  },
  stufen() {
    const gewaehlt = stufenWahl.filter(uebung), von = +$('#von').value, bis = +$('#bis').value, um = Math.abs(+$('#um').value);
    if (!gewaehlt.length) return alert('Bitte mindestens eine Übung anhaken.');
    if (!(von > 0 && bis > 0 && um > 0) || Math.abs(von - bis) / um > 100) return alert('Bitte Von, Bis und Schritt prüfen.');
    merkeName();
    const r = von >= bis ? -1 : 1;
    for (let w = von; r < 0 ? w >= bis : w <= bis; w += r * um)
      gewaehlt.forEach(u => entwurf.schritte.push({ uebungId: u, wert: w }));
    stufenWahl = []; editorNeu();
  },
  hoch(b) { const i = +b.dataset.i, s = entwurf.schritte; if (i) { merkeName(); [s[i - 1], s[i]] = [s[i], s[i - 1]]; editorNeu(); } },
  doppeln(b) { const i = +b.dataset.i; merkeName(); entwurf.schritte.splice(i + 1, 0, { ...entwurf.schritte[i] }); editorNeu(); },
  schrittWeg(b) { merkeName(); entwurf.schritte.splice(+b.dataset.i, 1); editorNeu(); },
  programmSpeichern() {
    merkeName(); entwurf.name = entwurf.name.trim();
    if (!entwurf.name) return alert('Bitte einen Namen eingeben.');
    if (!entwurf.schritte.length) return alert('Bitte mindestens einen Schritt anhängen.');
    const i = daten.programme.findIndex(p => p.id === entwurf.id);
    i < 0 ? daten.programme.push(entwurf) : daten.programme[i] = entwurf;
    speichern(); zeige('start');
  },
  programmWeg() {
    const n = trainingsVon(entwurf.id).length;
    if (!confirm(`Programm löschen? Auch ${n} gespeicherte Zeiten werden gelöscht.`)) return;
    daten.programme = daten.programme.filter(p => p.id !== entwurf.id);
    daten.trainings = daten.trainings.filter(t => t.programmId !== entwurf.id);
    speichern(); zeige('start');
  },
  start(b) {
    if (lauf && !confirm('Es läuft noch ein Workout. Verwerfen und neu starten?')) return zeige('workout');
    starten(b.dataset.id);
  },
  ton() {
    stumm = !stumm; try { localStorage.setItem(KEY_STUMM, JSON.stringify(stumm)); } catch {}
    if (stumm) speechSynthesis?.cancel(); else sage(ansage(lauf.schritte[lauf.i]));
    zeichneLauf();
  },
  weiter() { if (!lauf.pause && vorlauf() <= 0 && Date.now() - lauf.schrittStart > 600) weiter(); }, // Schutz vor Doppeltippen
  zurueck() {
    if (!lauf.i) return;
    lauf.i--; lauf.zwischen.length = lauf.i; lauf.schrittStart = jetzt(); letztePiep = null; laufSpeichern(); zeichneLauf(); sage(ansage(lauf.schritte[lauf.i]));
  },
  pause() {
    if (lauf.pause) { const d = Date.now() - lauf.pause; lauf.start += d; lauf.schrittStart += d; lauf.pause = null; }
    else lauf.pause = Date.now();
    laufSpeichern(); zeichneLauf();
  },
  abbrechen() {
    if (confirm('Workout wirklich abbrechen? Die Zeit wird nicht gespeichert.')) { lauf = null; laufSpeichern(); wachEnde(); zeige('start'); }
  },
  verwerfen() { if (confirm('Diese Zeit wirklich nicht speichern?')) { lauf = null; laufSpeichern(); zeige('start'); } },
  trainingSpeichern() {
    const t = inArbeit, warFertig = ansicht[0] === 'fertig';
    if (!warFertig) { t.sekunden = zeitLesen($('#fz').value); if (!t.sekunden) return alert('Zeit bitte als Minuten:Sekunden eingeben, z. B. 42:10.'); }
    if (!$('#fd').value) return alert('Bitte ein Datum wählen.');
    Object.assign(t, { datum: $('#fd').value, morgens: $('#fm').checked, notiz: $('#fn').value.trim() });
    if (t.id) daten.trainings[daten.trainings.findIndex(x => x.id === t.id)] = t;
    else daten.trainings.push({ summe: summen(programm(t.programmId).schritte), ...t, id: id() });
    speichern(); kal = { pid: t.programmId, monat: t.datum.slice(0, 7), tag: null };
    if (warFertig) { lauf = null; laufSpeichern(); }
    zeige('verlauf', t.programmId);
  },
  trainingWeg(b) {
    const t = daten.trainings.find(x => x.id === b.dataset.id);
    if (confirm(`Training vom ${datumText(t.datum)} (${zeit(t.sekunden)}) löschen?`)) {
      daten.trainings = daten.trainings.filter(x => x !== t); speichern(); zeige('verlauf', t.programmId);
    }
  },
  async teilen() {
    // Chrome erlaubt beim Teilen keine .json-Dateien, deshalb .txt (Inhalt ist gleich)
    const datum = heute(), datei = new File([JSON.stringify({ ...daten, gesichert: datum }, null, 1)],
      `training-sicherung-${datum}.txt`, { type: 'text/plain' });
    if (!navigator.canShare?.({ files: [datei] })) return alert('Teilen geht auf diesem Gerät nicht. Bitte „Sicherung herunterladen“ nutzen.');
    try { await navigator.share({ files: [datei] }); }
    catch (e) { if (e.name !== 'AbortError') alert('Teilen hat nicht geklappt. Bitte „Sicherung herunterladen“ nutzen.'); return; }
    daten.gesichert = datum; speichern(); zeige('sicherung');
  },
  export() {
    daten.gesichert = heute(); speichern(); // Datum der letzten Sicherung merken
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 1)], { type: 'application/json' }));
    a.download = `training-sicherung-${heute()}.json`; a.click();
    zeige('sicherung');
  },
  import() {
    const pid = $('#ip').value, neu = [], fehler = [];
    for (const z of $('#it').value.split('\n').map(x => x.trim()).filter(Boolean)) {
      const [d, dauer = '', ...rest] = z.split(';').map(x => x.trim());
      const m = d.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/), sekunden = zeitLesen(dauer);
      const iso = m && `${m[3]}-${zwei(m[2])}-${zwei(m[1])}`;
      const gueltig = iso && !isNaN(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso);
      if (!gueltig || !sekunden) { fehler.push(z); continue; }
      neu.push({ id: id(), programmId: pid, summe: summen(programm(pid).schritte), datum: iso, sekunden, morgens: false, notiz: rest.join('; ') });
    }
    if (fehler.length) return alert('Nichts übernommen. Diese Zeilen bitte korrigieren:\n' + fehler.join('\n'));
    if (!neu.length) return;
    daten.trainings.push(...neu); speichern(); zeige('verlauf', pid);
  }
};

async function einspielen(e) {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (![d.uebungen, d.programme, d.trainings].every(Array.isArray)) throw 0;
    if (!confirm(`Alle Daten ersetzen? Sicherung enthält ${d.programme.length} Programme und ${d.trainings.length} Trainings.`)) return;
    daten = d; lauf = null; laufSpeichern(); speichern(); zeige('start');
  } catch { alert('Die Datei ist keine gültige Sicherung.'); }
}

app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) { AKTION[b.dataset.a](b); verlaufMerken(); }
});
// Reihenfolge der angehakten Übungen für „Stufen erzeugen“ merken
let stufenWahl = [];
app.addEventListener('change', e => {
  const u = e.target.dataset.stufe; if (!u) return;
  stufenWahl = stufenWahl.filter(x => x !== u);
  if (e.target.checked) stufenWahl.push(u);
  app.querySelectorAll('[data-stufe]').forEach(c => {
    const n = stufenWahl.indexOf(c.dataset.stufe);
    c.parentNode.querySelector('span').textContent = n < 0 ? '' : `(${n + 1}.)`;
  });
});
// Nach jedem Neuzeichnen des Editors beginnt die Auswahl neu
const editorBasis = VIEWS.editor;
VIEWS.editor = () => { stufenWahl = []; editorBasis(); };

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
zeige(lauf ? 'workout' : 'start');
