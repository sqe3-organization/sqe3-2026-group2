// scripts/pagesCoverage.ts
// Static API coverage analyzer for the Pages module (Notion API 2025-09-03).
// It replaces the external coverage sheet used in Lab 06: the matrix is built from the test code.
//
// Usage: tsx scripts/pagesCoverage.ts [--json] [--md] [--min=<pct>]
//   --json       print the full report as JSON
//   --md         also write reports/pages-coverage.md and reports/pages-coverage.json
//   --min=<pct>  exit with code 1 when the endpoint x status matrix is below <pct> (quality gate)
import fs from 'fs';
import path from 'path';

type Category = 'smoke' | 'happy' | 'negative' | 'boundary' | 'e2e' | 'performance';

interface EndpointSpec {
  id: string;
  /** Case ID prefixes owned by this endpoint (e.g. TC_PAGES_GET_). */
  prefixes: RegExp;
  /** pagesAPI methods that call this endpoint. */
  methods: string[];
  /** Pattern used to find the endpoint in E2E titles and send() calls. */
  route: RegExp;
  /** Status codes that can be produced with a free workspace and one integration. */
  testableStatusCodes: number[];
}

interface Cell {
  tests: number;
  categories: Category[];
}

interface EndpointReport {
  id: string;
  tests: number;
  exercisedStatusCodes: number[];
  missingTestableStatusCodes: number[];
  matrix: Record<number, Cell>;
  matrixPct: number;
}

const ROOT = process.cwd();
const SCENARIO_DIR = 'tests/scenarios/pages';
const DATASET_PATH = 'main/api/resources/data/pages_dataset.json';

/** Status codes documented by Notion for the Pages endpoints. */
const DOCUMENTED_STATUS_CODES = [200, 400, 401, 403, 404, 409, 429, 500, 503];
/** Columns of the endpoint x status matrix (5xx cannot be forced from the client). */
const MATRIX_STATUS_CODES = [200, 400, 401, 403, 404, 409, 429];

