#!/usr/bin/env node
/* Normalize Apify job-portal runs into one unified dataset + red-flag analysis. */
const fs = require("fs");
const path = require("path");
const RAW = path.join(__dirname, "..", "data", "raw");
const OUT = path.join(__dirname, "..", "data", "jobs.json");
const USD_MXN = 18.5; // approx FX for comparability only
const EUR_MXN = 19.5;
const WEEK_START = new Date("2026-12-08T00:00:00Z");
const run = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f), "utf8"));

const STACKS = [
  [/\bkotlin\b/i, "Kotlin"], [/\bjava\b/i, "Java"],
  [/\bkotlin[ -]?multiplatform\b|\bkmp\b/i, "KMP"],
  [/\bcompose multiplatform\b|\bcm multiplatform\b/i, "Compose Multiplatform"],
  [/\bjetpack compose\b|compose for/i, "Jetpack Compose"], [/\bxml\b.*layout|layouts? xml/i, "XML UI"],
  [/\bandroid sdk\b/i, "Android SDK"], [/\bjetpack\b/i, "Jetpack"],
  [/\bcoroutines?\b|corrutinas/i, "Coroutines"], [/\b(kotlin )?flow\b/i, "Flow"],
  [/\brxjava|\brxandroid|\brxjs/i, "RxJava"], [/\bretrofit\b/i, "Retrofit"],
  [/\bokhttp\b/i, "OkHttp"], [/\broom\b(?!.*bed)/i, "Room"], [/\bsqldelight\b/i, "SQLDelight"],
  [/\bhilt\b/i, "Hilt"], [/\bdagger\b/i, "Dagger"], [/\bkoin\b/i, "Koin"],
  [/\bmvvm\b/i, "MVVM"], [/\bmvi\b(?!\w)/i, "MVI"], [/\bclean architecture\b|arquitectura limpia/i, "Clean Architecture"],
  [/\bfirebase\b/i, "Firebase"], [/\bgradle\b/i, "Gradle"],
  [/\bplay store|google play/i, "Play Store"], [/\bmaterial design|m3\b/i, "Material"],
  [/\bgit\b|github|gitlab/i, "Git"], [/\bci\/?cd|pipelines?/i, "CI/CD"],
  [/\bunit test|junit|mockk|pruebas unitarias/i, "Testing"], [/\bespresso|uiautomat/i, "Espresso"],
  [/\brest(api|s)?\b|apis? rest|endpoints/i, "REST"], [/\bgraphql\b/i, "GraphQL"], [/\bgrpc\b/i, "gRPC"],
  [/\bflutter\b/i, "Flutter"], [/\breact native\b/i, "React Native"], [/\bswift(ui)?\b/i, "iOS/Swift"],
  [/\bnode(\.js)?\b/i, "Node"], [/\bpython\b/i, "Python"], [/\bsql\b|bases de datos/i, "SQL"],
  [/\bmaps?( google|box)?\b|geolocalizaci/i, "Maps"], [/\bpager\b/i, "Paging"],
  [/\bdeeplink|deep link/i, "Deep Links"], [/\bpayments?\b|pagos|stripe|paypal|mercado ?pago/i, "Payments"],
  [/\bsecurity\b|seguridad|keystore/i, "Security"], [/\baccessibility\b|accesibilidad/i, "A11y"],
  [/\bspring\b/i, "Spring"], [/\bcompose\b(?! multiplatform)/i, "Compose"],
];
const extractStack = (txt) => {
  const out = [];
  for (const [re, name] of STACKS) if (re.test(txt) && !out.includes(name)) out.push(name);
  return out;
};
const expYears = (txt) => {
  const pats = [/(\d{1,2})\s*\+?\s*(?:years|años|anios|yrs?)\s+(?:of\s+)?(?:experience|exp)/gi,
                /(?:experience|experiencia)[^0-9]{0,40}(\d{1,2})\s*\+?\s*(?:years|años)/gi,
                /(\d{1,2})\s*(?:years|años|\+)\s*(?:de\s+)?[\s\S]{0,30}?(?:android|mobile|móvil|movil|desarrollo|posts? en)/gi];
  let m = 0;
  for (const re of pats) {
    for (const x of txt.matchAll(re)) {
      const n = parseInt(x[1], 10) || 0;
      const before = (x.input || "").slice(Math.max(0, x.index - 45), x.index);
      if (n >= 1 && n <= 15 && !/empresa|compañia|companía|trayectoria|mercado|líder|lider|fundada|más de \d+ años de.experiencia$/i.test(before)) m = Math.max(m, n);
    }
  }
  return m;
};
const isSenior = (title, seniority) =>
  /senior|sr\.?\b|lead|principal|staff|architect/i.test(title) || /senior|lead|director/i.test(seniority || "");
