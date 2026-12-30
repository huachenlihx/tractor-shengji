// Verifies every locale file has exactly the same keys as English. Run: npm run i18n:check
import { messages } from '../i18n/messages';
import { locales } from '../lib/types';

const flat = (o: unknown, p = ''): string[] =>
  o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => flat(v, p ? `${p}.${k}` : k)) : [p];
const base = new Set(flat(messages.en));
let bad = 0;
for (const l of locales) {
  const keys = new Set(flat(messages[l]));
  for (const k of base) if (!keys.has(k)) (console.error(`${l}: missing ${k}`), bad++);
  for (const k of keys) if (!base.has(k)) (console.error(`${l}: extra ${k}`), bad++);
}
console.log(bad ? `${bad} problem(s)` : `i18n OK (${locales.length} locales, ${base.size} keys)`);
process.exit(bad ? 1 : 0);