const ENDPOINTS: EndpointSpec[] = [
  {
    id: 'POST /v1/pages',
    prefixes: /^TC_PAGES_\d+/,
    methods: ['createPage'],
    route: /POST['"`,\s]+\/v1\/pages['"`\s)]/,
    testableStatusCodes: [200, 400, 401, 404, 429],
  },
  {
    id: 'GET /v1/pages/{page_id}',
    prefixes: /^TC_PAGES_GET_/,
    methods: ['getPage'],
    route: /GET['"`,\s]+\/v1\/pages\/(\{id\}|\{page_id\}|\$\{[^}]+\})['"`\s)]/,
    testableStatusCodes: [200, 400, 401, 404, 429],
  },
  {
    id: 'GET /v1/pages/{page_id}/properties/{property_id}',
    prefixes: /^TC_PAGES_PROP_/,
    methods: ['getPageProperty'],
    route: /GET['"`,\s]+\/v1\/pages\/[^\s'"`]+\/properties/,
    testableStatusCodes: [200, 400, 401, 404, 429],
  },
  {
    id: 'PATCH /v1/pages/{page_id}',
    prefixes: /^TC_PAGES_PATCH_/,
    methods: ['updatePage'],
    route: /PATCH['"`,\s]+\/v1\/pages\/(\{id\}|\{page_id\}|\$\{[^}]+\})['"`\s)]/,
    testableStatusCodes: [200, 400, 401, 404, 409, 429],
  },
  {
    id: 'POST /v1/pages/{page_id}/move',
    prefixes: /^TC_PAGES_MOVE_/,
    methods: ['movePage'],
    route: /POST['"`,\s]+\/v1\/pages\/[^\s'"`]+\/move/,
    testableStatusCodes: [200, 400, 401, 404, 429],
  },
];

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------
interface TestBlock {
  file: string;
  title: string;
  caseId: string;
  body: string;
  /** Number of generated tests (it.each expands one block into several tests). */
  multiplier: number;
}

const TEST_START = /\n\s+it(\.each\(([^\n]*?)\)|\.skipIf\([^\n]*?\))?\(\s*\n?\s*(['"`])(.+?)\3/g;

function datasetSizes(): Record<string, number> {
  const ds = JSON.parse(fs.readFileSync(path.resolve(ROOT, DATASET_PATH), 'utf8')) as Record<
    string,
    unknown
  >;
  const sizes: Record<string, number> = {};
  for (const [k, v] of Object.entries(ds)) if (Array.isArray(v)) sizes[k] = v.length;
  return sizes;
}

function eachSize(arg: string | undefined, sizes: Record<string, number>): number {
  if (!arg) return 1;
  if (/BAD_UUIDS/.test(arg)) return sizes.invalidPageIds ?? 1;
  if (/otherMalformedBodies/.test(arg)) return Math.max((sizes.malformedJsonBodies ?? 1) - 1, 1);
  const literal = arg.match(/^\[(.*)\]$/);
  if (literal) return literal[1].split(',').filter((s) => s.trim()).length;
  return 1;
}

function readBlocks(): TestBlock[] {
  const sizes = datasetSizes();
  const blocks: TestBlock[] = [];
  const files = fs
    .readdirSync(path.resolve(ROOT, SCENARIO_DIR))
    .filter((f) => f.endsWith('.test.ts'))
    .sort();
  for (const f of files) {
    const rel = `${SCENARIO_DIR}/${f}`;
    const src = fs.readFileSync(path.resolve(ROOT, rel), 'utf8');
    const starts = [...src.matchAll(TEST_START)];
    starts.forEach((m, i) => {
      const end = i + 1 < starts.length ? starts[i + 1].index! : src.length;
      const title = m[4];
      const caseId = (title.match(/^(TC_[A-Z0-9_]+)/) ?? ['', ''])[1];
      if (!caseId) return;
      blocks.push({
        file: rel,
        title,
        caseId,
        body: src.slice(m.index!, end),
        multiplier: eachSize(m[2], sizes),
      });
    });
  }
  return blocks;
}

function categoriesOf(title: string): Category[] {
  const c: Category[] = [];
  if (/@smoke|\[Smoke\]/i.test(title)) c.push('smoke');
  if (/\[Happy Path\]/i.test(title)) c.push('happy');
  if (/\[Negative\]|\[Security\]/i.test(title)) c.push('negative');
  if (/\[Boundary\]/i.test(title)) c.push('boundary');
  if (/\[E2E\]/i.test(title)) c.push('e2e');
  if (/\[Performance\]/i.test(title)) c.push('performance');
  return c;
}

function statusesOf(block: TestBlock): number[] {
  const s = new Set<number>();
  const add = (v: string) => {
    const n = Number(v);
    if (DOCUMENTED_STATUS_CODES.includes(n)) s.add(n);
  };
  const b = block.body;
  for (const m of b.matchAll(/expect\(\[([\d,\s]+)\]\)\.(?:to\.include|toContain)\(/g))
    m[1].split(',').forEach(add);
  for (const m of b.matchAll(/status\)\.(?:to\.eql|to\.equal|toBe)\((\d{3})\)/g)) add(m[1]);
  for (const m of b.matchAll(/assertNotionErrorContract\(\s*\w+,\s*(\d{3})/g)) add(m[1]);
  for (const m of b.matchAll(/stepOk\(\s*\w+,\s*(\d{3})/g)) add(m[1]);
  for (const m of b.matchAll(/status\s*===\s*(\d{3})/g)) add(m[1]);
  if (/\bauthFails\(/.test(b)) add('401');
  if (/\.expectedStatus\)/.test(b)) {
    // Status codes come from pages_dataset.json (e.g. TC_PAGES_GET_020 accepts 400 or 404)
    const ds = JSON.parse(fs.readFileSync(path.resolve(ROOT, DATASET_PATH), 'utf8'));
    for (const group of Object.values(ds))
      if (Array.isArray(group))
        for (const d of group as { usedBy?: string[]; expectedStatus?: number | number[] }[])
          if (d.usedBy?.includes(block.caseId))
            [d.expectedStatus ?? []].flat().forEach((v) => add(String(v)));
  }
  // Title hints such as "(400 validation_error)" or "(400/404)"
  for (const m of block.title.matchAll(/\((\d{3})(?:\/(\d{3}))?/g)) {
    add(m[1]);
    if (m[2]) add(m[2]);
  }
  return [...s].sort((a, b2) => a - b2);
}

function endpointsOf(block: TestBlock): EndpointSpec[] {
  const owner = ENDPOINTS.find((e) => e.prefixes.test(block.caseId));
  if (owner) return [owner];
  // E2E and performance cases: endpoint from the title or from the calls in the body
  const hits = ENDPOINTS.filter(
    (e) =>
      e.route.test(block.title) ||
      e.route.test(block.body) ||
      e.methods.some((m) => new RegExp(`pagesAPI\\.${m}\\(`).test(block.body))
  );
  // The title is the most specific source when the step names one endpoint
  const inTitle = hits.filter((e) => e.route.test(block.title));
  return inTitle.length ? inTitle : hits;
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
export function computePagesCoverage() {
  const blocks = readBlocks();
  const reports = new Map<string, EndpointReport>();
  for (const e of ENDPOINTS) {
    const matrix: Record<number, Cell> = {};
    for (const s of MATRIX_STATUS_CODES) matrix[s] = { tests: 0, categories: [] };
    reports.set(e.id, {
      id: e.id,
      tests: 0,
      exercisedStatusCodes: [],
      missingTestableStatusCodes: [],
      matrix,
      matrixPct: 0,
    });
  }

  let unmapped = 0;
  for (const block of blocks) {
    const eps = endpointsOf(block);
    if (!eps.length) {
      unmapped += block.multiplier;
      continue;
    }
    const statuses = statusesOf(block);
    const cats = categoriesOf(block.title);
    // An E2E step that touches several endpoints only adds its status codes to the main one
    const main = eps[0];
    for (const e of eps) {
      const r = reports.get(e.id)!;
      r.tests += block.multiplier;
      if (e !== main) continue;
      for (const s of statuses) {
        if (!r.exercisedStatusCodes.includes(s)) r.exercisedStatusCodes.push(s);
        const cell = r.matrix[s];
        if (!cell) continue;
        cell.tests += block.multiplier;
        for (const c of cats) if (!cell.categories.includes(c)) cell.categories.push(c);
      }
    }
  }

  let testable = 0;
  let exercised = 0;
  let documented = 0;
  for (const e of ENDPOINTS) {
    const r = reports.get(e.id)!;
    r.exercisedStatusCodes.sort((a, b) => a - b);
    r.missingTestableStatusCodes = e.testableStatusCodes.filter(
      (s) => !r.exercisedStatusCodes.includes(s)
    );
    const hit = e.testableStatusCodes.length - r.missingTestableStatusCodes.length;
    r.matrixPct = round((hit / e.testableStatusCodes.length) * 100);
    testable += e.testableStatusCodes.length;
    exercised += hit;
    documented += r.exercisedStatusCodes.length;
  }

  const endpoints = [...reports.values()];
  return {
    module: 'Pages',
    notionVersion: '2025-09-03',
    generatedAt: new Date().toISOString(),
    totalTests: blocks.reduce((n, b) => n + b.multiplier, 0),
    unmappedTests: unmapped,
    summary: {
      endpointCoveragePct: round(
        (endpoints.filter((r) => r.tests > 0).length / ENDPOINTS.length) * 100
      ),
      testableStatusCoveragePct: round((exercised / testable) * 100),
      documentedStatusCoveragePct: round(
        (documented / (ENDPOINTS.length * DOCUMENTED_STATUS_CODES.length)) * 100
      ),
    },
    endpoints,
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

function toMarkdown(report: ReturnType<typeof computePagesCoverage>): string {
  const head = `| Endpoint | Tests | ${MATRIX_STATUS_CODES.join(' | ')} | Testable codes covered |`;
  const sep = `|---|---|${MATRIX_STATUS_CODES.map(() => '---').join('|')}|---|`;
  const rows = report.endpoints.map((r) => {
    const spec = ENDPOINTS.find((e) => e.id === r.id)!;
    const cells = MATRIX_STATUS_CODES.map((s) => {
      if (r.matrix[s].tests > 0) return `✅ ${r.matrix[s].tests}`;
      return spec.testableStatusCodes.includes(s) ? '❌' : 'n/a';
    });
    return `| \`${r.id}\` | ${r.tests} | ${cells.join(' | ')} | ${r.matrixPct}% |`;
  });
  return [
    `# Pages API coverage (Notion ${report.notionVersion})`,
    '',
    `Generated by \`npm run coverage:pages\` on ${report.generatedAt}.`,
    '',
    head,
    sep,
    ...rows,
    '',
    `- Tests analyzed: ${report.totalTests} (${report.unmappedTests} without a Pages endpoint)`,
    `- Endpoint coverage: ${report.summary.endpointCoveragePct}%`,
    `- Testable status code coverage: ${report.summary.testableStatusCoveragePct}%`,
    `- Documented status code coverage: ${report.summary.documentedStatusCoveragePct}%`,
    '',
    '`n/a` marks a code that cannot be forced with a free workspace and one integration.',
    '',
  ].join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const report = computePagesCoverage();

  if (args.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\n=== Pages API Coverage (Notion ${report.notionVersion}) ===`);
    console.log(`Tests analyzed: ${report.totalTests} (unmapped: ${report.unmappedTests})`);
    console.table(
      Object.fromEntries(
        report.endpoints.map((r) => [
          r.id,
          {
            tests: r.tests,
            ...Object.fromEntries(
              MATRIX_STATUS_CODES.map((s) => [s, r.matrix[s].tests ? '✔' : '·'])
            ),
            missing: r.missingTestableStatusCodes.join(',') || '-',
            'matrix %': r.matrixPct,
          },
        ])
      )
    );
    console.log(`Endpoint coverage:                ${report.summary.endpointCoveragePct}%`);
    console.log(`Testable status code coverage:    ${report.summary.testableStatusCoveragePct}%`);
    console.log(
      `Documented status code coverage:  ${report.summary.documentedStatusCoveragePct}%\n`
    );
  }

  if (args.includes('--md')) {
    const dir = path.resolve(ROOT, 'reports');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'pages-coverage.md'), toMarkdown(report));
    fs.writeFileSync(path.join(dir, 'pages-coverage.json'), JSON.stringify(report, null, 2));
    console.log('Written reports/pages-coverage.md and reports/pages-coverage.json');
  }

  const minArg = args.find((a) => a.startsWith('--min='));
  if (minArg) {
    const min = Number(minArg.split('=')[1]);
    if (report.summary.testableStatusCoveragePct < min) {
      console.error(
        `Quality gate failed: testable status coverage ${report.summary.testableStatusCoveragePct}% < ${min}%`
      );
      process.exit(1);
    }
  }
}

main();
