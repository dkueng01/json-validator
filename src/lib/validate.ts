import { equalJson, formatPath, getAt, isObject, jsonType, parsePath, type JsonValue, type Path } from "./json-data";
import { describeComparison, describeRule, type Comparison, type Rule, type RuleSet } from "./rules";

export type Violation = {
  path: string;
  expected: string;
  actual: JsonValue | undefined;
};

export type Report = {
  totalRecords: number | null;
  failedRecords: number;
  appliedRules: number;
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

function matches(value: JsonValue, path: Path, comparison: Comparison) {
  const found = getAt(value, path);
  return found !== undefined && equalJson(found, comparison.equals);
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
      return Array.isArray(value) && value.some((entry) => isObject(entry) && matches(entry, item!, rule.item));
  }
}

export function validateData(root: JsonValue, ruleSet: RuleSet, arrayPath: Path): Report {
  const report: Report = { totalRecords: null, failedRecords: 0, appliedRules: 0, violations: [] };
  const rules = ruleSet.rules.map(compile);
  const recordRules = rules.filter(({ rule }) => rule.scope === "record");

  function check(value: JsonValue, base: Path, compiled: CompiledRule) {
    const { rule, field, when, expected } = compiled;
    if (rule.when && when && !matches(value, when, rule.when)) return;

    const actual = getAt(value, field);
    if (actual === undefined && rule.check !== "required" && !rule.required) return;
    report.appliedRules++;
    if (actual === undefined || !passes(actual, compiled)) {
      report.violations.push({ path: formatPath([...base, ...field]), expected, actual });
    }
  }

  for (const compiled of rules) {
    if (compiled.rule.scope === "document") check(root, [], compiled);
  }
  if (!recordRules.length) return report;

  const records = getAt(root, arrayPath);
  if (!Array.isArray(records)) {
    report.violations.push({ path: formatPath(arrayPath), expected: "Array mit Datensätzen", actual: records });
    return report;
  }

  report.totalRecords = records.length;
  for (const [index, record] of records.entries()) {
    const path = [...arrayPath, index];
    const before = report.violations.length;

    if (isObject(record)) {
      for (const compiled of recordRules) check(record, path, compiled);
    } else {
      report.violations.push({ path: formatPath(path), expected: "JSON-Objekt", actual: record });
    }

    if (report.violations.length > before) report.failedRecords++;
  }

  return report;
}
