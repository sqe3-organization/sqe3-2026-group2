// scripts/databasesCoverage.ts
// Static + dataset-expanded API contract coverage analyzer for Databases & Search.
// Usage: tsx scripts/databasesCoverage.ts [--baseline] [--include-conditional] [--json]
import fs from 'fs';
import path from 'path';
import ts from 'typescript';

interface EndpointSpec {
  id: string;
  methodName: string;
  description: string;
  testableStatusCodes: number[];
  parameters: string[];
}

interface Catalog {
  module: string;
  owner: string;
  notionVersion: string;
  allDocumentedStatusCodes: number[];
  matrixStatusCodes: number[];
  endpoints: EndpointSpec[];
}

interface CsvRow {
  test_case_id: string;
  category: string;
  expected_status_code: number;
}

interface MatrixCell {
  smoke: boolean;
  functional: boolean;
  boundary: boolean;
  e2e: boolean;
  score: number;
}

interface EndpointMetrics {
  id: string;
  methodName: string;
  testCount: number;
  exercisedStatusCodes: number[];
  missingTestableStatusCodes: number[];
  exercisedParameters: string[];
  missingParameters: string[];
  matrixByStatus: Record<number, MatrixCell>;
  matrixEndpointPct: number;
}

const CATALOG_PATH = path.resolve(
  process.cwd(),
  'main/api/resources/data/databases_api_catalog.json'
);
const CSV_PATH = path.resolve(process.cwd(), 'main/api/resources/data/databases_invalid_ids.csv');

const ALL_SCENARIO_FILES = [
  'tests/scenarios/databases/databases.create.test.ts',
  'tests/scenarios/databases/databases.get.test.ts',
  'tests/scenarios/databases/databases.update.test.ts',
  'tests/scenarios/databases/databases.query.test.ts',
  'tests/scenarios/databases/databases.data-driven.test.ts',
  'tests/scenarios/databases/databases.e2e.test.ts',
  'tests/scenarios/databases/databases.contract.test.ts',
  'tests/scenarios/search/search.test.ts',
];

const LAB06_ADDED_FILES = new Set([
  'tests/scenarios/databases/databases.e2e.test.ts',
  'tests/scenarios/databases/databases.contract.test.ts',
]);

function readCsvRows(): CsvRow[] {
  const raw = fs.readFileSync(CSV_PATH, 'utf8');
  return raw
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .slice(1)
    .map((line) => {
      const parts = line.split(',');
      const expectedStatus = Number(parts[parts.length - 2]);
      return {
        test_case_id: parts[1],
        category: parts[2],
        expected_status_code: expectedStatus,
      };
    });
}

function detectFlags(title: string) {
  const isSmoke = /\[Smoke\]|@smoke/i.test(title);
  const isE2E = /\[E2E\]/i.test(title);
  const isBoundary = /\[Boundary\]/i.test(title);
  const isFunctional = /\[Happy Path\]|\[Negative\]|\[Contract\]/i.test(title);
  return { isSmoke, isE2E, isBoundary, isFunctional };
}

function getPropertyNamesFromObjectLiteral(obj: ts.ObjectLiteralExpression): string[] {
  const keys: string[] = [];
  for (const prop of obj.properties) {
    if (ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)) {
      const nameText = ts.isIdentifier(prop.name)
        ? prop.name.text
        : ts.isStringLiteral(prop.name)
          ? prop.name.text
          : '';
      if (nameText) keys.push(nameText);
    }
  }
  return keys;
}

