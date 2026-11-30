// scripts/summarizeResults.ts
// Reads the Vitest JSON report and prints execution status per module / team member (Markdown).
// Usage: tsx scripts/summarizeResults.ts [reports/test-results.json]
import fs from 'fs';
import path from 'path';

interface AssertionResult {
  status: 'passed' | 'failed' | 'pending' | 'skipped' | 'todo';
  duration?: number | null;
  fullName: string;
}
interface FileResult {
  name: string;
  assertionResults: AssertionResult[];
}
interface VitestJson {
  testResults: FileResult[];
}

const MODULES: Array<{ folders: string[]; label: string; owner: string }> = [
  { folders: ['pages'], label: 'Pages', owner: 'Kevin Uruchi' },
  { folders: ['blocks'], label: 'Blocks', owner: 'Karen Cruz' },
  { folders: ['databases', 'search'], label: 'Databases & Search', owner: 'Sebastián Pereyra' },
  { folders: ['users', 'oauth'], label: 'Users & OAuth', owner: 'Gabriel Guaman' },
  {
    folders: ['dataSources', 'comments', 'fileUploads'],
    label: 'Data Sources, Comments & File Uploads',
    owner: 'Valentina Molina',
  },
];

interface Row {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
}
const empty = (): Row => ({ total: 0, passed: 0, failed: 0, skipped: 0, durationMs: 0 });

export function summarize(report: VitestJson): string {
  const rows = new Map<string, Row>(MODULES.map((m) => [m.label, empty()]));
  const failures: string[] = [];

  for (const file of report.testResults) {
    const normalized = file.name.split(path.sep).join('/');
    const folder = normalized.split('/tests/scenarios/')[1]?.split('/')[0];
    const mod = MODULES.find((m) => folder && m.folders.includes(folder));
    if (!mod) continue;
    const row = rows.get(mod.label)!;
    for (const t of file.assertionResults) {
      row.total += 1;
      row.durationMs += t.duration ?? 0;
      if (t.status === 'passed') row.passed += 1;
      else if (t.status === 'failed') {
        row.failed += 1;
        failures.push(`- **${mod.label}** — ${t.fullName}`);
      } else row.skipped += 1;
    }
  }

  const total = empty();
  const lines = [
    '| Module | Owner | Total | Passed | Failed | Skipped | Pass Rate | Duration |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
  ];
  for (const m of MODULES) {
    const r = rows.get(m.label)!;
    for (const k of Object.keys(total) as Array<keyof Row>) total[k] += r[k];
    lines.push(fmt(m.label, m.owner, r));
  }
  lines.push(fmt('**Total**', '', total));
  const out = [lines.join('\n')];
  if (failures.length) out.push('\n### Failed cases\n' + failures.join('\n'));
  return out.join('\n');
}

function fmt(label: string, owner: string, r: Row): string {
  const executed = r.passed + r.failed;
  const rate = executed > 0 ? `${((r.passed / executed) * 100).toFixed(1)}%` : 'n/a';
  return `| ${label} | ${owner} | ${r.total} | ${r.passed} | ${r.failed} | ${r.skipped} | ${rate} | ${(r.durationMs / 1000).toFixed(1)}s |`;
}

if (process.argv[1] && /summarizeResults\.ts$/.test(process.argv[1])) {
  const input = process.argv[2] ?? 'reports/test-results.json';
  if (!fs.existsSync(input)) {
    console.error(`Report not found: ${input}`);
    process.exit(1);
  }
  const markdown = summarize(JSON.parse(fs.readFileSync(input, 'utf8')) as VitestJson);
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync('reports/summary.md', markdown + '\n');
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Test status by module\n\n${markdown}\n`);
  }
}
