import { readdir, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
async function walk(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', '.next', '.vercel', '.open-next', '.wrangler', 'generated', 'test-results', 'playwright-report', 'artifacts', 'tmp', 'coverage', 'dist', 'out'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await walk(full));
    else if (entry.name.endsWith('.md')) result.push(full);
  }
  return result;
}
const files = await walk(root);
for (const file of files) {
  const raw = await readFile(file, 'utf8');
  const text = raw.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
  for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1].replace(/^<|>$/g, '').split('#')[0];
    if (!target || /^(https?:|mailto:)/i.test(target)) continue;
    const resolved = path.resolve(path.dirname(file), decodeURIComponent(target));
    const relative = path.relative(root, resolved);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      problems.push(path.relative(root, file) + ': link outside repo: ' + target);
      continue;
    }
    try { await access(resolved); }
    catch { problems.push(path.relative(root, file) + ': missing link: ' + target); }
  }
  if (/postgres(?:ql)?:\/\/[^\s:@]+:[^\s@]+@/i.test(raw))
    problems.push(path.relative(root, file) + ': possible database credential');
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(raw))
    problems.push(path.relative(root, file) + ': possible private key');
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else console.log('Checked ' + files.length + ' Markdown files: local links and basic credential patterns pass. External URLs, anchors and application behavior are not validated.');
