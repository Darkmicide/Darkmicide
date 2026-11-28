// Genera assets/top-langs.svg con los lenguajes de tus repos públicos.
// Uso en Actions: GH_TOKEN y OWNER vienen del workflow.
// Uso local de prueba: node scripts/top-langs.mjs --from-json datos.json
import { readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../assets/top-langs.svg', import.meta.url);
const COLORS = {
  PHP: '#8892bf', JavaScript: '#f1e05a', TypeScript: '#3178c6', CSS: '#a78bfa', HTML: '#e34c26',
  'C++': '#f34b7d', C: '#9ca3af', Shell: '#4ade80', Python: '#3776ab', SCSS: '#c6538c',
  'C#': '#9b4f96', Java: '#e76f00', Go: '#00add8', Rust: '#dea584', Lua: '#51a0cf', GDScript: '#478cbf',
  PowerShell: '#5391fe', SQL: '#38bdf8', Batchfile: '#c1f12e',
};
const FALLBACK = ['#22d3ee', '#818cf8', '#c084fc', '#f472b6', '#fb923c', '#facc15', '#4ade80', '#38bdf8'];
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono',monospace";

async function fetchLangs() {
  const owner = process.env.OWNER, token = process.env.GH_TOKEN;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'top-langs' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const get = async (url) => {
    const r = await fetch(url, { headers });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.json();
  };
  const repos = await get(`https://api.github.com/users/${owner}/repos?per_page=100&type=owner`);
  const total = {};
  for (const repo of repos) {
    if (repo.fork || repo.archived || repo.name.toLowerCase() === owner.toLowerCase()) continue;
    const langs = await get(repo.languages_url);
    for (const [k, v] of Object.entries(langs)) total[k] = (total[k] || 0) + v;
  }
  return total;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function render(totals) {
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const sum = entries.reduce((n, [, v]) => n + v, 0) || 1;
  const W = 900, PAD = 32, BAR_W = W - PAD * 2, BAR_Y = 78, BAR_H = 16;
  const rows = Math.ceil(entries.length / 2);
  const H = BAR_Y + BAR_H + 34 + rows * 30 + 18;
  let x = PAD, bar = '', legend = '', i = 0;
  for (const [name, bytes] of entries) {
    const pct = (bytes / sum) * 100, w = (bytes / sum) * BAR_W;
    const color = COLORS[name] || FALLBACK[i % FALLBACK.length];
    bar += `<rect x="${x.toFixed(1)}" y="${BAR_Y}" width="${Math.max(w - 2, 1).toFixed(1)}" height="${BAR_H}" fill="${color}"><animate attributeName="opacity" from="0" to="1" dur=".5s" begin="${(i * 0.12).toFixed(2)}s" fill="freeze"/></rect>`;
    x += w;
    const col = i % 2, row = Math.floor(i / 2);
    const lx = PAD + col * (BAR_W / 2), ly = BAR_Y + BAR_H + 38 + row * 30;
    legend += `<circle cx="${lx + 6}" cy="${ly - 5}" r="6" fill="${color}"/>` +
      `<text x="${lx + 22}" y="${ly}" font-family="${MONO}" font-size="16" fill="#e2e8f0">${esc(name)}</text>` +
      `<text x="${lx + BAR_W / 2 - 24}" y="${ly}" font-family="${MONO}" font-size="16" fill="#94a3b8" text-anchor="end">${pct.toFixed(1)}%</text>`;
    i++;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lenguajes más usados">
<defs><linearGradient id="bd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee" stop-opacity=".55"/><stop offset="1" stop-color="#a78bfa" stop-opacity=".55"/></linearGradient>
<clipPath id="r"><rect x="${PAD}" y="${BAR_Y}" width="${BAR_W}" height="${BAR_H}" rx="8"/></clipPath></defs>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="18" fill="#080c18" stroke="url(#bd)"/>
<text x="${PAD}" y="44" font-family="${MONO}" font-size="20" fill="#22d3ee">// most used languages</text>
<text x="${PAD}" y="64" font-family="${MONO}" font-size="13" fill="#64748b">public repositories · by bytes of code</text>
<g clip-path="url(#r)">${bar}</g>
${legend}
</svg>
`;
}

const i = process.argv.indexOf('--from-json');
const totals = i > -1 ? JSON.parse(readFileSync(process.argv[i + 1], 'utf8')) : await fetchLangs();
writeFileSync(OUT, render(totals));
console.log('listo:', Object.keys(totals).length, 'lenguajes');
