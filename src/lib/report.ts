import { getAt, type JsonValue, type Path } from "./json-data";
import type { Report, Violation } from "./validate";

export type ReportRun = { report: Report; records: JsonValue[]; ruleSetName: string; arrayPath: string };
export type IdentificationField = { field: string; path: Path };

export function getIdentifications(violation: Violation, records: JsonValue[], fields: IdentificationField[]) {
  if (violation.recordIndex === undefined) return undefined;
  const record = records[violation.recordIndex];
  return fields.map(({ field, path }) => {
    const value = record === undefined ? undefined : getAt(record, path);
    return { field, value: value ?? null, missing: value === undefined };
  });
}
