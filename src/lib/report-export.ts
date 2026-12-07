import { jsonType, type JsonType, type JsonValue } from "./json-data";
import { getIdentifications, type IdentificationField, type ReportRun } from "./report";
import type { Rule } from "./rules";
import type { Violation } from "./validate";

type Guidance = {
  expectedValues?: JsonValue[];
  requirement?: string;
  issue: string;
  howToFix: string;
};

type ExportIssue = Guidance & {
  field: string;
  actualValue: JsonValue;
  actualValueMissing?: true;
};

type ExportItem = {
  identification?: Record<string, JsonValue>;
  recordNumber?: number;
  issues: ExportIssue[];
};

const VALUE_TYPES: Record<JsonType, string> = {
  string: "text",
  number: "a number",
  boolean: "true or false",
  object: "a set of named fields",
  array: "a list",
  null: "an explicitly empty value (null)",
};

function fieldName(field: string, rootName: string) {
  const name = field.trim();
  if (name === "$") return rootName;
  if (name.startsWith("$.")) return name.slice(2);
  if (name.startsWith("$[")) return name.slice(1);
  return name;
}

function allowedValueGuidance(values: JsonValue[], actual: JsonValue | undefined, exact: boolean): Guidance {
  const numericMatch = typeof actual === "string"
    ? values.find((value) => typeof value === "number" && String(value) === actual.trim())
    : undefined;
  if (numericMatch !== undefined) {
    return {
      expectedValues: values,
      issue: "The current value is stored as text.",
      howToFix: `Enter ${numericMatch} as a number.`,
    };
  }
  if (typeof actual === "number" && values.includes(String(actual))) {
    return {
      expectedValues: values,
      issue: "The current value is stored as a number.",
      howToFix: "Enter the value as text.",
    };
  }

  return {
    expectedValues: values,
    requirement: exact && Array.isArray(values[0]) ? "The list must match in content and order." : undefined,
    issue: exact ? "The current value differs from the expected value." : "The current value is outside the allowed options.",
    howToFix: exact ? "Set the field to the expected value." : "Choose one of the expected values.",
  };
}

function ruleGuidance(rule: Rule, actual: JsonValue | undefined): Guidance {
  switch (rule.check) {
    case "required":
      return {
        requirement: "The field must be present.",
        issue: "The field is missing.",
        howToFix: "Add the field with the correct value from the source data.",
      };
    case "equals":
      return allowedValueGuidance([rule.value], actual, true);
    case "oneOf":
      return allowedValueGuidance(rule.values, actual, false);
    case "type": {
      const expected = VALUE_TYPES[rule.value];
      return {
        requirement: `The value must be ${expected}.`,
        issue: actual === undefined ? "The field is missing." : `The current value is ${VALUE_TYPES[jsonType(actual)]}.`,
        howToFix: `Store the correct value as ${expected}.`,
      };
    }
    case "range": {
      const { min, max } = rule;
      const limit = min === undefined ? `at most ${max}` : max === undefined ? `at least ${min}` : `between ${min} and ${max}, inclusive`;
      return {
        requirement: `The value must be a number ${limit}.`,
        issue: typeof actual === "number" ? "The current value is outside the allowed range." : "This field expects a number.",
        howToFix: `Enter a number ${limit}.`,
      };
    }
    case "containsText":
      return {
        requirement: `The text must include ${JSON.stringify(rule.text)}.`,
        issue: typeof actual === "string" ? "The required text is missing from the value." : "This field expects text.",
        howToFix: "Enter text that includes the required phrase.",
      };
    case "arrayContains":
      return {
        expectedValues: [rule.value],
        requirement: "The list must include the expected value.",
        issue: Array.isArray(actual) ? "The list is missing the expected value." : "This field expects a list.",
        howToFix: "Include the expected value in the list.",
      };
    case "arrayOnly":
      return {
        expectedValues: rule.values,
        requirement: "Every list entry must be one of the expected values.",
        issue: Array.isArray(actual) ? "The list contains entries outside the allowed options." : "This field expects a list.",
        howToFix: "Use only the expected values in the list.",
      };
    case "arrayObject":
      return {
        expectedValues: [rule.item.equals],
        requirement: `At least one list entry must have the expected value in its ${JSON.stringify(rule.item.field)} field.`,
        issue: Array.isArray(actual) ? "The list has no entry with the required field and value." : "This field expects a list.",
        howToFix: `Add or update an entry with the expected value in ${JSON.stringify(rule.item.field)}.`,
      };
  }
}