const isJunior = (title) => /\bjunior\b|\btrainee\b|assistente|becario|intern|entry[- ]level|medio tiempo|semi[- ]?junior/i.test(title);

/* ---------- source mappers: -> {source, title, company, location, remote, desc, postedAt, salary{min,max,currency,period,text}, url, seniority, extra} ---------- */
const fromComputrabajo = (rows) => rows.map((j) => {
  const desc = typeof j.description_full === "string" ? j.description_full
    : (j.description_full?.text || j.description_html || "").toString();
  let sal = null;
  if (j.salary_min || j.salary_max) sal = { min: j.salary_min || j.salary_max, max: j.salary_max || j.salary_min, currency: j.salary_currency || "MXN", period: j.salary_period || "month", text: j.salary_text || "" };
  return { source: "Computrabajo", title: j.title, company: j.company, location: [j.city, j.region].filter(Boolean).join(", ") || j.location,
    remote: /remoto|home office|distancia/i.test(JSON.stringify(j.work_arrangement) + desc), desc, postedAt: j.listing_date,
    salary: sal, url: j.apply_url || j.source_url, seniority: j.min_experience_years?.value || null,
    tags: (j.tags || []).concat(j.keywords || []), isUrgent: j.is_urgent };
});
const fromLinkedIn = (rows) => rows.map((j) => {
  let sal = null;
  if (j.salary && /\d/.test(j.salary)) {
    const nums = [...j.salary.matchAll(/([\d,\.]{5,})/g)].map((m) => parseFloat(m[1].replace(/[^\d.]/g, ""))).filter((n) => n > 1000);
    if (nums.length) sal = { min: Math.min(...nums), max: Math.max(...nums), currency: "MXN", period: /\/yr|year|año/i.test(j.salary) ? "year" : "month", text: j.salary };
  }
  return { source: "LinkedIn", title: j.title, company: j.companyName, location: j.location,
    remote: /remoto|remote|teletrabajo|work from home/i.test(j.location + (j.seniorityLevel || "") + " " + (j.descriptionText || "").slice(0, 4000)) && /remote|remoto/i.test((j.descriptionText || "") + j.location),
    desc: j.descriptionText || "", postedAt: j.postedAt ? new Date(j.postedAt).toISOString().slice(0, 10) : null,
    salary: sal, url: j.link, seniority: j.seniorityLevel, employmentType: j.employmentType };
});
const fromIndeed = (rows) => rows.map((j) => {
  const b = j.baseSalary || {};
  let sal = null;
  if (b.min || b.max) sal = { min: b.min || b.max, max: b.max || b.min, currency: b.currencyCode || "MXN", period: (b.unitOfWeek || b.unitOfWork)?.toLowerCase().includes("year") ? "year" : "month", text: "" };
  return { source: "Indeed", title: j.title, company: j.employer?.name, location: [j.location?.city, j.location?.admin1Code].filter(Boolean).join(", ") + ", México",
    remote: /remoto|home office|distancia/i.test(j.description?.text || ""), desc: j.description?.text || "",
    postedAt: j.datePublished?.slice(0, 10), salary: sal, url: j.url,
    tags: Object.values(j.attributes || {}), isUrgent: j.isUrgentHire };
});
const fromArc = (rows) => rows.map((j) => {
  let sal = null;
  if (j.minAnnualSalary || j.maxAnnualSalary) sal = { min: j.minAnnualSalary, max: j.maxAnnualSalary, currency: "USD", period: "year", text: "" };
  else if (j.minHourlyRate || j.maxHourlyRate) sal = { min: j.minHourlyRate, max: j.maxHourlyRate, currency: "USD", period: "hour", text: "" };
  return { source: "Arc.dev", title: j.title, company: j.companyName || (j.description || "").match(/About ([^.\n]+)/)?.[1] || "Arc vetted", location: (j.requiredCountries || []).join(", ") || j.companyHeadquarters || "Remote",
    remote: true, desc: j.descriptionText || j.description || "", postedAt: j.postedAt?.slice(0, 10), salary: sal,
    url: j.url, techStack: j.techStack, experienceLevels: j.experienceLevels, jobType: j.jobType };
});
const fromCareer = (rows) => rows.map((j) => {
  let sal = null;
  if (j.ai_salary_min_value || j.ai_salary_max_value) sal = { min: j.ai_salary_min_value, max: j.ai_salary_max_value, currency: j.ai_salary_currency || "MXN", period: (j.ai_salary_unit_text || "").match(/year|month|hora|h/i)?.[0]?.toLowerCase().startsWith("y") ? "year" : "month", text: "" };
  return { source: "Career sites", title: j.title, company: j.organization, location: (j.locations_alt || j.countries_derived || []).join(", "),
    remote: /remote|remoto/i.test(JSON.stringify(j.ai_work_arrangement || "") + j.location_type + " " + (j.description_text || "")),
    desc: j.description_text || "", postedAt: j.date_posted?.slice(0, 10), salary: sal, url: j.url,
    skills: j.ai_key_skills, seniority: j.ai_experience_level };
});
const fromWellfound = (rows) => rows.map((j) => {
  let sal = null;
  if (j.compensationMin || j.compensationMax) sal = { min: j.compensationMin, max: j.compensationMax, currency: j.compensationCurrency || "USD", period: "year", text: j.compensation || "" };
  return { source: "Wellfound", title: j.jobTitle, company: j.companyName, location: (j.locations || []).join(", ") + (j.remote ? " (remote)" : ""),
    remote: j.remote, desc: (j.jobDescription || j.description || "").toString(), postedAt: j.postedAt?.slice(0, 10),
    salary: sal, url: j.jobUrl, yearsExperienceMin: j.yearsExperienceMin };
});
/* Remote Rocketship: manual week cards captured via apify/web-fetch (actor returned 0) */
const fromRR = () => [
  { source: "Remote Rocketship", title: "Senior Android Engineer, Kotlin Multiplatform/KMP", company: "HumanIT Digital Consulting",
    location: "Portugal – Remote", remote: true,
    desc: "Senior Android Engineer, Kotlin Multiplatform/KMP. Posted: hace horas. Salary: €2.5k - €3.2k / month. Full Time. Senior. Android, Kotlin, KMP. Ghost score 11%. Fuente: careers page de HumanIT (no job board).",
    postedAt: "2026-12-15", salary: { min: 2500, max: 3200, currency: "EUR", period: "month", text: "€2.5k - €3.2k / mes" },
    url: "https://www.remoterocketship.com/publicjobs/company/humanit-digital-consulting-pt/jobs/senior-android-engineer-kotlin-multiplatform-kmp-portugal-remote/", mxEligible: false },
  { source: "Remote Rocketship", title: "Senior Android Engineer", company: "++hellohello (Uruguay agency)",
    location: "Argentina, Uruguay – Remote", remote: true,
    desc: "Senior Android Engineer. Posted: hace 5 días. Contract/Temporary. Mid-level y Senior a la vez. Sin salario publicado. Ghost score 25% según Remote Rocketship. Agencia de Uruguay buscando Android senior para contrato temporero en Argentina/Uruguay.",
    postedAt: "2026-12-10", salary: null,
    url: "https://www.remoterocketship.com/publicjobs/company/hellohello-is/jobs/senior-android-engineer-argentina-remote/", mxEligible: false },
];

