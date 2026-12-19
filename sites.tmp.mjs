// Lists comment provenance sites (no baseline) for the given files.
// Usage: node sites.mjs <out.json> <file...>   (run from repo root)
import {ESLint} from 'eslint';
import fs from 'node:fs';
import path from 'node:path';

const [out, ...files] = process.argv.slice(2);
const root = process.cwd();
const eslint = new ESLint({
  cwd: root,
  overrideConfig: [
    {
      files: ['**/*.{ts,tsx,mts,cts,js,jsx,mjs}'],
      rules: {'@astryx/no-comment-provenance': ['error', {baseline: {}, root}]},
    },
  ],
  ruleFilter: ({ruleId}) => ruleId === '@astryx/no-comment-provenance',
});
const results = await eslint.lintFiles(files);
const sites = {};
for (const r of results) {
  const rel = path.relative(root, r.filePath);
  const msgs = r.messages.filter(m => m.ruleId === '@astryx/no-comment-provenance');
  if (msgs.length === 0) continue;
  sites[rel] = msgs.map(m => ({line: m.line, column: m.column, endLine: m.endLine, endColumn: m.endColumn, message: m.message.slice(0, 60)}));
  const fatal = r.messages.filter(m => m.fatal);
  if (fatal.length) console.error('FATAL', rel, fatal[0].message);
}
fs.writeFileSync(out, JSON.stringify(sites, null, 1));
console.log(Object.keys(sites).length, 'files,', Object.values(sites).reduce((a, b) => a + b.length, 0), 'sites');