function extractApiCallInfo(
  node: ts.Node,
  endpointByMethod: Map<string, EndpointSpec>,
  catalog: Catalog
) {
  const callsByEndpoint = new Map<string, { statuses: Set<number>; params: Set<string> }>();

  for (const ep of catalog.endpoints) {
    callsByEndpoint.set(ep.id, { statuses: new Set(), params: new Set() });
  }

  const varToEndpoint = new Map<string, string>();
  const localObjectProps = new Map<string, string[]>();

  function addParamIfKnown(epId: string, param: string) {
    const ep = catalog.endpoints.find((e) => e.id === epId);
    if (ep && ep.parameters.includes(param)) {
      callsByEndpoint.get(epId)!.params.add(param);
    }
  }

  function recordMethodCall(epId: string, callExpr: ts.CallExpression, assignedVar?: string) {
    if (assignedVar) varToEndpoint.set(assignedVar, epId);

    if (epId.includes('data_sources')) {
      addParamIfKnown(epId, 'data_source_id');
    } else if (epId.includes('{database_id}')) {
      addParamIfKnown(epId, 'database_id');
    }

    for (const arg of callExpr.arguments) {
      if (ts.isObjectLiteralExpression(arg)) {
        for (const k of getPropertyNamesFromObjectLiteral(arg)) {
          addParamIfKnown(epId, k);
        }
      } else if (ts.isIdentifier(arg) && localObjectProps.has(arg.text)) {
        for (const k of localObjectProps.get(arg.text)!) {
          addParamIfKnown(epId, k);
        }
      }
    }

    addParamIfKnown(epId, 'Notion-Version');
  }

  function findAwaitCallTarget(
    expr: ts.Expression
  ): { epId: string; call: ts.CallExpression } | null {
    const inner = ts.isAwaitExpression(expr) ? expr.expression : expr;
    if (!ts.isCallExpression(inner)) return null;

    if (ts.isPropertyAccessExpression(inner.expression)) {
      const methodName = inner.expression.name.text;
      if (methodName === 'queryDataSource') {
        return { epId: 'POST /v1/data_sources/{data_source_id}/query', call: inner };
      }
      const ep = endpointByMethod.get(methodName);
      if (ep) return { epId: ep.id, call: inner };
    }
    if (ts.isIdentifier(inner.expression) && inner.expression.text === 'createDatabaseFixture') {
      return { epId: 'POST /v1/databases', call: inner };
    }
    return null;
  }

  function visit(n: ts.Node) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      if (ts.isObjectLiteralExpression(n.initializer)) {
        localObjectProps.set(n.name.text, getPropertyNamesFromObjectLiteral(n.initializer));
      } else {
        const hit = findAwaitCallTarget(n.initializer);
        if (hit) {
          recordMethodCall(hit.epId, hit.call, n.name.text);
        }
      }
    } else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isIdentifier(n.left)) {
        const hit = findAwaitCallTarget(n.right);
        if (hit) {
          recordMethodCall(hit.epId, hit.call, n.left.text);
        }
      }
    } else if (ts.isCallExpression(n)) {
      const direct = findAwaitCallTarget(n);
      if (direct) {
        recordMethodCall(direct.epId, direct.call);
      }

      const calleeText = n.expression.getText();
      if (
        calleeText === 'assertDatabaseErrorContract' ||
        calleeText === 'assertStrictDatabaseErrorContract'
      ) {
        const firstArg = n.arguments[0];
        const statusArg = n.arguments[1];
        let epId: string | undefined;
        if (firstArg) {
          if (ts.isIdentifier(firstArg)) {
            epId = varToEndpoint.get(firstArg.text);
          } else {
            const nested = findAwaitCallTarget(firstArg);
            if (nested) epId = nested.epId;
          }
        }
        if (epId && statusArg && ts.isNumericLiteral(statusArg)) {
          callsByEndpoint.get(epId)!.statuses.add(Number(statusArg.text));
        }
      } else if (
        ts.isPropertyAccessExpression(n.expression) &&
        n.expression.name.text === 'toBe' &&
        ts.isCallExpression(n.expression.expression) &&
        n.expression.expression.expression.getText() === 'expect'
      ) {
        const expectArg = n.expression.expression.arguments[0];
        const statusArg = n.arguments[0];
        if (
          expectArg &&
          ts.isPropertyAccessExpression(expectArg) &&
          expectArg.name.text === 'status' &&
          ts.isIdentifier(expectArg.expression) &&
          statusArg &&
          ts.isNumericLiteral(statusArg)
        ) {
          const epId = varToEndpoint.get(expectArg.expression.text);
          if (epId) {
            callsByEndpoint.get(epId)!.statuses.add(Number(statusArg.text));
          }
        }
      } else if (
        ts.isPropertyAccessExpression(n.expression) &&
        n.expression.name.text === 'toContain' &&
        ts.isCallExpression(n.expression.expression) &&
        n.expression.expression.expression.getText() === 'expect'
      ) {
        const arrArg = n.expression.expression.arguments[0];
        const statusProp = n.arguments[0];
        if (
          arrArg &&
          ts.isArrayLiteralExpression(arrArg) &&
          statusProp &&
          ts.isPropertyAccessExpression(statusProp) &&
          statusProp.name.text === 'status' &&
          ts.isIdentifier(statusProp.expression)
        ) {
          const epId = varToEndpoint.get(statusProp.expression.text);
          if (epId) {
            for (const el of arrArg.elements) {
              if (ts.isNumericLiteral(el)) {
                callsByEndpoint.get(epId)!.statuses.add(Number(el.text));
              }
            }
          }
        }
      }
    }

    ts.forEachChild(n, visit);
  }

  visit(node);
  return callsByEndpoint;
}