/* ---------- filters ---------- */
const NON_DEV = /^\s*(soporte|t[eé]cnico|t.i|ux\b|ui\b|analista programador|business developer|franchise|ramp|supervisor|coordinador|marketing|sales|recruit|r[ée]plica|accounting|finance|fleet|customer)/i;
const relevant = (j) => {
  if (NON_DEV.test(j.title || "")) return false;
  const t = (j.title || "") + " " + (j.desc || "").slice(0, 6000) + " " + JSON.stringify(j.tags || j.techStack || j.skills || "");
  const strongTitle = /android|kotlin|\bkmp\b|multiplatform|m[oó]vil|mobile|app/i.test(j.title || "");
  const androidBody = /\bandroid\b|kotlin|jetpack|compose/i.test(j.desc || "") || /\bandroid\b|kotlin/i.test(JSON.stringify(j.tags || j.techStack || j.skills || ""));
  const pureIOS = /ios|swift/i.test(j.title || "") && !/android|kotlin/i.test(j.title || "");
  return strongTitle && androidBody && !pureIOS || (/\bandroid\b|\bkmp\b|kotlin/i.test(t) && androidBody);
};
const inMexico = (j) => {
  if (j.mxEligible === false) return false;
  if (["Computrabajo", "Indeed"].includes(j.source)) return true; // queried on MX domains
  if (j.source === "LinkedIn") return /m[eé]xico|mx\b/i.test(j.location || "");
  const blob = (j.location || "") + " " + (j.desc || "");
  return /m[eé]xico|\bmx\b|guadalajara|monterrey|Quer[eé]taro|LATAM|LatAm|Latin America|Am[eé]rica latina|worldwide|anywhere/i.test(blob);
};
const inWeek = (j) => !j.postedAt || new Date(j.postedAt) >= WEEK_START;

