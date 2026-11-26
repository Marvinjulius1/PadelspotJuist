// ------------------------------------------------------------------
// Konzept-Panel (deutsch) mit Platzhaltertexten + interaktiver
// Amortisationsrechnung
// ------------------------------------------------------------------
const fmtEUR = (v) => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const fmt = (v, d = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const P = (t) => `<p class="placeholder">${t}</p>`;

export function buildPanel(cfg, getSiteInfo) {
  const C = cfg.court;
  const body = document.getElementById('panel-body');
  const glasFlaeche = 2 * C.breite * C.rueckwandGlasHoehe + 4 * C.seitenGlas.reduce((s, g) => s + g.laenge * g.hoehe, 0);
  body.innerHTML = `
  <details open>
    <summary>Die Idee</summary>
    <p><b>Padel auf Juist – für Insulaner, Gäste und Vereine.</b></p>
    ${P('[Platzhalter] Kurzbeschreibung der Idee: Warum Padel, warum Juist, warum jetzt. Zielgruppen: Einheimische, Urlaubsgäste, Schulen, Sportverein. Padel ist leicht zu lernen, gesellig (Doppel) und wetterunabhängig spielbar.')}
  </details>

  <details>
    <summary>Standort &amp; Fläche</summary>
    <div id="site-info"></div>
    ${P('[Platzhalter] Beschreibung der Fläche, Eigentumsverhältnisse, Pacht/Nutzungsvertrag mit der Gemeinde, Abstimmung mit dem Bauamt, ggf. Baugenehmigung.')}
  </details>

  <details>
    <summary>Court-Spezifikation</summary>
    <table>
      <tr><td>Typ</td><td>Panorama-Padel-Court (FIP-Standard)</td></tr>
      <tr><td>Spielfeld</td><td>${fmt(C.laenge, 0)} × ${fmt(C.breite, 0)} m</td></tr>
      <tr><td>Platzbedarf inkl. Umgang</td><td>ca. ${C.platzbedarf.laenge} × ${C.platzbedarf.breite} m (${C.platzbedarf.laenge * C.platzbedarf.breite} m²)</td></tr>
      <tr><td>Belag</td><td>Kunstrasen, blau, weiße Linien ${fmt(C.linienbreite * 100, 0)} cm</td></tr>
      <tr><td>Aufschlaglinien</td><td>${fmt(C.aufschlaglinieAbstandNetz, 2)} m vom Netz</td></tr>
      <tr><td>Rückwände</td><td>${fmt(C.rueckwandGlasHoehe, 0)} m Glas + ${fmt(C.rueckwandGitterHoehe, 0)} m Gitter = ${fmt(C.rueckwandGlasHoehe + C.rueckwandGitterHoehe, 0)} m</td></tr>
      <tr><td>Seitenwände</td><td>${C.seitenGlas.map((g) => `${fmt(g.laenge, 0)} m Glas (${fmt(g.hoehe, 0)} m hoch)`).join(' + ')} je Ende, Mitte Gitter ${fmt(C.seitenGitterHoehe, 0)} m</td></tr>
      <tr><td>Glas</td><td>${fmt(C.glasDicke * 1000, 0)} mm Sicherheitsglas, ca. ${fmt(glasFlaeche, 0)} m²</td></tr>
      <tr><td>Stahl</td><td>Schwarz pulverbeschichtet</td></tr>
      <tr><td>Netz</td><td>${fmt(C.breite, 0)} m, ${fmt(C.netzHoeheMitte, 2)} m Mitte / ${fmt(C.netzHoehePfosten, 2)} m Pfosten, schwarz</td></tr>
      <tr><td>Zugänge</td><td>2 je Seite, ${fmt(C.tuerBreite, 1)} × ${fmt(C.tuerHoehe, 1)} m</td></tr>
      <tr><td>Beleuchtung</td><td>8 LED-Strahler an 4 Masten (${fmt(C.lichtmastHoehe, 0)} m)</td></tr>
    </table>
  </details>

  <details>
    <summary>Betrieb</summary>
    <ul>
      <li><b>Buchung:</b> online über Playtomic (App &amp; Web), kontaktloser Zugang.</li>
      <li><b>Preise:</b> ${P('[Platzhalter] z. B. 32–44 € pro Stunde und Court (für 4 Spieler), Rabatte für Insulaner/Verein.')}</li>
      <li><b>Auslastung:</b> ${P('[Platzhalter] Annahmen für Hauptsaison, Nebensaison, Winter.')}</li>
      <li><b>Öffnungszeiten:</b> ${P('[Platzhalter] z. B. 8–22 Uhr, Flutlicht bis max. 22 Uhr.')}</li>
    </ul>
  </details>

  <details open>
    <summary>Finanzierung</summary>
    <p><b>GbR-Gründung.</b> Geldgeber erhalten zuerst ihr Kapital vollständig zurück, danach eine laufende Gewinnbeteiligung von <b><span id="o-share-t">X</span> %</b>. Die Gründer arbeiten bis zur Rückzahlung ohne Entnahme.</p>
    <div class="calc">
      <label>Investition gesamt <output id="o-inv"></output><input type="range" id="i-inv" min="40000" max="200000" step="2500" value="90000"></label>
      <label>Preis pro Court-Stunde <output id="o-price"></output><input type="range" id="i-price" min="20" max="70" step="1" value="40"></label>
      <label>Auslastung <output id="o-util"></output><input type="range" id="i-util" min="5" max="80" step="1" value="30"></label>
      <label>Öffnungsstunden pro Tag <output id="o-hours"></output><input type="range" id="i-hours" min="6" max="16" step="1" value="13"></label>
      <label>Betriebstage pro Jahr <output id="o-days"></output><input type="range" id="i-days" min="120" max="365" step="5" value="270"></label>
      <label>Laufende Kosten pro Jahr <output id="o-cost"></output><input type="range" id="i-cost" min="2000" max="30000" step="500" value="9000"></label>
      <label>Gewinnbeteiligung Geldgeber nach Rückzahlung <output id="o-share"></output><input type="range" id="i-share" min="0" max="80" step="1" value="30"></label>
    </div>
    <div class="kpis">
      <div class="kpi"><small>Umsatz / Jahr</small><b id="k-rev"></b></div>
      <div class="kpi"><small>Überschuss / Jahr</small><b id="k-profit"></b></div>
      <div class="kpi hero"><small>Amortisation</small><b id="k-payback"></b></div>
    </div>
    <div class="chart" id="chart"><svg viewBox="0 0 400 210" role="img" aria-label="Kumulierter Kapitalrückfluss über 10 Jahre"></svg><div class="tip"></div></div>
    <p class="note">Kumulierter Kapitalstand des Projekts (Start = –Investition). Schnittpunkt mit 0 = Kapital vollständig an Geldgeber zurückgezahlt. Vereinfachte Rechnung ohne Steuern, Zinsen und Abschreibung.</p>
    <details><summary>Werte als Tabelle</summary><table id="calc-table"></table></details>
    <p id="share-info"></p>
  </details>

  <details>
    <summary>Mehrwert für die Gemeinde</summary>
    <ul>
      <li><b>Tourismus:</b> ${P('[Platzhalter] Zusätzliches, trendiges Sportangebot für Gäste – auch in der Nebensaison.')}</li>
      <li><b>Jugend:</b> ${P('[Platzhalter] Angebote für Schule, Jugendgruppen, Vereinstraining.')}</li>
      <li><b>Ganzjahresangebot:</b> ${P('[Platzhalter] Wetterfest, ganzjährig bespielbar, Flutlicht für Abende im Winter.')}</li>
      <li><b>Verein:</b> ${P('[Platzhalter] Kooperation mit dem örtlichen Sportverein (Vereinsheim nebenan).')}</li>
    </ul>
  </details>

  <details>
    <summary>Logistik Insel</summary>
    ${P('[Platzhalter] Anlieferung des Courts per Frachtschiff (Reederei Norden-Frisia) ab Norddeich, Weitertransport auf der Insel per Pferdefuhrwerk/Sondergenehmigung. Fundament: ca. X Tage. Montage des Courts: ca. 3–5 Tage durch Herstellerteam. Gesamtdauer: ca. X Wochen.')}
  </details>

  <details>
    <summary>Kontakt / Team</summary>
    ${P('[Platzhalter] Namen, Rollen, Telefon, E-Mail der Gründer. Ansprechpartner für Gemeinde, Bank und Geldgeber.')}
  </details>
  <p class="note">${cfg.satellit.attribution}. Gebäude vereinfacht aus dem Luftbild geschätzt. Alle Angaben ohne Gewähr – Planungsstand Konzept.</p>
  `;

  // ---------- Rechner ----------
  const $ = (id) => document.getElementById(id);
  const inputs = ['inv', 'price', 'util', 'hours', 'days', 'cost', 'share'];
  const calc = () => {
    const v = Object.fromEntries(inputs.map((k) => [k, +$(`i-${k}`).value]));
    $('o-inv').textContent = fmtEUR(v.inv);
    $('o-price').textContent = fmtEUR(v.price);
    $('o-util').textContent = `${v.util} %`;
    $('o-hours').textContent = `${v.hours} h`;
    $('o-days').textContent = `${v.days} Tage`;
    $('o-cost').textContent = fmtEUR(v.cost);
    $('o-share').textContent = `${v.share} %`;
    $('o-share-t').textContent = v.share;
    const rev = v.price * v.hours * v.days * (v.util / 100);
    const profit = rev - v.cost;
    const payback = profit > 0 ? v.inv / profit : Infinity;
    $('k-rev').textContent = fmtEUR(rev);
    $('k-profit').textContent = fmtEUR(profit);
    $('k-payback').textContent = isFinite(payback) ? `${fmt(payback)} J.` : 'nie';
    const years = 10;
    const series = [];
    for (let y = 0; y <= years; y++) series.push({ y, v: -v.inv + profit * y });
    drawChart(series, payback);
    $('calc-table').innerHTML = '<tr><td>Jahr</td><td>Kapitalstand</td></tr>' + series.map((s) => `<tr><td>${s.y}</td><td>${fmtEUR(s.v)}</td></tr>`).join('');
    $('share-info').innerHTML = isFinite(payback)
      ? `Nach der Rückzahlung erhalten die Geldgeber bei gleichbleibendem Ergebnis <b>${fmtEUR(profit * v.share / 100)}</b> pro Jahr (${v.share} % von ${fmtEUR(profit)}).`
      : 'Mit diesen Annahmen wird die Investition nicht zurückgezahlt.';
  };
  inputs.forEach((k) => $(`i-${k}`).addEventListener('input', calc));

  const chartEl = $('chart'), svg = chartEl.querySelector('svg'), tip = chartEl.querySelector('.tip');
  let last = null;
  function drawChart(series, payback) {
    last = series;
    const W = 400, H = 210, l = 52, r = 10, t = 14, b = 28;
    const min = Math.min(0, ...series.map((s) => s.v)), max = Math.max(0, ...series.map((s) => s.v));
    const span = max - min || 1;
    const X = (y) => l + (y / 10) * (W - l - r);
    const Y = (v) => t + ((max - v) / span) * (H - t - b);
    const step = niceStep(span / 4);
    let grid = '';
    for (let g = Math.ceil(min / step) * step; g <= max; g += step) {
      grid += `<line x1="${l}" x2="${W - r}" y1="${Y(g)}" y2="${Y(g)}" stroke="${g === 0 ? '#5b6b80' : '#e6dccb'}" stroke-width="${g === 0 ? 1.2 : 1}"/>`;
      grid += `<text x="${l - 6}" y="${Y(g) + 4}" text-anchor="end" font-size="10" fill="#5b6b80">${(g / 1000).toLocaleString('de-DE')} T€</text>`;
    }
    let xl = '';
    for (let y = 0; y <= 10; y += 2) xl += `<text x="${X(y)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#5b6b80">${y === 0 ? 'Start' : `Jahr ${y}`}</text>`;
    const pts = series.map((s) => `${X(s.y)},${Y(s.v)}`).join(' ');
    const area = `${X(0)},${Y(0)} ${pts} ${X(10)},${Y(0)}`;
    let pb = '';
    if (isFinite(payback) && payback <= 10) {
      pb = `<circle cx="${X(payback)}" cy="${Y(0)}" r="5" fill="#1f5fbf" stroke="#fff" stroke-width="2"/>
            <text x="${X(payback)}" y="${Y(0) - 10}" text-anchor="${payback > 7 ? 'end' : 'middle'}" font-size="11" font-weight="700" fill="#0b2545">Rückzahlung nach ${fmt(payback)} J.</text>`;
    }
    svg.innerHTML = `${grid}${xl}
      <polygon points="${area}" fill="#1f5fbf" opacity="0.12"/>
      <polyline points="${pts}" fill="none" stroke="#1f5fbf" stroke-width="2" stroke-linejoin="round"/>
      ${pb}
      <line id="hov" y1="${t}" y2="${H - b}" stroke="#0b2545" stroke-width="1" opacity="0"/>
      <circle id="hovp" r="4" fill="#1f5fbf" stroke="#fff" stroke-width="2" opacity="0"/>
      <rect x="${l}" y="0" width="${W - l - r}" height="${H}" fill="transparent" id="hit"/>`;
    const hit = svg.querySelector('#hit');
    const hov = svg.querySelector('#hov'), hovp = svg.querySelector('#hovp');
    const move = (e) => {
      const rect = svg.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * W;
      const yr = Math.max(0, Math.min(10, Math.round(((sx - l) / (W - l - r)) * 10)));
      const s = last[yr];
      hov.setAttribute('x1', X(yr)); hov.setAttribute('x2', X(yr)); hov.setAttribute('opacity', 0.4);
      hovp.setAttribute('cx', X(yr)); hovp.setAttribute('cy', Y(s.v)); hovp.setAttribute('opacity', 1);
      tip.style.display = 'block';
      tip.style.left = `${(X(yr) / W) * 100}%`;
      tip.style.top = `${(Y(s.v) / H) * 100}%`;
      tip.textContent = `${yr === 0 ? 'Start' : `Jahr ${yr}`}: ${fmtEUR(s.v)}`;
    };
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerleave', () => { tip.style.display = 'none'; hov.setAttribute('opacity', 0); hovp.setAttribute('opacity', 0); });
  }
  calc();

  const updateSite = () => { $('site-info').innerHTML = getSiteInfo(); };
  updateSite();
  return { updateSite };
}

function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
}
