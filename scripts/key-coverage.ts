/**
 * I18n key-coverage guard.
 *
 * Walks every src/**/*.{ts,tsx} file, parses it with the TypeScript compiler
 * API and extracts every string literal passed as the 2nd argument of a
 * call named `t`. Any key missing from de.ts or es.ts is reported and fails.
 *
 * Run with: npx tsx scripts/key-coverage.ts
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import * as ts from 'typescript';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const IGNORED = [/\.test\.tsx?$/, /\.spec\.tsx?$/, /src\/i18n\/key-coverage\.ts$/];

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !IGNORED.some((r) => r.test(p))) out.push(p);
  }
  return out;
}

function collectKeys(file: string): string[] {
  const code = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const keys = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const calleeText =
        ts.isIdentifier(callee) || ts.isPropertyAccessExpression(callee)
          ? callee.getText(sf).split('.').pop()
          : undefined;
      if (calleeText === 't' && node.arguments.length >= 2) {
        const second = node.arguments[1];
        if (ts.isStringLiteral(second)) {
          const key = second.text;
          // Only dotted keys that look like i18n paths.
          if (/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)+$/.test(key)) keys.add(key);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return [...keys];
}

/** Minimal parser for the flat-ish de/es dictionary objects. */
function parseDict(src: string): Record<string, any> {
  const sf = ts.createSourceFile('x.ts', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const exportStmt = sf.statements.find(ts.isExportDeclaration) as ts.ExportDeclaration;
  const obj = exportStmt.exportClause!.getChildren(sf).find(ts.isObjectLiteralExpression)!;
  return parseObject(obj);
}

function parseObject(obj: ts.ObjectLiteralExpression): Record<string, any> {
  const out: Record<string, any> = {};
  for (const prop of obj.properties) {
    if (!ts.isPropertyAssignment(prop)) continue;
    const name = (prop.name as ts.StringLiteral | ts.Identifier).text;
    const v = prop.initializer;
    if (ts.isStringLiteral(v)) out[name] = v.text;
    else if (ts.isObjectLiteralExpression(v)) out[name] = parseObject(v);
  }
  return out;
}

function get(root: any, key: string): unknown {
  let v: any = root;
  for (const k of key.split('.')) {
    if (v && typeof v === 'object' && k in v) v = v[k];
    else return undefined;
  }
  return v;
}

const de = parseDict(readFileSync(path.join(SRC, 'i18n/de.ts'), 'utf8'));
const es = parseDict(readFileSync(path.join(SRC, 'i18n/es.ts'), 'utf8'));

const files = walk(SRC);
const problems: string[] = [];
const used = new Set<string>();

for (const file of files) {
  for (const key of collectKeys(file)) {
    used.add(key);
    if (get(de, key) === undefined) problems.push(`DE missing ${key}  (${path.relative(ROOT, file)})`);
    if (get(es, key) === undefined) problems.push(`ES missing ${key}  (${path.relative(ROOT, file)})`);
  }
}

if (process.argv.includes('--report')) {
  const byFile = new Map<string, string[]>();
  for (const key of used) {
    for (const loc of [de, es]) {
      if (get(loc, key) === undefined) {
        const list = byFile.get(key) ?? [];
        list.push(path.relative(ROOT, file));
        byFile.set(key, list);
      }
    }
  }
  console.log(`\n${used.size} distinct keys used via t()\n`);
  for (const [key, locs] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`  ${key}  →  ${locs.join(', ')}`);
  }
}

console.log(`\n${used.size} distinct keys used via t() in ${files.length} files`);
if (problems.length === 0) {
  console.log('✓ All keys exist in BOTH de.ts and es.ts');
  process.exit(0);
}
console.log(`✗ ${problems.length} missing key(s):`);
for (const p of problems) console.log('  ' + p);
process.exit(1);
