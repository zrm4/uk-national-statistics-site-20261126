import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "./out";

type Point = [string, number];
type Source = { id: string; title: string; unit: string; source: string; url: string };

const data: Record<string, Point[]> = JSON.parse(readFileSync("data/ons.json", "utf8"));
const sources: Source[] = JSON.parse(readFileSync("data/ons_sources.json", "utf8"));

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fmt = (n: number, unit: string) => {
  const s =
    Math.abs(n) >= 1_000_000
      ? (n / 1_000_000).toFixed(2) + "m"
      : Math.abs(n) >= 10_000
        ? Math.round(n).toLocaleString("en-GB")
        : n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
  return unit === "%" ? s + "%" : unit === "GBP million" ? "£" + s + "m" : s;
};

const DESCRIPTIONS: Record<string, string> = {
  ukpop:
    "The mid-year estimate of the usually resident population of the United Kingdom, combining natural change and net migration.",
  cpi:
    "The Consumer Prices Index including owner occupiers' housing costs proxy, the headline measure of consumer price inflation in the UK.",
  unemp:
    "The proportion of the economically active population who are unemployed, a key indicator of labour market health.",
  gdpq:
    "Quarter-on-quarter growth in gross domestic product, the headline measure of short-term economic momentum.",
  gdplvl:
    "Gross domestic product valued at current market prices, capturing the overall size of the UK economy in cash terms.",
};

const dataCoverage = (id: string): string => {
  const points = data[id];
  if (!points || points.length === 0) return "";
  const from = points[0][0];
  const to = points[points.length - 1][0];
  return ` Data is drawn from the ONS ${sources.find((s) => s.id === id)?.source ?? "source dataset"}, covering ${from} to ${to}.`;
};