export function computeDatabasesCoverage(baselineOnly = false, includeConditional = false) {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8')) as Catalog;
  const endpointByMethod = new Map(catalog.endpoints.map((e) => [e.methodName, e]));
  const csvRows = readCsvRows();

  const metricsMap = new Map<string, EndpointMetrics>();
  for (const ep of catalog.endpoints) {
    const matrixByStatus: Record<number, MatrixCell> = {};
    for (const s of catalog.matrixStatusCodes) {
      matrixByStatus[s] = {
        smoke: false,
        functional: false,
        boundary: false,
        e2e: false,
        score: 0,
      };
    }
    metricsMap.set(ep.id, {
      id: ep.id,
      methodName: ep.methodName,
      testCount: 0,
      exercisedStatusCodes: [],
      missingTestableStatusCodes: [],
      exercisedParameters: [],
      missingParameters: [],
      matrixByStatus,
      matrixEndpointPct: 0,
    });
  }

  const statusSetMap = new Map<string, Set<number>>(
    catalog.endpoints.map((e) => [e.id, new Set()])
  );
  const paramSetMap = new Map<string, Set<string>>(catalog.endpoints.map((e) => [e.id, new Set()]));

  const files = ALL_SCENARIO_FILES.filter((f) => !(baselineOnly && LAB06_ADDED_FILES.has(f)));

  for (const relPath of files) {
    const absPath = path.resolve(process.cwd(), relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    const sourceFile = ts.createSourceFile(absPath, content, ts.ScriptTarget.Latest, true);

    function walk(node: ts.Node) {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        const isPlainIt = ts.isIdentifier(callee) && callee.text === 'it';
        const isSkipIfIt =
          ts.isCallExpression(callee) &&
          ts.isPropertyAccessExpression(callee.expression) &&
          callee.expression.expression.getText() === 'it' &&
          callee.expression.name.text === 'skipIf';

        if ((isPlainIt || (isSkipIfIt && includeConditional)) && node.arguments.length >= 2) {
          const titleNode = node.arguments[0];
          const fnNode = node.arguments[node.arguments.length - 1];

          if (relPath.endsWith('databases.data-driven.test.ts')) {
            const m = metricsMap.get('GET /v1/databases/{database_id}')!;
            for (const row of csvRows) {
              m.testCount += 1;
              statusSetMap.get(m.id)!.add(row.expected_status_code);
              paramSetMap.get(m.id)!.add('database_id');
              paramSetMap.get(m.id)!.add('Notion-Version');
              const cell = m.matrixByStatus[row.expected_status_code];
              if (cell) {
                if (row.category === 'boundary_value') cell.boundary = true;
                else cell.functional = true;
              }
            }
            return;
          }

          if (ts.isStringLiteral(titleNode) && ts.isArrowFunction(fnNode)) {
            const title = titleNode.text;
            const flags = detectFlags(title);
            const calls = extractApiCallInfo(fnNode, endpointByMethod, catalog);

            for (const [epId, info] of calls.entries()) {
              if (info.statuses.size === 0 && info.params.size === 0) continue;
              const m = metricsMap.get(epId)!;
              m.testCount += 1;

              for (const s of info.statuses) {
                statusSetMap.get(epId)!.add(s);
                const cell = m.matrixByStatus[s];
                if (cell) {
                  if (flags.isSmoke) cell.smoke = true;
                  if (flags.isFunctional) cell.functional = true;
                  if (flags.isBoundary) cell.boundary = true;
                  if (flags.isE2E) cell.e2e = true;
                }
              }
              for (const p of info.params) {
                paramSetMap.get(epId)!.add(p);
              }
            }
          }
        }
      }
      ts.forEachChild(node, walk);
    }

    walk(sourceFile);
  }

  let coveredEndpoints = 0;
  let totalTestableCodes = 0;
  let exercisedTestableCodes = 0;
  let totalAllDocCodes = 0;
  let exercisedAllDocCodes = 0;
  let totalParams = 0;
  let exercisedParams = 0;
  let sumMatrixPct = 0;

  const endpointsOut: EndpointMetrics[] = [];

  for (const ep of catalog.endpoints) {
    const m = metricsMap.get(ep.id)!;
    const exercisedStatuses = Array.from(statusSetMap.get(ep.id)!).sort((a, b) => a - b);
    const exercisedParamList = Array.from(paramSetMap.get(ep.id)!);

    m.exercisedStatusCodes = exercisedStatuses;
    m.missingTestableStatusCodes = ep.testableStatusCodes.filter(
      (s) => !exercisedStatuses.includes(s)
    );
    m.exercisedParameters = ep.parameters.filter((p) => exercisedParamList.includes(p));
    m.missingParameters = ep.parameters.filter((p) => !exercisedParamList.includes(p));

    if (m.testCount > 0) coveredEndpoints += 1;

    totalTestableCodes += ep.testableStatusCodes.length;
    exercisedTestableCodes += ep.testableStatusCodes.filter((s) =>
      exercisedStatuses.includes(s)
    ).length;

    totalAllDocCodes += catalog.allDocumentedStatusCodes.length;
    exercisedAllDocCodes += exercisedStatuses.filter((s) =>
      catalog.allDocumentedStatusCodes.includes(s)
    ).length;

    totalParams += ep.parameters.length;
    exercisedParams += m.exercisedParameters.length;

    let rowSum = 0;
    for (const s of catalog.matrixStatusCodes) {
      const c = m.matrixByStatus[s];
      c.score =
        (c.smoke ? 20 : 0) + (c.functional ? 30 : 0) + (c.boundary ? 10 : 0) + (c.e2e ? 40 : 0);
      rowSum += c.score;
    }
    m.matrixEndpointPct = Number((rowSum / catalog.matrixStatusCodes.length).toFixed(1));
    sumMatrixPct += m.matrixEndpointPct;
    endpointsOut.push(m);
  }

  const endpointPct = Number(((coveredEndpoints / catalog.endpoints.length) * 100).toFixed(1));
  const statusTestablePct = Number(
    ((exercisedTestableCodes / totalTestableCodes) * 100).toFixed(1)
  );
  const statusAllPct = Number(((exercisedAllDocCodes / totalAllDocCodes) * 100).toFixed(1));
  const parameterPct = Number(((exercisedParams / totalParams) * 100).toFixed(1));
  const weightedPct = Number(
    (0.4 * endpointPct + 0.35 * statusTestablePct + 0.25 * parameterPct).toFixed(1)
  );
  const matrixTotalPct = Number((sumMatrixPct / catalog.endpoints.length).toFixed(1));

  return {
    mode: baselineOnly ? 'baseline' : includeConditional ? 'with-conditional' : 'executed-live',
    module: catalog.module,
    owner: catalog.owner,
    summary: {
      coveredEndpoints,
      totalEndpoints: catalog.endpoints.length,
      endpointPct,
      exercisedTestableCodes,
      totalTestableCodes,
      statusTestablePct,
      exercisedAllDocCodes,
      totalAllDocCodes,
      statusAllPct,
      exercisedParams,
      totalParams,
      parameterPct,
      weightedPct,
      matrixTotalPct,
    },
    endpoints: endpointsOut,
  };
}

