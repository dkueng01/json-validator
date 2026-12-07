import { displayValue, isJsonValue, isObject, JSON_TYPES, parseJson, parsePath, type JsonType, type JsonValue } from "./json-data";

export const CHECK_LABELS = {
  required: "Feld vorhanden",
  type: "JSON-Typ",
  equals: "Exakter Wert",
  oneOf: "Erlaubte Werte",
  containsText: "Text enthält",
  range: "Zahlengrenze",
  arrayContains: "Array enthält Wert",
  arrayOnly: "Array enthält nur erlaubte Werte",
  arrayObject: "Array enthält passendes Objekt",
} as const;

export type Check = keyof typeof CHECK_LABELS;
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
  | { check: "oneOf" | "arrayOnly"; values: JsonValue[] }
  | { check: "containsText"; text: string }
  | { check: "range"; min?: number; max?: number }
  | { check: "arrayObject"; item: Comparison }
);

export type RecordRule = Rule & { scope: "record" };
export type CountRule = { match: Comparison; expected: number };
export type RuleGroup = { filter: Comparison; rules: RecordRule[]; countRules: CountRule[] };
export type RuleSet = { version: 2; name: string; arrayPath: string; rules: Rule[]; groups: RuleGroup[]; countRules: CountRule[] };

export const EMPTY_RULE_SET: RuleSet = {
  version: 2,
  name: "Neuer Regelsatz",
  arrayPath: "$",
  rules: [],
  groups: [],
  countRules: [],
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

export function isCountRule(value: unknown): value is CountRule {
  return isObject(value) && isComparison(value.match) && typeof value.expected === "number"
    && Number.isSafeInteger(value.expected) && value.expected >= 0;
}

function isCountRuleList(value: unknown): value is CountRule[] {
  return Array.isArray(value) && value.every(isCountRule);
}

function isRuleGroup(value: unknown): value is Omit<RuleGroup, "countRules"> & { countRules?: CountRule[] } {
  return isObject(value) && isComparison(value.filter) && Array.isArray(value.rules)
    && value.rules.every((rule) => isRule(rule) && isRecordRule(rule))
    && (value.countRules === undefined || isCountRuleList(value.countRules));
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
      return typeof value.value === "string" && Object.hasOwn(JSON_TYPES, value.value);
    case "equals":
    case "arrayContains":
      return isJsonValue(value.value);
    case "oneOf":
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

export function importRuleSet(input: string): { ok: true; value: RuleSet } | { ok: false; error: string } {
  const parsed = parseJson(input);
  if (!parsed.ok || !isObject(parsed.value)) {
    return { ok: false, error: "Die Datei enthält keinen gültigen JSON-Regelsatz." };
  }

  const { version, name, arrayPath, rules, groups, countRules } = parsed.value;
  if (version !== 1 && version !== 2) return { ok: false, error: "Die Regeldatei braucht die Formatversion 1 oder 2." };
  if (typeof name !== "string" || !name.trim() || !isField(arrayPath) || !Array.isArray(rules)) {
    return { ok: false, error: "Die Regeldatei braucht einen Namen, einen gültigen Array-Pfad und eine Regelliste." };
  }

  const validated: Rule[] = [];
  for (const [index, rule] of rules.entries()) {
    if (!isRule(rule)) return { ok: false, error: `Regel ${index + 1} enthält einen ungültigen Pfad, Operator oder Wert.` };
    validated.push(rule);
  }

  const validatedGroups: RuleGroup[] = [];
  let validatedCounts: CountRule[] = [];
  if (version === 2) {
    if (!Array.isArray(groups)) return { ok: false, error: "Die Regeldatei braucht eine Liste der Regelgruppen." };
    if (countRules !== undefined) {
      if (!isCountRuleList(countRules)) return { ok: false, error: "Die Regeldatei enthält eine ungültige Anzahlprüfung." };
      validatedCounts = countRules;
    }
    for (const [index, group] of groups.entries()) {
      if (!isRuleGroup(group)) return { ok: false, error: `Regelgruppe ${index + 1} enthält einen ungültigen Filter oder eine ungültige Regel.` };
      validatedGroups.push({ ...group, countRules: group.countRules ?? [] });
    }
  }

  return { ok: true, value: { version: 2, name: name.trim(), arrayPath: arrayPath.trim(), rules: validated, groups: validatedGroups, countRules: validatedCounts } };
}

export function describeComparison({ field, equals }: Comparison) {
  return `${field} = ${displayValue(equals)}`;
}

export function describeRule(rule: Rule): string {
  switch (rule.check) {
    case "required":
      return "Pflichtfeld";
    case "type":
      return `Typ ${JSON_TYPES[rule.value]}`;
    case "equals":
      return `Exakt ${displayValue(rule.value)}`;
    case "oneOf":
      return `Einer von ${rule.values.map(displayValue).join(", ")}`;
    case "containsText":
      return `Text enthält ${displayValue(rule.text)}`;
    case "range":
      if (rule.min === undefined) return `Zahl ≤ ${rule.max}`;
      if (rule.max === undefined) return `Zahl ≥ ${rule.min}`;
      return `Zahl von ${rule.min} bis ${rule.max}`;
    case "arrayContains":
      return `Array enthält ${displayValue(rule.value)}`;
    case "arrayOnly":
      return `Array enthält nur ${rule.values.map(displayValue).join(", ")}`;
    case "arrayObject":
      return `Array enthält ein Objekt mit ${describeComparison(rule.item)}`;
  }
}
