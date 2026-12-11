import { displayValue, isJsonValue, isObject, JSON_TYPES, parseJson, parsePath, type JsonType, type JsonValue } from "./json-data";

import type { ValidatorMessages } from "./messages";

export type Check = Rule["check"];
export type Comparison = { field: string; equals: JsonValue };
export type RuleScope = "document" | "record";

export type Rule = {
  scope: RuleScope;
  field: string;
  required?: boolean;
  when?: Comparison;
} & (
  | { check: "required" }
  | { check: "type"; value: JsonType }
  | { check: "equals" | "arrayContains"; value: JsonValue }
  | { check: "oneOf"; values: JsonValue[]; reportMissingValues?: boolean }
  | { check: "arrayOnly"; values: JsonValue[] }
  | { check: "containsText"; text: string }
  | { check: "range"; min?: number; max?: number }
  | { check: "arrayObject"; item: Comparison }
);

export type RecordRule = Rule & { scope: "record" };
export type RuleGroup = { filter: Comparison; rules: RecordRule[] };
export type RuleSet = { version: 2; name: string; arrayPath: string; rules: Rule[]; groups: RuleGroup[] };

export const EMPTY_RULE_SET: RuleSet = {
  version: 2,
  name: "Neuer Regelsatz",
  arrayPath: "$",
  rules: [],
  groups: [],
};

function isField(value: unknown): value is string {
  return typeof value === "string" && parsePath(value) !== null;
}

function isComparison(value: unknown): value is Comparison {
  return isObject(value) && isField(value.field) && isJsonValue(value.equals);
}

export function isRecordRule(rule: Rule): rule is RecordRule {
  return rule.scope === "record";
}

function isRuleGroup(value: unknown): value is RuleGroup {
  return isObject(value) && isComparison(value.filter) && Array.isArray(value.rules)
    && value.rules.every((rule) => isRule(rule) && isRecordRule(rule));
}

export function asGroupFilter(rule: Rule): Comparison | undefined {
  if (!isRecordRule(rule) || rule.when || !rule.required) return;
  if (rule.check === "equals") return { field: rule.field, equals: rule.value };
  if (rule.check === "oneOf" && rule.values.length === 1) return { field: rule.field, equals: rule.values[0] };
}

function isBound(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isRule(value: unknown): value is Rule {
  if (
    !isObject(value) ||
    (value.scope !== "document" && value.scope !== "record") ||
    !isField(value.field) ||
    (value.required !== undefined && typeof value.required !== "boolean") ||
    (value.when !== undefined && !isComparison(value.when))
  ) return false;

  switch (value.check) {
    case "required":
      return true;
    case "type":
      return JSON_TYPES.some((type) => type === value.value);
    case "equals":
    case "arrayContains":
      return isJsonValue(value.value);
    case "oneOf":
      if (value.reportMissingValues !== undefined &&
        (value.scope !== "record" || typeof value.reportMissingValues !== "boolean")) return false;
      return Array.isArray(value.values) && value.values.length > 0 && value.values.every(isJsonValue);
    case "arrayOnly":
      return Array.isArray(value.values) && value.values.length > 0 && value.values.every(isJsonValue);
    case "containsText":
      return typeof value.text === "string" && value.text.length > 0;
    case "range": {
      const { min, max } = value;
      return (isBound(min) || isBound(max))
        && (min === undefined || isBound(min))
        && (max === undefined || isBound(max))
        && (min === undefined || max === undefined || min <= max);
    }
    case "arrayObject":
      return isComparison(value.item);
    default:
      return false;
  }
}

type RuleImportError =
  | { key: "invalidRuleJson" | "invalidRuleVersion" | "invalidRuleSet" | "missingGroupList" }
  | { key: "invalidRule" | "invalidGroup"; index: number };

export function importRuleSet(input: string): { ok: true; value: RuleSet } | { ok: false; error: RuleImportError } {
  const parsed = parseJson(input);
  if (!parsed.ok || !isObject(parsed.value)) {
    return { ok: false, error: { key: "invalidRuleJson" } };
  }

  const { version, name, arrayPath, rules, groups } = parsed.value;
  if (version !== 1 && version !== 2) return { ok: false, error: { key: "invalidRuleVersion" } };
  if (typeof name !== "string" || !name.trim() || !isField(arrayPath) || !Array.isArray(rules)) {
    return { ok: false, error: { key: "invalidRuleSet" } };
  }

  const validated: Rule[] = [];
  for (const [index, rule] of rules.entries()) {
    if (!isRule(rule)) return { ok: false, error: { key: "invalidRule", index: index + 1 } };
    validated.push(rule);
  }

  const validatedGroups: RuleGroup[] = [];
  if (version === 2) {
    if (!Array.isArray(groups)) return { ok: false, error: { key: "missingGroupList" } };
    for (const [index, group] of groups.entries()) {
      if (!isRuleGroup(group)) return { ok: false, error: { key: "invalidGroup", index: index + 1 } };
      validatedGroups.push({ filter: group.filter, rules: group.rules });
    }
  }

  return { ok: true, value: { version: 2, name: name.trim(), arrayPath: arrayPath.trim(), rules: validated, groups: validatedGroups } };
}

export function describeComparison({ field, equals }: Comparison, messages: ValidatorMessages) {
  return `${field} = ${displayValue(equals, messages)}`;
}

export function describeRule(rule: Rule, messages: ValidatorMessages): string {
  const display = (value: JsonValue) => displayValue(value, messages);
  switch (rule.check) {
    case "required":
      return messages.ruleRequired;
    case "type":
      return messages.typeRule(messages.jsonTypes[rule.value]);
    case "equals":
      return messages.equalsRule(display(rule.value));
    case "oneOf":
      return messages.oneOfRule(rule.values.map(display).join(", "));
    case "containsText":
      return messages.containsRule(display(rule.text));
    case "range":
      if (rule.min === undefined) return messages.maxRule(rule.max!);
      if (rule.max === undefined) return messages.minRule(rule.min);
      return messages.rangeRule(rule.min, rule.max);
    case "arrayContains":
      return messages.arrayContainsRule(display(rule.value));
    case "arrayOnly":
      return messages.arrayOnlyRule(rule.values.map(display).join(", "));
    case "arrayObject":
      return messages.arrayObjectRule(describeComparison(rule.item, messages));
  }
}
