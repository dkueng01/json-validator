import { getAt, type JsonValue, type Path } from "./json-data";
import type { Report, Violation } from "./validate";

export type ReportRun = { report: Report; records: JsonValue[]; ruleSetName: string; arrayPath: string };

export function identificationValue(violation: Violation, records: JsonValue[], path: Path | null) {
  if (!path || violation.kind !== "field" || violation.recordIndex === undefined) return undefined;
  const record = records[violation.recordIndex];
  return record === undefined ? undefined : getAt(record, path);
}

export function exportReport({ report, records, ruleSetName, arrayPath }: ReportRun, identificationField: string, identificationPath: Path | null) {
  return {
    version: 1,
    ruleSet: ruleSetName,
    arrayPath,
    identificationField: identificationPath ? identificationField.trim() : null,
    summary: {
      totalRecords: report.totalRecords,
      checkedRecords: report.checkedRecords,
      failedRecords: report.failedRecords,
      violationCount: report.violations.length,
    },
    violations: report.violations.map((violation) => {
      if (violation.kind === "count") return violation;
      const { recordIndex, actual } = violation;
      const identification = identificationValue(violation, records, identificationPath);
      return {
        ...violation,
        actual: actual ?? null,
        actualMissing: actual === undefined,
        identification: identificationPath && recordIndex !== undefined
          ? { value: identification ?? null, missing: identification === undefined }
          : undefined,
      };
    }),
  };
}
