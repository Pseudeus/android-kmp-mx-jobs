/* ANDROID//KMP MX — client filters & rendering. Data comes from window.JOBS (index.html inline). */
(() => {
"use strict";
const JOBS = window.JOBS || [];
const FX = { MXN: 1, USD: 18.5, EUR: 19.5 };
const PER = { month: 1, year: 1 / 12, hour: 160 };
const MONTHS = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const fmt = (n) => Number(n).toLocaleString("es-MX");
const monthlyMXN = (j) => (j.salary ? Math.round((j.salary.max || j.salary.min) * (FX[j.salary.currency] || 1) * (PER[j.salary.period] || 1)) : null);
const clean = (s) => (s || "").replace(/[*#>\-]+(?=\s)/g, "").replace(/\s+/g, " ").trim();

function salaryLabel(j) {
  if (!j.salary) return '<span class="sal none">SUELDO NO PUBLICADO</span>';
  const { min, max, currency, period, text } = j.salary;
  const per = period === "year" ? "/año" : period === "hour" ? "/hora" : "/mes";
  const sym = currency === "MXN" ? "$" : currency === "EUR" ? "€" : currency === "USD" ? "US$" : currency + " ";
  const range = min === max ? sym + fmt(min) : sym + fmt(min) + "–" + fmt(max);
  const eq = currency === "MXN" ? "" : ' <span class="eq">≈$' + fmt(Math.round((max || min) * FX[currency] * PER[period])) + " MXN/mes</span>";
  return '<span class="sal">' + range + ' <span class="per">' + per + "</span>" + eq + "</span>";
}
function dateLabel(j) {
  if (!j.postedAt) return "sin fecha";
  const d = new Date(j.postedAt + (j.postedAt.length === 10 ? "T12:00:00Z" : ""));
  return String(d.getUTCDate()).padStart(2, "0") + " " + MONTHS[d.getUTCMonth()];
}

const state = { q: "", src: "", sort: "date", sal: false, rem: false, kmp: false, rf: false };

function match(j) {
  if (state.q) {
    const hay = (j.title + " " + j.company + " " + j.location + " " + (j.stack || []).join(" ") + " " + (j.desc || "").slice(0, 1500)).toLowerCase();
    if (!state.q.toLowerCase().split(/\s+/).every((t) => hay.includes(t))) return false;
  }
  if (state.src && !j.source.includes(state.src)) return false;
  if (state.sal && !j.salary) return false;
  if (state.rem && !j.remote) return false;
  if (state.kmp && !((j.stack || []).includes("KMP") || (j.stack || []).includes("Compose Multiplatform"))) return false;
  if (state.rf && !(j.flags || []).length) return false;
  return true;
}
function sortFn(a, b) {
  if (state.sort === "sal") return (monthlyMXN(b) || -1) - (monthlyMXN(a) || -1);
  if (state.sort === "flag") return b.flagScore - a.flagScore || (b.postedAt || "").localeCompare(a.postedAt || "");
  return (b.postedAt || "").localeCompare(a.postedAt || "");
}

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function card(j, isFlagSec) {
  const sevCls = (j.flags || []).some((f) => f[0] === "high") ? "" : (j.flags || []).some((f) => f[0] === "mid") ? " mid" : " low";
  const kmpChips = (j.stack || []).filter((s) => s === "KMP" || s === "Compose Multiplatform");
  const other = (j.stack || []).filter((s) => s !== "KMP" && s !== "Compose Multiplatform").slice(0, 7);
  const chips = kmpChips.map((s) => '<span class="chip kmp">' + esc(s) + "</span>")
    .concat(other.map((s) => '<span class="chip">' + esc(s) + "</span>"))
    .concat(j.stack.length > other.length + kmpChips.length ? ['<span class="chip">+' + (j.stack.length - other.length - kmpChips.length) + "</span>"] : []).join("");
  const flagMini = (j.flags || []).map(([sev, label]) =>
    '<span class="' + sev + '">' + (sev === "high" ? "▲" : sev === "mid" ? "△" : "·") + " " + esc(label) + "</span>").join("");
  const flagFull = (j.flags || []).map(([sev, label, why]) =>
    '<div class="rfrow ' + sev + '"><span class="rflab">' + (sev === "high" ? "▲ ALTA" : sev === "mid" ? "△ MEDIA" : "· BAJA") +
    " · " + esc(label) + '</span><span class="rfwhy">' + esc(why) + "</span></div>").join("");
  const senior = /senior|\bsr\b|lead|principal|staff/i.test(j.title) ? "SENIOR" : /junior|\bjr\b|trainee|entry/i.test(j.title) ? "JUNIOR" : "";
  const langTag = (j.lang === "es" ? "" : " · " + (j.lang || "").toUpperCase());
  return '<article class="card' + (isFlagSec && (j.flags || []).length ? " flagwrap" + sevCls : "") + '">' +
    '<div class="top"><span class="badge' + (j.mx ? "" : " intl") + '">' + esc(j.source.split("+")[0].toUpperCase()) + (j.mx ? "" : " · INTL") +
    '</span><span class="date">' + dateLabel(j) + (j.isUrgent ? " · URGENTE" : "") + langTag + "</span></div>" +
    '<div class="title">' + esc(j.title) + "</div>" +
    '<div class="co">' + esc(j.company) + ' <span class="loc">· ' + esc(j.location) + (j.remote ? " · REMOTE" : "") + (senior ? " · " + senior : "") + "</span></div>" +
    salaryLabel(j) +
    '<div class="chips">' + chips + "</div>" +
    (isFlagSec ? flagFull : (j.flags || []).length ? '<div class="rf">' + flagMini + "</div>" : "") +
    "<details><summary>resumen de la oferta</summary><p>" + esc(clean(j.desc).slice(0, 900)) + "</p></details>" +
    '<footer><a class="link" href="' + esc(j.url) + '" target="_blank" rel="noopener">VER OFERTA →</a>' +
    '<span class="date">' + (j.years ? "pide " + j.years + "+ años" : "") + "</span></footer>" +
    "</article>";
}

function render() {
  const list = JOBS.filter(match).sort(sortFn);
  document.getElementById("grid").innerHTML = list.length
    ? list.map((j) => card(j, false)).join("") : '<div class="empty">sin resultados con estos filtros</div>';
  const rems = JOBS.filter((j) => match(j) && j.remote).sort((a, b) => (b.remoteOpen === true) - (a.remoteOpen === true) || (b.postedAt || "").localeCompare(a.postedAt || ""));
  document.getElementById("remgrid").innerHTML = rems.length
    ? rems.map((j) => card(j, false)).join("") : '<div class="empty">—</div>';
  const flagged = JOBS.filter((j) => match(j) && (j.flags || []).length).sort((a, b) => b.flagScore - a.flagScore);
  document.getElementById("rfgrid").innerHTML = flagged.map((j) => card(j, true)).join("") || '<div class="empty">—</div>';
  document.getElementById("c-ofertas").textContent = list.length + " de " + JOBS.length + " visibles";
  document.getElementById("c-rem").textContent = rems.length + " remotas (aplicables desde MX: " + JOBS.filter((j) => j.remoteOpen).length + " LATAM/INTL + nacionales)";
  document.getElementById("c-flags").textContent = flagged.length + " ofertas con señales (en la vista actual)";
}

const intlRem = JOBS.filter((j) => j.remote && (j.remoteOpen || !j.mx || j.lang !== "es"));
document.getElementById("n-rem").textContent = "(" + intlRem.length + ")";
// header stats
document.getElementById("n-ofertas").textContent = "(" + JOBS.length + ")";
document.getElementById("n-flags").textContent = "(" + JOBS.filter((j) => (j.flags || []).length).length + ")";
document.getElementById("stats").innerHTML = [
  [JOBS.length, "OFERTAS"],
  [JOBS.filter((j) => j.mx).length, "MX / LATAM APLICABLES"],
  [JOBS.filter((j) => j.remote).length, "REMOTAS (EN+ES)"],
  [JOBS.filter((j) => j.salary).length, "CON SUELDO"],
  [JOBS.filter((j) => (j.stack || []).includes("KMP") || (j.stack || []).includes("Compose Multiplatform")).length, "KMP / COMPOSE MP"],
  [JOBS.filter((j) => (j.flags || []).length).length, "CON RED FLAGS"],
].map(([n, l]) => '<div class="stat"><div class="n">' + n + '</div><div class="l">' + l + "</div></div>").join("");
[...new Set(JOBS.map((j) => j.source.split("+")[0]))].forEach((s) =>
  document.getElementById("src").insertAdjacentHTML("beforeend", "<option>" + esc(s) + "</option>"));

["q", "src", "sort"].forEach((id) => document.getElementById(id).addEventListener("input", (e) => {
  state[id === "q" ? "q" : id] = e.target.value; render();
}));
[["f-sal", "sal"], ["f-rem", "rem"], ["f-kmp", "kmp"], ["f-rf", "rf"]].forEach(([id, key]) =>
  document.getElementById(id).addEventListener("click", (e) => {
    state[key] = !state[key]; e.target.classList.toggle("on", state[key]); render();
  }));
render();
})();