function exportIssue(violation: Violation): ExportIssue {
  const actual = { actualValue: violation.actual ?? null, actualValueMissing: violation.actual === undefined ? true as const : undefined };
  if (violation.kind === "collection") {
    return {
      field: fieldName(violation.path, "Record list"),
      requirement: "The records must be provided as a list.",
      ...actual,
      issue: violation.actual === undefined ? "The record list is missing." : "The configured location for the records needs a list.",
      howToFix: "Provide the records as a list or select the field that contains the record list.",
    };
  }
  if (violation.kind === "record") {
    return {
      field: "Record",
      requirement: "The item must contain named fields.",
      ...actual,
      issue: "The item has an unexpected structure.",
      howToFix: "Replace this entry with a record containing the expected fields.",
    };
  }
  const { rule } = violation;
  const { expectedValues, requirement, issue, howToFix } = ruleGuidance(rule, violation.actual);
  return {
    field: fieldName(rule.field, rule.scope === "document" ? "Document" : "Record"),
    expectedValues,
    requirement,
    ...actual,
    issue: actual.actualValueMissing ? "The field is missing." : issue,
    howToFix: actual.actualValueMissing && rule.check !== "required" ? `Add the field. ${howToFix}` : howToFix,
  };
}

export function exportReport({ report, records, ruleSetName }: ReportRun, fields: IdentificationField[]) {
  const items = new Map<number, ExportItem>();
  const documentIssues: ExportIssue[] = [];

  for (const violation of report.violations) {
    const issue = exportIssue(violation);
    const index = violation.recordIndex;
    if (index === undefined) {
      documentIssues.push(issue);
      continue;
    }

    let item = items.get(index);
    if (!item) {
      const identifiers = getIdentifications(violation, records, fields) ?? [];
      const hasIdentifier = identifiers.some(({ value }) => value !== null && value !== "");
      item = {
        identification: identifiers.length ? Object.fromEntries(identifiers.map(({ field, value }) => [field, value])) : undefined,
        recordNumber: hasIdentifier ? undefined : index + 1,
        issues: [],
      };
      items.set(index, item);
    }
    item.issues.push(issue);
  }

  return {
    version: 2,
    reportName: ruleSetName,
    summary: {
      itemsChecked: report.totalRecords === null ? undefined : report.checkedRecords,
      itemsWithIssues: report.totalRecords === null ? undefined : report.failedRecords,
      totalIssues: report.violations.length,
    },
    items: [...items.values()],
    documentIssues: documentIssues.length ? documentIssues : undefined,
  };
}

function csvCell(value: string | number) {
  // Neutralize text cells that spreadsheet applications could evaluate as formulas.
  const text = typeof value === "string" && /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u.test(value) ? `'${value}` : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function reportToCsv(report: ReturnType<typeof exportReport>, fields: IdentificationField[]) {
  const names = [...new Set(fields.map(({ field }) => field))];
  const issues = [
    ...report.items.flatMap((item) => item.issues.map((issue) => ({ item, issue }))),
    ...(report.documentIssues ?? []).map((issue) => ({ item: undefined, issue })),
  ];
  const showRecordNumber = report.items.some(({ recordNumber }) => recordNumber !== undefined);
  const showScope = Boolean(report.documentIssues?.length);
  const showRequirement = issues.some(({ issue }) => issue.requirement);
  const headings = [
    ...names.map((name) => `Identifier (${name})`),
    ...(showRecordNumber ? ["Record number"] : []),
    ...(showScope ? ["Scope"] : []),
    "Field",
    "Expected values",
    ...(showRequirement ? ["Requirement"] : []),
    "Actual value",
    "Issue",
    "How to fix",
  ];

  const rows = issues.map(({ item, issue }) => [
    ...names.map((name) => {
      const value = item?.identification?.[name];
      if (value == null) return "";
      if (typeof value === "string" || typeof value === "number") return value;
      return JSON.stringify(value);
    }),
    ...(showRecordNumber ? [item?.recordNumber ?? ""] : []),
    ...(showScope ? [item ? "Record" : "Document"] : []),
    issue.field,
    issue.expectedValues ? `[${issue.expectedValues.map((value) => JSON.stringify(value)).join(", ")}]` : "",
    ...(showRequirement ? [issue.requirement ?? ""] : []),
    issue.actualValueMissing ? "Missing" : typeof issue.actualValue === "number" ? issue.actualValue : JSON.stringify(issue.actualValue),
    issue.issue,
    issue.howToFix,
  ]);

  return "\uFEFF" + [headings, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
