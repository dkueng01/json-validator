import { equalJson, formatPath, getAt, isObject, jsonType, parsePath, type JsonValue, type Path } from "./json-data";
import { describeComparison, describeRule, isRecordRule, type Comparison, type CountRule, type Rule, type RuleSet } from "./rules";

type FieldViolation = {
  kind: "field";
  path: string;
  expected: string;
  actual: JsonValue | undefined;
  recordIndex?: number;
};

export type CountResult = {
  kind: "count";
  path: string;
  match: Comparison;
  group?: Comparison;
  expected: number;
  actual: number;
};

export type Violation = FieldViolation | CountResult;

export type Report = {
  totalRecords: number | null;
  checkedRecords: number;
  failedRecords: number;
  appliedRules: number;
  groups: { filter: Comparison; matchedRecords: number }[];
  counts: CountResult[];
  violations: Violation[];
};

type CompiledRule = {
  rule: Rule;
  field: Path;
  when?: Path;
  item?: Path;
  expected: string;
};

function compile(rule: Rule): CompiledRule {
  return {
    rule,
    field: parsePath(rule.field)!,
    when: rule.when ? parsePath(rule.when.field)! : undefined,
    item: rule.check === "arrayObject" ? parsePath(rule.item.field)! : undefined,
    expected: describeRule(rule) + (rule.when ? `, wenn ${describeComparison(rule.when)}` : ""),
  };
}

function compileCounts(rules: CountRule[], source: Path, group?: Comparison) {
  return rules.map(({ match, expected }) => {
    const result: CountResult = { kind: "count", path: formatPath(source), match, group, expected, actual: 0 };
    return { field: parsePath(match.field)!, result };
  });
}

function countMatches(record: JsonValue, counts: ReturnType<typeof compileCounts>) {
  for (const { field, result } of counts) {
    if (matches(record, field, result.match.equals)) result.actual++;
  }
}

function matches(value: JsonValue, path: Path, expected: JsonValue) {
  const found = getAt(value, path);
  return found !== undefined && equalJson(found, expected);
}

function passes(value: JsonValue, { rule, item }: CompiledRule) {
  switch (rule.check) {
    case "required":
      return true;
    case "type":
      return jsonType(value) === rule.value;
    case "equals":
      return equalJson(value, rule.value);
    case "oneOf":
      return rule.values.some((allowed) => equalJson(value, allowed));
    case "containsText":
      return typeof value === "string" && value.includes(rule.text);
    case "range":
      return typeof value === "number"
        && Number.isFinite(value)
        && (rule.min === undefined || value >= rule.min)
        && (rule.max === undefined || value <= rule.max);
    case "arrayContains":
      return Array.isArray(value) && value.some((entry) => equalJson(entry, rule.value));
    case "arrayOnly":
      return Array.isArray(value) && value.every((entry) => rule.values.some((allowed) => equalJson(entry, allowed)));
    case "arrayObject":
      return Array.isArray(value) && value.some((entry) => isObject(entry) && matches(entry, item!, rule.item.equals));
  }
}

export function validateData(root: JsonValue, ruleSet: RuleSet, arrayPath: Path): Report {
  const counts = compileCounts(ruleSet.countRules, arrayPath);
  const groups = ruleSet.groups.filter((group) => group.rules.length > 0 || group.countRules.length > 0).map(({ filter, rules, countRules }) => ({
    path: parsePath(filter.field)!,
    rules: rules.map(compile),
    counts: compileCounts(countRules, arrayPath, filter),
    summary: { filter, matchedRecords: 0 },
  }));
  const report: Report = {
    totalRecords: null,
    checkedRecords: 0,
    failedRecords: 0,
    appliedRules: 0,
    groups: groups.map((group) => group.summary),
    counts: [],
    violations: [],
  };
  const rules = ruleSet.rules.map(compile);
  const recordRules = rules.filter(({ rule }) => isRecordRule(rule));

  function check(value: JsonValue, base: Path, compiled: CompiledRule, recordIndex?: number) {
    const { rule, field, when, expected } = compiled;
    if (rule.when && when && !matches(value, when, rule.when.equals)) return;

    const actual = getAt(value, field);
    if (actual === undefined && rule.check !== "required" && !rule.required) return;
    report.appliedRules++;
    if (actual === undefined || !passes(actual, compiled)) {
      report.violations.push({ kind: "field", path: formatPath([...base, ...field]), expected, actual, recordIndex });
    }
  }

  for (const compiled of rules) {
    if (compiled.rule.scope === "document") check(root, [], compiled);
  }
  if (!recordRules.length && !groups.length && !counts.length) return report;

  const records = getAt(root, arrayPath);
  if (!Array.isArray(records)) {
    report.violations.push({ kind: "field", path: formatPath(arrayPath), expected: "Array mit Datensätzen", actual: records });
    return report;
  }

  report.totalRecords = records.length;
  const expectsObjects = recordRules.length > 0 || groups.some((group) => group.rules.length > 0);
  for (const [index, record] of records.entries()) {
    const path = [...arrayPath, index];
    const before = report.violations.length;
    const appliedBefore = report.appliedRules;

    const object = isObject(record);
    if (object) {
      for (const compiled of recordRules) check(record, path, compiled, index);
    } else if (expectsObjects) {
      report.violations.push({ kind: "field", path: formatPath(path), expected: "JSON-Objekt", actual: record, recordIndex: index });
    }

    countMatches(record, counts);
    let counted = counts.length > 0;
    for (const { path: filterPath, rules, counts, summary } of groups) {
      if (!matches(record, filterPath, summary.filter.equals)) continue;
      summary.matchedRecords++;
      countMatches(record, counts);
      counted ||= counts.length > 0;
      if (object) {
        for (const compiled of rules) check(record, path, compiled, index);
      }
    }

    if (report.violations.length > before) report.failedRecords++;
    if (counted || report.appliedRules > appliedBefore || report.violations.length > before) report.checkedRecords++;
  }

  for (const { result } of [...counts, ...groups.flatMap((group) => group.counts)]) {
    report.counts.push(result);
    report.appliedRules++;
    if (result.actual !== result.expected) report.violations.push(result);
  }

  return report;
}
