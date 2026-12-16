#!/usr/bin/env node
/* Build self-contained site/index.html from data/jobs.json + site_src/app.js */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const jobs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "jobs.json"), "utf8"));
const appJs = fs.readFileSync(path.join(ROOT, "site_src", "app.js"), "utf8");
const payload = JSON.stringify(jobs).replace(/<\//g, "<\\/");
const generated = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";

const COVERAGE = [
  ["LinkedIn", "curious_coder/linkedin-jobs-scraper", "18", "Búsqueda MX, últimos 7 días, 2 runs + refuerzo KMP. El KMP puro apenas existe en MX esta semana (la IA de LinkedIn devuelve ruido no-móvil que filtramos)."],
  ["Computrabajo", "santamaria-automations/computrabajo-scraper", "10", "3 queries en mx.computrabajo.com, publicados ≤7 días, con detalle, salario y descripción completa."],
  ["Indeed", "valig/indeed-jobs-scraper", "5", "mx.indeed.com, fecha ≤7 días. Descripción + baseSalary por oferta."],
  ["Career sites (agregador ATS)", "fantastic-jobs/career-site-job-listing-api", "4", "Sustituto de la cobertura tipo Simplify: 275k boards ATS (Greenhouse, Ashby, Workday…) filtrados a México ≤7 días + barrido remoto LATAM ≤7 días. 1 coincide con LinkedIn."],
  ["LinkedIn Remote (LATAM)", "curious_coder/linkedin-jobs-scraper (URL f_W=2 remote, LATAM+EU)", "28", "Barrido en inglés/portugués de vacantes remotas Android publicadas esta semana en LATAM (Brasil, Argentina, Colombia, Perú, Ecuador, Costa Rica) + 2 MX. Aplicables desde México para trabajo remoto regional."],
  ["Jobicy", "API pública remotas (geo AMERICAS + tags android/kotlin)", "2", "100 vacantes remotas revisadas: solo 2 con rol móvil real (Argentina / USA); el resto era web/AI/no-dev."],
  ["RemoteOK · Remotive · WeWorkRemotely", "APIs públicas / RSS", "0", "100 + 11 + 418 publicaciones remotas revisadas esta semana: cero ofertas Android/KMP reales (el feed móvil de estas bolsas estuvo prácticamente vacío; dominó IA/web)."],
  ["Remote Rocketship", "usefulapi/remote-rocketship-scraper + apify/web-fetch", "0", "El actor devolvió 0 y el listado público confirma: sin nuevas ofertas Android abiertas a MX esta semana. Sí hubo ofertas internacionales con red flags (→ sección)."],
  ["Wellfound", "memo23/wellfound-jobs-scraper", "0", "0 vacantes Android/KMP para México esta semana; los resultados eran US/India presenciales y se descartaron."],
  ["Arc.dev", "parseforge/arc-dev-jobs-scraper", "0", "10 ofertas abiertas a MX capturadas, todas web/AI/backend: cero Android en la semana."],
  ["FlexJobs", "parseforge/flexjobs-scraper", "0", "27 ofertas Android remotas, todas elegibles solo para US/CA/EU/IN: 0 México."],
  ["Handshake", "maximedupre/handshake-jobs-scraper", "0", "Sin ofertas públicas para México (plataforma de campus de EE.UU.; requiere sesión). El run agotó el timeout."],
  ["Simplify Jobs", "apify/website-content-crawler", "0", "SPA sin contenido server-side: el crawler solo renderizó 1 tarjeta (San Francisco, no MX). Sin actor dedicado en el Store."],
  ["InfoJobs", "—", "0", "InfoJobs no opera en México (solo España y Brasil). No aplicable a esta búsqueda."],
  ["SideShift", "—", "0", "El sitio ya no es job board de desarrolladores: hoy es una plataforma de marketing de creadores. No hay ofertas que listar."],
];
const covRows = COVERAGE.map(([p, a, n, note]) =>
  "<tr><td>" + p + '</td><td class="dim">' + a + '</td><td class="' + (n === "0" ? "dim" : "ok") + '">' + n + '</td><td class="note">' + note + "</td></tr>").join("\n    ");

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>ANDROID//KMP · OFERTAS MX · 8–15 DIC 2026</title>
<meta name="description" content="Ofertas de programador Android / Kotlin Multiplatform publicadas esta semana en Mexico, raspadas con Apify, con filtros y analisis de red flags.">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<style>
  @import url("https://cdn.jsdelivr.net/npm/geist@1.10.0/dist/css/mono.css");
  @import url("https://cdn.jsdelivr.net/npm/geist@1.10.0/dist/css/pixel.css");
  :root {
    --bg: #000; --panel: #0a0a0a; --line: #1f1f1f; --line2: #2a2a2a;
    --fg: #ededed; --dim: #6e6e6e; --dim2: #454545;
    --red: #ff453a; --amber: #ff9f0a; --soft: #9d9d9d; --green: #30d158;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { scroll-behavior: smooth; }
  body { background: var(--bg); color: var(--fg); font-family: "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace; font-size: 13px; line-height: 1.55; }
  ::selection { background: var(--fg); color: #000; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px 80px; }
  header { padding: 56px 0 28px; border-bottom: 1px solid var(--line); }
  .logo { font-family: "Geist Pixel", "Geist Mono", monospace; font-size: 30px; line-height: 1.45; }
  .logo .slash { color: var(--red); }
  .sub { color: var(--dim); margin-top: 10px; max-width: 680px; }
  .meta { display: flex; gap: 18px; flex-wrap: wrap; color: var(--dim2); margin-top: 16px; font-size: 11px; }
  .meta b { color: var(--dim); font-weight: 400; }
  nav { display: flex; gap: 4px; padding: 14px 0; border-bottom: 1px solid var(--line); position: sticky; top: 0; background: rgba(0,0,0,.92); backdrop-filter: blur(6px); z-index: 5; }
  nav a { text-decoration: none; padding: 6px 12px; border: 1px solid var(--line2); color: var(--soft); font-size: 11px; }
  nav a:hover { color: var(--fg); border-color: var(--fg); }
  .stats { display: flex; flex-wrap: wrap; gap: 1px; background: var(--line); border: 1px solid var(--line); margin: 24px 0; }
  .stat { flex: 1; min-width: 120px; background: var(--panel); padding: 14px 16px; }
  .stat .n { font-family: "Geist Pixel", "Geist Mono", monospace; font-size: 20px; }
  .stat .l { color: var(--dim); font-size: 10px; text-transform: uppercase; letter-spacing: .08em; margin-top: 4px; }
  .filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 4px 0 20px; }
  input[type="search"], select { font: inherit; background: var(--panel); border: 1px solid var(--line2); color: var(--fg); padding: 7px 10px; outline: none; }
  input[type="search"] { flex: 1; min-width: 220px; }
  input[type="search"]:focus, select:focus { border-color: var(--fg); }
  .tog { border: 1px solid var(--line2); padding: 7px 10px; cursor: pointer; color: var(--soft); user-select: none; font-size: 11px; }
  .tog.on { color: #000; background: var(--fg); border-color: var(--fg); }
  .sec { margin: 44px 0 12px; display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .sec h2 { font-family: "Geist Pixel", "Geist Mono", monospace; font-size: 16px; font-weight: 500; }
  .sec .c { color: var(--dim); font-size: 11px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1px; background: var(--line); border: 1px solid var(--line); }
  .card { background: var(--bg); padding: 16px; display: flex; flex-direction: column; gap: 8px; }
  .card:hover { background: var(--panel); }
  .top { display: flex; justify-content: space-between; gap: 8px; align-items: center; }
  .badge { font-family: "Geist Pixel", "Geist Mono", monospace; font-size: 9px; border: 1px solid var(--line2); padding: 4px 8px 3px; color: var(--soft); white-space: nowrap; }
  .badge.intl { border-color: var(--amber); color: var(--amber); }
  .date { color: var(--dim2); font-size: 11px; white-space: nowrap; }
  .title { font-size: 14px; font-weight: 600; }
  .co { color: var(--soft); }
  .loc { color: var(--dim); font-size: 11px; }
  .sal { font-size: 13px; }
  .sal .eq { color: var(--dim2); font-size: 11px; }
  .sal.none { color: var(--dim2); }
  .sal .per { color: var(--dim); font-size: 11px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chip { border: 1px solid var(--line2); color: var(--soft); padding: 1px 7px; font-size: 10px; white-space: nowrap; }
  .chip.kmp { border-color: var(--green); color: var(--green); }
  .rf { display: flex; flex-direction: column; gap: 3px; }
  .rf span { font-size: 10px; color: var(--red); }
  .rf span.mid { color: var(--amber); }
  .rf span.low { color: var(--dim); }
  .rfrow { display: flex; flex-direction: column; padding-left: 8px; border-left: 1px solid var(--line2); margin-top: 2px; }
  .rfrow.high { border-left-color: var(--red); }
  .rfrow.mid { border-left-color: var(--amber); }
  .rflab { font-size: 10px; }
  .rfrow.high .rflab { color: var(--red); }
  .rfrow.mid .rflab { color: var(--amber); }
  .rfrow.low .rflab { color: var(--soft); }
  .rfwhy { color: var(--dim); font-size: 11px; }
  .card footer { margin-top: auto; display: flex; justify-content: space-between; align-items: center; padding-top: 8px; }
  .link { text-decoration: none; color: var(--fg); font-size: 11px; border-bottom: 1px solid var(--fg); }
  .link:hover { color: var(--red); border-color: var(--red); }
  details { font-size: 11px; color: var(--dim); }
  details summary { cursor: pointer; color: var(--dim2); }
  details p { padding-top: 6px; max-height: 180px; overflow: auto; }
  .flagwrap { border-left: 2px solid var(--red); }
  .flagwrap.mid { border-left-color: var(--amber); }
  .flagwrap.low { border-left-color: var(--line2); }
  table { width: 100%; border-collapse: collapse; border: 1px solid var(--line); font-size: 12px; }
  th { text-align: left; font-weight: 400; color: var(--dim); border-bottom: 1px solid var(--line2); padding: 8px; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; }
  td { border-bottom: 1px solid var(--line); padding: 8px; vertical-align: top; }
  .dim { color: var(--dim); } .ok { color: var(--green); } .note { color: var(--soft); }
  footer.doc { margin-top: 48px; border-top: 1px solid var(--line); padding-top: 16px; color: var(--dim2); font-size: 11px; max-width: 900px; }
  .empty { padding: 30px; color: var(--dim2); background: var(--bg); }
</style>
</head>
<body>
<div class="wrap">
<header>
  <div class="logo">ANDROID <span class="slash">//</span> KMP<br>MEXICO · OFERTAS</div>
  <p class="sub">Ofertas de programador Android / Kotlin Multiplatform publicadas del 8 al 15 de diciembre de 2026, raspadas con Apify desde LinkedIn (MX + remoto LATAM), Computrabajo, Indeed, Wellfound, Arc, Remote Rocketship, FlexJobs, Handshake, career sites y bolsas remotas (RemoteOK, Remotive, Jobicy, WWR). Incluye publicaciones en español, inglés y portugués: puesto, sueldo, stack y enlace — secciones de REMOTAS LATAM/GLOBAL y ofertas con red flags.</p>
  <div class="meta">
    <span>VENTANA: <b>ULTIMOS 7 DIAS</b></span>
    <span>GENERADO: <b>${generated}</b></span>
    <span>MOTOR: <b>APIFY</b></span>
    <span>UMBRAL SENIOR MX: <b>$35,000 MXN/MES</b></span>
  </div>
</header>

<nav>
  <a href="#ofertas">OFERTAS <span id="n-ofertas"></span></a>
  <a href="#remotas">REMOTAS <span id="n-rem"></span></a>
  <a href="#redflags">RED FLAGS <span id="n-flags"></span></a>
  <a href="#cobertura">COBERTURA</a>
</nav>

<div class="stats" id="stats"></div>

<div class="filters">
  <input type="search" id="q" placeholder="buscar: kotlin, compose, inbursa, monterrey...">
  <select id="src"><option value="">TODOS LOS PORTALES</option></select>
  <select id="sort">
    <option value="date">ORDEN: MAS RECIENTE</option>
    <option value="sal">ORDEN: SUELDO MXN/MES</option>
    <option value="flag">ORDEN: RED FLAGS</option>
  </select>
  <span class="tog" id="f-sal">CON SUELDO</span>
  <span class="tog" id="f-rem">REMOTE</span>
  <span class="tog" id="f-kmp">KMP / COMPOSE MP</span>
  <span class="tog" id="f-rf">SOLO RED FLAGS</span>
</div>

<div class="sec" id="ofertas"><h2>OFERTAS</h2><span class="c" id="c-ofertas"></span></div>
<div class="grid" id="grid"></div>

<div class="sec" id="remotas"><h2>REMOTAS · LATAM / GLOBAL (EN + ES + PT)</h2><span class="c" id="c-rem"></span></div>
<div class="grid" id="remgrid"></div>

<div class="sec" id="redflags"><h2>OFERTAS CON RED FLAGS</h2><span class="c">reglas: senior pagado &lt; $35k MXN/mes · sueldos inverosimiles · 3 plataformas por 1 sueldo · stacks inflados · listas kilometicas de responsabilidades · frases de alerta · sin banda salarial</span></div>
<div class="grid" id="rfgrid"></div>

<div class="sec" id="cobertura"><h2>COBERTURA POR PORTAL</h2><span class="c">que se ejecuto en Apify y por que algunos portales dan 0</span></div>
<table>
  <thead><tr><th>Portal</th><th>Actor Apify</th><th># MX semana</th><th>Notas</th></tr></thead>
  <tbody>
    ${covRows}
  </tbody>
</table>

<footer class="doc">
  RED FLAGS = heuristicas sobre el texto publico de la oferta; el umbral senior ($35k MXN/mes / ~$3.5k/mes remoto EU) es orientativo de mercado, no una acusacion — usalas para negociar y verificar cada enlace. FX aprox 18.5 MXN/USD · 19.5 MXN/EUR. Los dos red flags internacionales (Remote Rocketship) no son elegibles para MX y se marcan como INTL. Codigo y datos crudos: Pseudeus/android-kmp-mx-jobs.
</footer>
</div>

<script>window.JOBS = ${payload};</script>
<script>${appJs}</script>
</body>
</html>
`;

fs.writeFileSync(path.join(ROOT, "index.html"), html);
console.log("index.html:", fs.statSync(path.join(ROOT, "index.html")).size, "bytes");