function sparkline(points: Point[]): string {
  const pts = points.slice(-30);
  const w = 120, h = 36, pad = 2;
  const vals = pts.map((p) => p[1]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const coords = pts
    .map((p, i) => {
      const x = pad + (i / (pts.length - 1 || 1)) * (w - pad * 2);
      const y = h - pad - ((p[1] - min) / range) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const first = pts[0]?.[1], last = pts[pts.length - 1]?.[1];
  const trend =
    first === undefined || last === undefined
      ? "data series"
      : `trend from ${fmt(first, sources.find((s) => s.id)?.unit ?? "")} to ${fmt(last, sources.find((s) => s.id)?.unit ?? "")}`;
  return `<svg class="spark" width="120" height="36" viewBox="0 0 ${w} ${h}" role="img" aria-label="Sparkline showing ${esc(trend)}"><polyline points="${coords}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function bigChart(points: Point[], unit: string, title: string): string {
  const w = 720, h = 360, padL = 64, padR = 20, padT = 20, padB = 44;
  const vals = points.map((p) => p[1]);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const range = max - min;
  const px = (i: number) => padL + (i / (points.length - 1 || 1)) * (w - padL - padR);
  const py = (v: number) => padT + (1 - (v - min) / range) * (h - padT - padB);
  const coords = points.map((p, i) => `${px(i).toFixed(1)},${py(p[1]).toFixed(1)}`).join(" ");
  const first = points[0][0], last = points[points.length - 1][0];
  const grid = [min, min + range / 2, max]
    .map((v) => {
      const y = py(v).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" class="grid"/><text x="${padL - 8}" y="${y}" dy="0.32em" text-anchor="end" class="axis">${esc(fmt(v, unit))}</text>`;
    })
    .join("");
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Line chart of ${esc(title)} from ${esc(first)} to ${esc(last)}, ranging ${esc(fmt(min, unit))} to ${esc(fmt(max, unit))}">${grid}<polyline points="${coords}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><text x="${padL}" y="${h - 8}" class="axis">${esc(first)}</text><text x="${w - padR}" y="${h - 8}" text-anchor="end" class="axis">${esc(last)}</text></svg>`;
}

function dataTable(points: Point[]): string {
  const rows = points.slice().reverse().slice(0, 60);
  const truncated = points.length > 60;
  return `<table><caption>Data table (most recent first)</caption><thead><tr><th scope="col">Period</th><th scope="col">Value</th></tr></thead><tbody>${rows
    .map(([label, v]) => `<tr><td>${esc(label)}</td><td class="num">${esc(fmt(v, ""))}</td></tr>`)
    .join("")}</tbody></table>${
    truncated ? `<p class="note">Showing the latest 60 of ${points.length} records; earlier periods omitted.</p>` : ""
  }`;
}

const page = (title: string, desc: string, body: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="stylesheet" href="style.css">
</head>
<body>
${body}
</body>
</html>
`;

const nav = (current?: string) =>
  `<nav aria-label="Main"><ul>${sources
    .map((s) => {
      const href = `${s.id}.html`;
      const cls = s.id === current ? ' class="active" aria-current="page"' : "";
      return `<li><a href="${href}"${cls}>${esc(shortName(s.id))}</a></li>`;
    })
    .join("")}</ul></nav>`;

function shortName(id: string): string {
  const m: Record<string, string> = {
    ukpop: "Population",
    cpi: "Inflation",
    unemp: "Unemployment",
    gdpq: "GDP growth",
    gdplvl: "GDP level",
  };
  return m[id] ?? id;
}

function seriesPage(s: Source): string {
  const points = data[s.id];
  const latest = points[points.length - 1];
  return page(
    `${s.title} — UK in Numbers`,
    `${s.title}: latest value ${fmt(latest[1], s.unit)} for ${latest[0]}. Official UK statistics from the ONS.`,
    `<header class="site-header"><div class="wrap header-inner"><a class="brand" href="index.html">UK in Numbers</a>${nav(s.id)}</div></header>
<main class="wrap">
<article>
<h1>${esc(s.title)}</h1>
<p class="unit">Unit: ${esc(s.unit)}</p>
<div class="latest">
<span class="latest-value">${esc(fmt(latest[1], s.unit))}</span>
<span class="latest-period">${esc(latest[0])}</span>
</div>
<p class="desc">${esc(DESCRIPTIONS[s.id] ?? "")}${esc(dataCoverage(s.id))}</p>
${bigChart(points, s.unit, s.title)}
${dataTable(points)}
</article>
</main>
<footer class="site-footer"><div class="wrap"><p>Source: ${esc(s.source)} — <a href="${esc(s.url)}" rel="noopener">series data</a>. Contains public sector information licensed under the Open Government Licence v3.0.</p><p><a href="index.html">UK in Numbers</a> · <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" rel="noopener">Open Government Licence v3.0</a></p></div></footer>`,
  );
}

function indexPage(): string {
  const cards = sources
    .map((s) => {
      const points = data[s.id];
      const latest = points[points.length - 1];
      return `<a class="card" href="${s.id}.html">
<h2>${esc(s.title)}</h2>
<p class="card-value">${esc(fmt(latest[1], s.unit))}</p>
<p class="card-period">${esc(latest[0])}</p>
${sparkline(points)}
</a>`;
    })
    .join("\n");
  const footerLinks = sources
    .map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(shortName(s.id))} source</a></li>`)
    .join("");
  return page(
    "UK in Numbers — national statistics from the ONS",
    "A polished portal of UK national statistics from the Office for National Statistics: population, inflation, unemployment and GDP.",
    `<header class="site-header"><div class="wrap header-inner"><a class="brand" href="index.html">UK in Numbers</a>${nav()}</div></header>
<main>
<section class="hero wrap"><h1>UK in Numbers</h1><p>Statistics from the Office for National Statistics (ONS)</p></section>
<section class="wrap"><h2 class="visually-hidden">Indicators</h2><div class="grid">${cards}</div></section>
</main>
<footer class="site-footer"><div class="wrap"><p>Source: Office for National Statistics (ONS). Contains public sector information licensed under the Open Government Licence v3.0. <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" rel="noopener">Open Government Licence v3.0</a></p><ul class="footer-links">${footerLinks}</ul></div></footer>`,
  );
}