/* ---------- red-flag engine ---------- */
const WEIRD = [
  [/trabajo bajo presi[oó]n|under pressure|high[- ]pressure/i, "«trabajar bajo presión» como requisito"],
  [/\bfamilia\b|family[- ]like|somos una gran familia/i, "«somos una familia» (dilución de límites laborales)"],
  [/horas extra|extra hours|jornada extendida|tiempo completo y m[aá]s/i, "pide horas extra / jornada extendida"],
  [/disponibilidad (de tiempo|total|24)|24\/7|weekends?|fines de semana/i, "disponibilidad fuera de horario"],
  [/sueldo base|pagos? por comisi[oó]n|comisiones? sin tope|pago por rendimiento/i, "sueldo base + comisiones (riesgo de inestabilidad)"],
  [/\bstart immediately|inicio inmediato|incorporaci[oó]n inmediata|urgent hire|urgente/i, "inicio inmediato/urgente (rotación o reemplazo de apuro)"],
  [/wear many hats|muchos roles|multi[- ]?rol|todas las tareas|role player/i, "«muchos roles» en una sola posición"],
  [/rock ?star|\bninja\b|\bguru\b|\bunicornio\b|10x/i, "etiquetas rockstar/ninja/10x"],
  [/hustle|work hard,? play hard|cultura de esfuerzo/i, "cultura hustle / work hard play hard"],
  [/prueba no pagada|unpaid (trial|test)|take[- ]home (test|task)[^.]{0,60}(no|un)?\s*(paid|pagad)?/i, "prueba técnica sospechosa de no pagada"],
  [/paga en equity|pay in equity|equity instead of salary|sueldo en acciones/i, "ofrece equity en lugar de salario"],
  [/\bmanages? (a team of|up to) .*salary|lidera.*equipo/i, "liderazgo pedido como IC"],
  [/no es un (trabajo|9)[- ]?(a 5|5)|not a 9[- ]to[- ]5/i, "«no es un trabajo 9 a 5»"],
  [/flexible schedule.*unlimited|unlimited vacation|vacaciones? ilimitadas/i, "beneficios difusos en lugar de sueldo"],
  [/debe (contar con|tener) veh[ií]culo|auto propio|moto propia/i, "pide vehículo propio"],
  [/atenci[oó]n al cliente|mesa de ayuda|soporte t[eé]cnico|guardias/i, "soporte/guardias fuera del rol de desarrollo"],
  [/ventas?|cotizar|prospecting/i, "responsabilidades comerciales en rol técnico"],
];
function redFlags(j) {
  const flags = [];
  const d = j.desc || "";
  const years = Math.max(expYears(d), expYears(j.title || ""), j.yearsExperienceMin || 0);
  const stack = j._stack || [];
  const senior = isSenior(j.title, j.seniority);
  const junior = isJunior(j.title);
  // monthly MXN equivalent + native-currency monthly equivalent
  let mm = null, nativeMonthly = null;
  if (j.salary) {
    let { min, max, currency, period } = j.salary;
    const fx = currency === "USD" ? USD_MXN : currency === "EUR" ? EUR_MXN : 1;
    const perMonth = period === "year" ? 1 / 12 : period === "hour" ? 160 : 1;
    const v = (x) => Math.round(x * fx * perMonth);
    mm = { min: v(min), max: v(max || min) };
    nativeMonthly = { min: Math.round(min * perMonth), max: Math.round((max || min) * perMonth), currency };
  }
  const SENIOR_MIN = { MXN: 35000, USD: 3500, EUR: 3500 };
  const JUNIOR_MAX = { MXN: 16000, USD: 1200, EUR: 1200 };
  const cur = (j.salary?.currency || "MXN").toUpperCase();
  const cheap = nativeMonthly && nativeMonthly.max < ((senior || years >= 5) ? SENIOR_MIN[cur] || 35000 : junior || years <= 2 ? JUNIOR_MAX[cur] || 16000 : 25000);
  if (nativeMonthly && nativeMonthly.max < 6000 && cur === "MXN")
    flags.push(["high", "Sueldo inverosímil para el rol", `Publica $${nativeMonthly.min.toLocaleString("es-MX")}–$${nativeMonthly.max.toLocaleString("es-MX")} MXN/mes — cifra muy por debajo de cualquier sueldo profesional en México para desarrollo; probablemente un rango en USD mal etiquetado o una oferta engañosa.`]);
  if ((senior || years >= 5) && cheap) flags.push(["high", "Experiencia senior pagada como junior", `Pide ${senior ? "nivel senior (\"" + j.title.slice(0, 40) + "\")" : years + "+ años"} y ofrece ${(cur === "MXN" ? "$" : cur === "EUR" ? "€" : "US$") + nativeMonthly.max.toLocaleString("es-MX")}/mes${cur === "MXN" ? "" : " (≈$" + mm.max.toLocaleString("es-MX") + " MXN)"}. Referencia senior MX móvil: $35k+ MXN/mes; senior EU remoto: €3.5k+/mes.`]);
  if (years >= 5 && !j.salary) flags.push(["mid", "5+ años sin publicar sueldo", `Exige ${years}+ años de experiencia y no revela banda salarial.`]);
  if (senior && !j.salary) flags.push(["low", "Puesto senior sin banda salarial", "Título senior pero la oferta no publica compensación — negocia antes de invertir tiempo en el proceso."]);
  if (stack.length >= 12) flags.push(["mid", "Stack inflado", `Lista ${stack.length} tecnologías/áreas para un solo puesto: ${stack.slice(0, 14).join(", ")}…`]);
  const reqLines = (d.match(/^\s*[-*•\d.]+\s+\S/gm) || []).length;
  if (reqLines >= 30 && (!j.salary || cheap)) flags.push(["mid", "Lista de responsabilidades enorme", `${reqLines} bullets de requisitos/responsabilidades sin compensación acorde.`]);
  if (mm && mm.max >= 3 * mm.min && mm.min > 0) flags.push(["low", "Banda salarial sospechosamente amplia", `Rango publicado ${(j.salary.text || mm.min + "-" + mm.max)}: de 3x+ entre piso y techo.`]);
  const multi = /ios/i.test(d) && /android/i.test(d) && /(back[- ]?end|backend|node|spring|python|api\b|servidor)/i.test(d);
  if (multi && (!j.salary || cheap)) flags.push(["mid", "3 plataformas, 1 sueldo", "Pide Android + iOS + backend en la misma posición sin pagar acorde."]);
  for (const [re, why] of WEIRD) {
    const m = d.match(re);
    if (m) flags.push(["low", "Señal extraña", `«${m[0].slice(0, 70)}» — ${why}`]);
  }
  if (j.isUrgent) flags.push(["low", "Etiqueta de urgente", "Marcado como urgente por la plataforma."]);
  return flags;
}

