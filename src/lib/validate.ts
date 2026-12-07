import { equalJson, formatPath, getAt, isObject, jsonType, parsePath, type JsonValue, type Path } from "./json-data";
import { describeComparison, describeRule, isRecordRule, type Comparison, type Rule, type RuleSet } from "./rules";

export type Violation = {
  path: string;
  expected: string;
  actual: JsonValue | undefined;
  recordIndex?: number;
} & (
  | { kind: "field"; rule: Rule }
  | { kind: "collection" }
  | { kind: "record" }
);

export type Report = {
  totalRecords: number | null;
  checkedRecords: number;
  failedRecords: number;
  appliedRules: number;
  groups: { filter: Comparison; matchedRecords: number }[];
  violations: Violation[];
  missingValueNotices: {
    field: string;
    values: JsonValue[];
    group?: Comparison;
    when?: Comparison;
  }[];
};

type CompiledRule = {
  rule: Rule;
  field: Path;
  when?: Path;
  item?: Path;
  expected: string;
  coverage?: { values: JsonValue[]; seen: Set<number> };
};

function compile(rule: Rule): CompiledRule {
  const coverage = rule.scope === "record" && rule.check === "oneOf" && rule.reportMissingValues
    ? {
      values: rule.values.filter((value, index, values) => values.findIndex((other) => equalJson(value, other)) === index),
      seen: new Set<number>(),
    }
    : undefined;
  return {
    rule,
    field: parsePath(rule.field)!,
    when: rule.when ? parsePath(rule.when.field)! : undefined,
    item: rule.check === "arrayObject" ? parsePath(rule.item.field)! : undefined,
    expected: describeRule(rule) + (rule.when ? `, wenn ${describeComparison(rule.when)}` : ""),
    coverage,
  };
}

function matches(value: JsonValue, path: Path, expected: JsonValue) {
  const found = getAt(value, path);
  return found !== undefined && equalJson(found, expected);
}

function passes(value: JsonValue, { rule, item, coverage }: CompiledRule) {
  switch (rule.check) {
    case "required":
      return true;
    case "type":
      return jsonType(value) === rule.value;
    case "equals":
      return equalJson(value, rule.value);
    case "oneOf": {
      const options = coverage?.values ?? rule.values;
      const match = options.findIndex((allowed) => equalJson(value, allowed));
      if (match === -1) return false;
      coverage?.seen.add(match);
      return true;
    }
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
  const groups = ruleSet.groups.filter((group) => group.rules.length > 0).map(({ filter, rules }) => ({
    path: parsePath(filter.field)!,
    rules: rules.map(compile),
    summary: { filter, matchedRecords: 0 },
  }));
  const report: Report = {
    totalRecords: null,
    checkedRecords: 0,
    failedRecords: 0,
    appliedRules: 0,
    groups: groups.map((group) => group.summary),
    violations: [],
    missingValueNotices: [],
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
      report.violations.push({ kind: "field", rule, path: formatPath([...base, ...field]), expected, actual, recordIndex });
    }
  }

  for (const compiled of rules) {
    if (compiled.rule.scope === "document") check(root, [], compiled);
  }
  if (!recordRules.length && !groups.length) return report;

  const records = getAt(root, arrayPath);
  if (!Array.isArray(records)) {
    report.violations.push({ kind: "collection", path: formatPath(arrayPath), expected: "Array mit Datensätzen", actual: records });
    return report;
  }

  report.totalRecords = records.length;
  for (const [index, record] of records.entries()) {
    const path = [...arrayPath, index];
    const before = report.violations.length;
    const appliedBefore = report.appliedRules;

    const object = isObject(record);
    if (object) {
      for (const compiled of recordRules) check(record, path, compiled, index);
    } else {
      report.violations.push({ kind: "record", path: formatPath(path), expected: "JSON-Objekt", actual: record, recordIndex: index });
    }

    for (const { path: filterPath, rules, summary } of groups) {
      if (!matches(record, filterPath, summary.filter.equals)) continue;
      summary.matchedRecords++;
      if (object) {
        for (const compiled of rules) check(record, path, compiled, index);
      }
    }

    if (report.violations.length > before) report.failedRecords++;
    if (report.appliedRules > appliedBefore || report.violations.length > before) report.checkedRecords++;
  }

  function collectMissingValues(rules: CompiledRule[], group?: Comparison) {
    for (const { rule, coverage } of rules) {
      if (!coverage) continue;
      const values = coverage.values.filter((_, index) => !coverage.seen.has(index));
      if (values.length) report.missingValueNotices.push({ field: rule.field, values, group, when: rule.when });
    }
  }

  collectMissingValues(recordRules);
  for (const { rules, summary } of groups) collectMissingValues(rules, summary.filter);

  return report;
}