const STYLE = `:root{--accent:#005f5f;--accent-dark:#004b4b;--text:#1a1a1a;--muted:#5a5a5a;--bg:#f7f9f9;--card:#ffffff;--border:#d8e0e0}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;background:var(--bg);color:var(--text);line-height:1.55}
.wrap{max-width:1040px;margin:0 auto;padding:0 20px}
a{color:var(--accent)}
.site-header{background:var(--accent);color:#fff;border-bottom:4px solid var(--accent-dark)}
.header-inner{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding-top:14px;padding-bottom:14px}
.brand{color:#fff;font-weight:700;font-size:1.15rem;text-decoration:none}
nav ul{list-style:none;display:flex;flex-wrap:wrap;gap:2px}
nav a{display:block;color:#e0f0f0;padding:6px 10px;border-radius:4px;text-decoration:none;font-size:.95rem}
nav a:hover{background:var(--accent-dark);color:#fff}
nav a.active{background:var(--accent-dark);color:#fff;font-weight:600}
.hero{padding:56px 20px 40px}
.hero h1{font-size:clamp(1.9rem,5vw,2.8rem);color:var(--accent-dark)}
.hero p{font-size:1.15rem;color:var(--muted);margin-top:8px;max-width:44rem}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:20px;padding-bottom:48px}
.card{background:var(--card);border:1px solid var(--border);border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,.06);padding:20px;text-decoration:none;color:var(--text);display:flex;flex-direction:column;gap:6px;transition:box-shadow .15s,transform .15s}
.card:hover{box-shadow:0 4px 12px rgba(0,0,0,.12);transform:translateY(-2px)}
.card h2{font-size:1rem;font-weight:600;color:var(--accent-dark)}
.card-value{font-size:1.8rem;font-weight:700;color:var(--text)}
.card-period{font-size:.85rem;color:var(--muted)}
.spark{color:var(--accent);margin-top:4px}
article{background:var(--card);border:1px solid var(--border);border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,.06);padding:32px;margin:32px 20px}
h1{font-size:clamp(1.5rem,4vw,2.1rem);color:var(--accent-dark)}
.unit{color:var(--muted);font-size:.9rem;margin-top:4px}
.latest{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap;margin:20px 0 8px}
.latest-value{font-size:clamp(2.4rem,7vw,3.4rem);font-weight:700;color:var(--accent)}
.latest-period{font-size:1.1rem;color:var(--muted)}
.desc{max-width:46rem;margin:8px 0 24px}
.chart{width:100%;height:auto;display:block;margin-bottom:28px}
.grid line{stroke:var(--border);stroke-width:1}
.axis{font-size:13px;fill:var(--muted)}
table{width:100%;border-collapse:collapse;margin-top:8px}
caption{text-align:left;font-weight:600;padding:8px 0;color:var(--accent-dark)}
th,td{padding:8px 10px;border-bottom:1px solid var(--border);text-align:left}
th{background:#eef3f3;font-size:.85rem;text-transform:uppercase;letter-spacing:.04em}
td.num{text-align:right;font-variant-numeric:tabular-nums}
tr:hover td{background:#f0f6f6}
.note{font-size:.85rem;color:var(--muted);margin-top:8px}
.site-footer{background:var(--accent-dark);color:#cfe3e3;margin-top:40px;padding:28px 0}
.site-footer a{color:#fff}
.footer-links{list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:10px}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media(max-width:600px){.header-inner{flex-direction:column;align-items:flex-start}article{padding:20px;margin:20px}}
`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, "index.html"), indexPage());
for (const s of sources) writeFileSync(join(OUT_DIR, `${s.id}.html`), seriesPage(s));
writeFileSync(join(OUT_DIR, "style.css"), STYLE);
console.log("Build complete:", OUT_DIR);
