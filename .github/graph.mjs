// Draws the contribution graph SVGs. No dependencies.
// node graph.mjs <outDir> [calendar.json]   without a file, it asks the GitHub API (needs GITHUB_TOKEN)
import fs from 'node:fs';
const [out, file] = process.argv.slice(2);
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
async function load() {
  if (file) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const query = 'query($u:String!){user(login:$u){contributionsCollection{hasAnyRestrictedContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionLevel}}}}}}';
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { u: process.env.PROFILE_USER || 'jayceebasa' } }) });
  const j = await r.json();
  const cc = j.data?.user?.contributionsCollection, c = cc?.contributionCalendar;
  if (!c) throw new Error('GitHub API: ' + JSON.stringify(j.errors || j));
  if (!cc.hasAnyRestrictedContributions && !process.env.ALLOW_PUBLIC_ONLY) {
    console.log('::warning::Private contributions are hidden in profile settings. Keeping the old graph.');
    process.exit(0);
  }
  return { total: c.totalContributions, days: c.weeks.flatMap(w => w.contributionDays).map(d => ({ date: d.date, level: LEVEL[d.contributionLevel] })) };
}
const { total, days } = await load();
let streak = 0, run = 0; for (const d of days) { run = d.level ? run + 1 : 0; streak = Math.max(streak, run); }
const off = days.filter(d => !d.level).length;
const n = x => x.toLocaleString('en-US');
const T = {
  dark: { panel: '#11161d', line: '#30363d', fg: '#e6edf3', mut: '#8b949e', pink: '#ff8fb8', sky: '#7cc7f2', ramp: ['#1c222b', '#5a2f43', '#94496a', '#cc6a93', '#ff8fb8'] },
  light: { panel: '#fbfcfd', line: '#d1d9e0', fg: '#1f2328', mut: '#59636e', pink: '#bf2f6b', sky: '#0b6aa2', ramp: ['#ebeef1', '#f6c6d9', '#e88db2', '#d4588b', '#a81f58'] },
};
const F = 'ui-monospace,SFMono-Regular,Menlo,Consolas,&quot;Liberation Mono&quot;,monospace';
const M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const weeks = []; for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
function grid(ws, x0, y0, step, p) {
  let b = '', last = -9;
  ws.forEach((w, c) => {
    const x = x0 + c * step, first = w.find(d => d.date.endsWith('-01'));
    if (first && c - last > 2) { b += `<text x="${x}" y="${y0 - 8}" fill="${p.mut}" font-size="12">${M[+first.date.slice(5, 7) - 1]}</text>`; last = c; }
    w.forEach((d, r) => { b += `<rect x="${x}" y="${y0 + r * step}" width="${step - 3}" height="${step - 3}" rx="2" fill="${p.ramp[d.level]}"/>`; });
  });
  return b;
}
function draw(p, phone) {
  const w = phone ? 420 : 846, step = phone ? 14 : 15.2, x = 20;
  const stats = [['contributions', n(total)], ['longest streak', `${streak} days`], ['touched grass', `${off} days`]];
  let b = `<text x="18" y="24" fill="${p.mut}" font-size="13">jaycee: ~</text><text x="20" y="64" font-size="15" xml:space="preserve"><tspan fill="${p.sky}">~ </tspan><tspan fill="${p.mut}">$ </tspan><tspan fill="${p.fg}">touch grass --history</tspan></text>`, y = 104;
  if (phone) { b += grid(weeks.slice(0, 27), x, y, step, p); y += 7 * step + 32; b += grid(weeks.slice(27), x, y, step, p); }
  else b += grid(weeks, x, y, step, p);
  y += 7 * step + 28;
  stats.forEach(([k, v], i) => {
    const sx = phone ? 20 : 20 + i * 278, sy = phone ? y + i * 25 : y;
    b += `<text x="${sx}" y="${sy}" font-size="15" xml:space="preserve"><tspan fill="${p.pink}">${k}</tspan></text><text x="${sx + 140}" y="${sy}" font-size="15" fill="${p.fg}">${v}</text>`;
  });
  const h = Math.round(y + (phone ? 50 : 0) + 24);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${F}"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="8" fill="${p.panel}" stroke="${p.line}"/><path d="M1 36.5H${w - 1}" stroke="${p.line}"/>${b}</svg>`;
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(`${out}/graph-dark.svg`, draw(T.dark));
fs.writeFileSync(`${out}/graph-light.svg`, draw(T.light));
fs.writeFileSync(`${out}/graph-dark-phone.svg`, draw(T.dark, true));
console.log({ total, streak, off, days: days.length });
