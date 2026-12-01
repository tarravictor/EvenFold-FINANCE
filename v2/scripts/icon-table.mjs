// Prints the icon mapping table (Markdown) from src/icons/mapping.ts, with the Lucide name each Hairline icon replaces.
import { readFileSync } from 'node:fs';
const src = readFileSync('src/icons/mapping.ts', 'utf8');
const meta = Object.fromEntries((JSON.parse(readFileSync('src/icons/meta.json', 'utf8')).icons).map((i) => [i.name, i]));
const rows = [...src.matchAll(/area: '([^']+)', meaning: (?:'([^']+)'|"([^"]+)"), icon: '([^']+)'/g)].map((m) => [m[0], m[1], m[2] ?? m[3], m[4]]);
console.log('| Area | Meaning | Hairline icon | Component | Group | Lucide equivalent |');
console.log('|---|---|---|---|---|---|');
for (const [, area, meaning, icon] of rows) {
  const m = meta[icon] ?? {};
  console.log(`| ${area} | ${meaning} | \`${icon}\` | \`${m.component ?? '?'}\` | ${m.group ?? '?'} | \`${m.lucide ?? '?'}\` |`);
}
