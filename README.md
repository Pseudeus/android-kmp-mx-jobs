# ANDROID // KMP · OFERTAS MX

Página estática de ofertas de programador **Android / Kotlin Multiplatform** publicadas en la **semana del 8 al 15 de diciembre de 2026** en México, raspadas con **Apify** y analizadas con un motor de **red flags**.

🔗 **Sitio:** https://pseudeus.github.io/android-kmp-mx-jobs/

## Qué hay dentro

- `site/index.html` — página autocontenida (datos embebidos, fuentes Geist Pixel + Geist Mono vía jsDelivr, filtros en vanilla JS).
- `data/raw/*.json` — datasets crudos de cada run de Apify.
- `data/jobs.json` — dataset normalizado + red flags.
- `scripts/normalize.js` — unificación, filtros de relevancia MX/semana y motor de reglas.
- `scripts/build.js` — generador de la página.

## Portales cubiertos (Actors de Apify)

| Portal | Actor | Resultado |
|---|---|---|
| LinkedIn MX | `curious_coder/linkedin-jobs-scraper` | 18 ofertas |
| **LinkedIn Remote LATAM/EU (EN+PT)** | `curious_coder/linkedin-jobs-scraper` (URL `f_W=2`) | **28 ofertas remotas** |
| Computrabajo MX | `santamaria-automations/computrabajo-scraper` | 10 ofertas |
| Indeed MX | `valig/indeed-jobs-scraper` | 5 ofertas |
| Career sites (sustituto de Simplify) | `fantastic-jobs/career-site-job-listing-api` | 4 ofertas |
| Jobicy (bolsa remota) | API pública | 2 ofertas |
| Remote Rocketship | `usefulapi/remote-rocketship-scraper` + `apify/web-fetch` | 2 INTL (una KMP con red flag) |
| RemoteOK / Remotive / WeWorkRemotely | APIs públicas / RSS | 0 Android reales esta semana |
| Wellfound | `memo23/wellfound-jobs-scraper` | 0 MX (4 US/IN presenciales) |
| Arc.dev | `parseforge/arc-dev-jobs-scraper` | 0 Android |
| FlexJobs | `parseforge/flexjobs-scraper` | 0 MX |
| Handshake | `maximedupre/handshake-jobs-scraper` | 0 públicas MX |
| Simplify Jobs | `apify/website-content-crawler` | SPA, sin datos MX |
| InfoJobs | — | no opera en México |
| SideShift | — | ya no es job board |

## Reglas de red flags

- Senior / 5+ años con sueldo < $35,000 MXN/mes (o < €3.5k/US$3.5k mes remoto EU).
- Sueldo inverosímil (< $6,000 MXN/mes publicado para rol dev).
- 3 plataformas (Android + iOS + backend) por un solo sueldo.
- Stack inflado (≥12 tecnologías) o lista de responsabilidades ≥30 bullets sin banda salarial.
- 5+ años exigidos sin publicar sueldo.
- Señales textuales: «trabajo bajo presión», «somos una familia», horas extra, disponibilidad 24/7, inicio urgente, rockstar/ninja, sueldo base + comisiones, vehículo propio, soporte/ventas en rol dev, «hustle», etc.

Los umbrales son orientativos de mercado; úsalos para negociar, no como veredicto.

## Reproducirl

```bash
node scripts/normalize.js && node scripts/build.js
```

(Los runs de Apify originales están listados arriba; las IDs de dataset viven en los links de este repo vía `data/raw/`.)