const args = process.argv.slice(2);
const baselineOnly = args.includes('--baseline');
const includeConditional = args.includes('--include-conditional');
const asJson = args.includes('--json');

const report = computeDatabasesCoverage(baselineOnly, includeConditional);
if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`\n=== ${report.module} API Coverage (${report.mode.toUpperCase()}) ===`);
  console.log(
    `Endpoints: ${report.summary.coveredEndpoints}/${report.summary.totalEndpoints} (${report.summary.endpointPct}%)`
  );
  console.log(
    `Status codes (testable): ${report.summary.exercisedTestableCodes}/${report.summary.totalTestableCodes} (${report.summary.statusTestablePct}%) | all doc: ${report.summary.exercisedAllDocCodes}/${report.summary.totalAllDocCodes} (${report.summary.statusAllPct}%)`
  );
  console.log(
    `Parameters: ${report.summary.exercisedParams}/${report.summary.totalParams} (${report.summary.parameterPct}%)`
  );
  console.log(`Weighted Total (40/35/25): ${report.summary.weightedPct}%`);
  console.log(`Class Matrix Average: ${report.summary.matrixTotalPct}%\n`);

  for (const ep of report.endpoints) {
    console.log(
      `- ${ep.id}: tests=${ep.testCount}, codes=[${ep.exercisedStatusCodes.join(',')}], missingCodes=[${ep.missingTestableStatusCodes.join(',')}], params=${ep.exercisedParameters.length}/${ep.exercisedParameters.length + ep.missingParameters.length} (missing=[${ep.missingParameters.join(',')}]), matrix=${ep.matrixEndpointPct}%`
    );
  }
}