/* ---------- main ---------- */
let jobs = [];
for (const [f, fn] of [["computrabajo.json", fromComputrabajo], ["linkedin_android.json", fromLinkedIn],
  ["linkedin_kmp.json", fromLinkedIn], ["linkedin_kmp2.json", fromLinkedIn], ["indeed_android.json", fromIndeed],
  ["indeed2.json", fromIndeed], ["arc.json", fromArc], ["career.json", fromCareer], ["wellfound2.json", fromWellfound]]) {
  if (fs.existsSync(path.join(RAW, f))) jobs = jobs.concat(fn(run(f)));
}
jobs = jobs.concat(fromRR());
jobs.forEach((j) => {
  const blob = (j.title || "") + " " + (j.desc || "") + " " + JSON.stringify(j.tags || j.techStack || j.skills || "");
  j._stack = extractStack(blob);
  j.stack = j._stack;
  j.years = Math.max(expYears(j.desc || ""), expYears(j.title || ""), j.yearsExperienceMin || 0);
  j.relevant = relevant(j);
  j.mx = inMexico(j);
  j.week = inWeek(j);
  j.flags = redFlags(j);
  j.flagScore = j.flags.reduce((a, f) => a + (f[0] === "high" ? 5 : f[0] === "mid" ? 2 : 1), 0);
  delete j._stack;
});
// dedupe by normalized title+company
const normCompany = (c) => (c || "").toLowerCase().replace(/\b(inc|ltd|s\.?a\.?( de c\.?v\.?)?|sas|llc|mx|m[eé]xico|corp(?:oration)?|group|solutions?|services?|technologies|tecnologia|engineering)\b/g, "").replace(/[^a-z0-9]/g, "");
const seen = new Map();
const dedup = [];
for (const j of jobs) {
  const k = (j.title || "").toLowerCase().replace(/\W+/g, " ").trim() + "|" + normCompany(j.company);
  if (seen.has(k)) {
    const prev = seen.get(k);
    if (!prev.source.split("+").includes(j.source)) prev.source += "+" + j.source;
    if (!prev.salary && j.salary) prev.salary = j.salary;
    continue;
  }
  seen.set(k, j); dedup.push(j);
}
const final = dedup.filter((j) => j.relevant && (j.mx || (j.week && j.flagScore >= 2)));
fs.writeFileSync(OUT, JSON.stringify(final, null, 1));
jobs.filter(j=>j.source==="Remote Rocketship").forEach(j=>console.log("RRDBG", j.relevant, j.mx, j.week, j.flagScore, JSON.stringify(j.flags)));
console.log("total parsed:", jobs.length, "| relevant:", jobs.filter(j=>j.relevant).length, "| mx:", jobs.filter(j=>j.mx).length, "| week:", jobs.filter(j=>j.week).length, "| final:", final.length);
console.log("flagged:", final.filter(j => j.flags.length).length);
for (const j of final.filter((x) => x.flags.length)) console.log("-", j.source, "|", j.title?.slice(0, 48), "|", j.flags.map(f=>f[1]).join(" · ").slice(0, 110));
