import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Clock3, Download, Info, Play, Plus, X } from "lucide-react";
import { PaneHeader } from "@/components/validator/PaneHeader";
import { PathField } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { downloadFile, downloadJson, fileSlug } from "@/lib/download-file";
import { displayValue, JSON_TYPES, jsonType, parsePath, suggestPaths } from "@/lib/json-data";
import { getIdentifications, type IdentificationField, type ReportRun } from "@/lib/report";
import { exportReport, reportToCsv } from "@/lib/report-export";
import { describeComparison } from "@/lib/rules";
import { cn } from "@/lib/utils";

export type Outcome = ReportRun | { error: string };

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat("de");
type FieldDraft = { id: number; value: string };

function fieldInputId(id: number) {
  return `report-identification-${id}`;
}

export function ReportPane({ outcome, stale, onRun, onHide }: {
  outcome: Outcome;
  stale: boolean;
  onRun: () => void;
  onHide: () => void;
}) {
  const [drafts, setDrafts] = useState<FieldDraft[]>();
  const [exportError, setExportError] = useState<Outcome | null>(null);
  const nextId = useRef(1);
  const focusField = useRef<number | null>(null);
  const run = "report" in outcome ? outcome : null;
  const fields = useMemo(() => run ? suggestPaths(run.records, "fields") : [], [run]);
  const activeDrafts = drafts ?? [{ id: 0, value: fields.includes("id") ? "id" : "" }];
  const showFields = run?.report.totalRecords != null;
  const rows = showFields ? activeDrafts.map((draft) => {
    const field = draft.value.trim();
    const path = parsePath(field);
    return { ...draft, field, path, invalid: field !== "" && path === null };
  }) : [];
  const identificationFields = rows.flatMap(({ field, path }) => path ? [{ field, path }] : []);
  const invalid = rows.some((row) => row.invalid);

  useEffect(() => {
    if (focusField.current === null) return;
    document.getElementById(fieldInputId(focusField.current))?.focus();
    focusField.current = null;
  }, [drafts]);

  function addField() {
    const id = nextId.current++;
    focusField.current = id;
    setDrafts([...activeDrafts, { id, value: "" }]);
  }

  function removeField(index: number) {
    const next = activeDrafts.filter((_, position) => position !== index);
    focusField.current = next[Math.min(index, next.length - 1)].id;
    setDrafts(next);
  }

  function download(format: "json" | "csv") {
    if (!run || stale || invalid) return;
    try {
      const report = exportReport(run, identificationFields);
      const name = `${fileSlug(run.ruleSetName, "data")}-validation-report`;
      if (format === "json") {
        downloadJson(`${name}.json`, report);
      } else {
        downloadFile(`${name}.csv`, reportToCsv(report, identificationFields), "text/csv;charset=utf-8");
      }
      setExportError(null);
    } catch {
      setExportError(outcome);
    }
  }

  return (
    <section aria-label="Prüfbericht" className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <PaneHeader label="Prüfbericht" onHide={onHide}>
        <Button type="button" size="xs" variant="outline" aria-label="Fehlerliste als JSON herunterladen" title="Fehlerliste als JSON herunterladen" onClick={() => download("json")} disabled={!run || stale || invalid}>
          <Download aria-hidden="true" /> JSON
        </Button>
        <Button type="button" size="xs" variant="outline" aria-label="Fehlerliste als CSV herunterladen" title="Fehlerliste als CSV herunterladen" onClick={() => download("csv")} disabled={!run || stale || invalid}>
          <Download aria-hidden="true" /> CSV
        </Button>
        <Button type="button" size="xs" onClick={onRun}><Play aria-hidden="true" /> Prüfen</Button>
      </PaneHeader>
      {stale && (
        <p role="status" className="flex shrink-0 items-center gap-2 border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <Clock3 aria-hidden="true" className="size-3.5" /> Daten oder Regeln wurden geändert. Erneut prüfen.
        </p>
      )}
      {showFields && (
        <div className="flex shrink-0 flex-wrap items-start gap-x-2 gap-y-1 border-b bg-muted/20 px-3 py-1.5">
          <div className="grid max-h-32 min-w-[min(100%,16rem)] flex-1 gap-1.5 overflow-auto p-0.5">
            {rows.map(({ id, value, invalid }, index) => {
              const inputId = fieldInputId(id);
              const label = rows.length > 1 ? `Identifikationsfeld ${index + 1}` : "Identifikationsfeld";
              return (
                <div key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1">
                  <PathField
                    id={inputId}
                    label={label}
                    options={fields}
                    value={value}
                    onChange={(value) => setDrafts(activeDrafts.map((draft) => draft.id === id ? { id, value } : draft))}
                    invalid={invalid}
                    compact
                    placeholder="z. B. id oder name"
                  />
                  {rows.length > 1 && (
                    <Button type="button" size="icon-sm" variant="ghost" className="text-muted-foreground" aria-label={`${label} entfernen`} onClick={() => removeField(index)}>
                      <X aria-hidden="true" />
                    </Button>
                  )}
                  {invalid && <p id={`${inputId}-error`} className="col-span-full mt-1 text-xs text-destructive">Gib einen gültigen Feldpfad ein.</p>}
                </div>
              );
            })}
          </div>
          <Button type="button" size="xs" variant="outline" className="mt-0.5 h-8" aria-label="Identifikationsfeld hinzufügen" onClick={addField}>
            <Plus aria-hidden="true" /> Feld hinzufügen
          </Button>
        </div>
      )}
      {exportError === outcome && <p role="alert" className="border-b px-3.5 py-2 text-xs text-destructive">Die Fehlerliste konnte nicht exportiert werden.</p>}
      {"error" in outcome ? (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 p-5 text-center text-sm text-destructive" role={stale ? undefined : "alert"}>
          <CircleAlert aria-hidden="true" className="size-6" />
          <p>{outcome.error}</p>
        </div>
      ) : (
        <ReportContents run={outcome} stale={stale} identificationFields={identificationFields} />
      )}
    </section>
  );
}

function ReportContents({ run, stale, identificationFields }: { run: ReportRun; stale: boolean; identificationFields: IdentificationField[] }) {
  const { report, records } = run;
  const [paging, setPaging] = useState({ report, index: 0 });
  const page = paging.report === report ? paging.index : 0;
  const count = report.violations.length;
  const noticeCount = report.missingValueNotices.length;
  const pages = Math.ceil(count / PAGE_SIZE);
  const offset = page * PAGE_SIZE;
  const empty = !count && report.totalRecords === 0;
  const skipped = !count && !report.appliedRules && !empty;
  const passed = !count && !empty && !skipped;
  const StatusIcon = count ? CircleAlert : passed ? CheckCircle2 : ClipboardCheck;
  const label = count ? "Verstöße gefunden" : empty ? "Keine Datensätze" : skipped ? "Keine Regeln angewendet" : "Prüfung bestanden";

  return (
    <>
      <div className="shrink-0 border-b px-3.5 py-3">
        <div className="flex items-center gap-2">
          <StatusIcon aria-hidden="true" className={cn("size-4", stale ? "text-muted-foreground" : count ? "text-destructive" : passed ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")} />
          <p className="text-sm font-semibold" role="status">{label}</p>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
          {report.totalRecords !== null && (
            <>
              <span>{number.format(report.checkedRecords)} von {number.format(report.totalRecords)} Datensätzen geprüft</span>
              <span>{number.format(report.failedRecords)} {report.failedRecords === 1 ? "Datensatz" : "Datensätze"} fehlerhaft</span>
            </>
          )}
          <span>{number.format(count)} {count === 1 ? "Verstoß" : "Verstöße"}</span>
          {noticeCount > 0 && (
            <span className="text-sky-800 dark:text-sky-200">{number.format(noticeCount)} {noticeCount === 1 ? "Hinweis" : "Hinweise"}</span>
          )}
        </p>
      </div>

      {report.totalRecords !== null && report.groups.length > 0 && (
        <ul aria-label="Treffer je Regelgruppe" className="max-h-28 shrink-0 divide-y overflow-auto border-b bg-muted/20 px-3.5 text-xs">
          {report.groups.map(({ filter, matchedRecords }, index) => (
            <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-1.5">
              <code className="min-w-0 wrap-anywhere">{describeComparison(filter)}</code>
              <span className={cn("tabular-nums text-muted-foreground", !matchedRecords && "font-medium text-amber-800 dark:text-amber-200")}>
                {matchedRecords ? `${number.format(matchedRecords)} passende Datensätze` : "Keine passenden Datensätze"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div role="region" aria-label="Prüfergebnisse" tabIndex={count || noticeCount ? 0 : undefined} className="flex min-h-0 flex-1 flex-col overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-inset">
        {noticeCount > 0 && (
          <section aria-label="Fehlende erlaubte Werte" className="shrink-0 border-b bg-sky-50 px-3.5 py-2 dark:bg-sky-950/30">
            <h3 className="flex items-center gap-1.5 text-xs font-medium text-sky-800 dark:text-sky-200">
              <Info aria-hidden="true" className="size-3.5 shrink-0" /> Fehlende erlaubte Werte
            </h3>
            <ul className="mt-1 divide-y">
              {report.missingValueNotices.map(({ field, values, group, when }, index) => (
                <li key={index} className="grid gap-0.5 py-1.5 text-xs wrap-anywhere">
                  <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono">
                    <span className="font-semibold">{field}</span>
                    <span>{values.map(displayValue).join(", ")}</span>
                  </div>
                  {(group || when) && (
                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-muted-foreground">
                      {group && <span>Gruppe <code>{describeComparison(group)}</code></span>}
                      {when && <span>Wenn <code>{describeComparison(when)}</code></span>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {count ? (
          <table aria-label="Verstöße" className="w-full shrink-0 table-fixed border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-[38%] border-b px-3 py-2 font-medium">Fundstelle</th>
                <th scope="col" className="w-[37%] border-b px-3 py-2 font-medium">Erwartet</th>
                <th scope="col" className="border-b px-3 py-2 font-medium">Gefunden</th>
              </tr>
            </thead>
            <tbody>
              {report.violations.slice(offset, offset + PAGE_SIZE).map((violation, index) => {
                const { path, expected, actual } = violation;
                const identifiers = getIdentifications(violation, records, identificationFields) ?? [];
                const found = displayValue(actual);
                return (
                  <tr key={offset + index} className="align-top hover:bg-muted/40">
                    <td className="border-b px-3 py-2.5 font-mono text-xs break-all text-foreground">
                      {identifiers.length > 0 && (
                        <dl className="mb-0.5 grid gap-0.5">
                          {identifiers.map(({ field, value, missing }, index) => (
                            <div key={index} className="flex flex-wrap gap-x-1.5 wrap-anywhere">
                              <dt className="text-muted-foreground">{field}</dt>
                              <dd className={cn("min-w-0 font-medium", missing && "font-normal text-muted-foreground")}>
                                {missing ? "Feld fehlt" : typeof value === "string" && value ? value : displayValue(value)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                      <span className={cn(identifiers.length > 0 && "text-muted-foreground")}>{path}</span>
                    </td>
                    <td className="border-b px-3 py-2.5 text-xs wrap-anywhere">{expected}</td>
                    <td className="border-b px-3 py-2.5 text-xs wrap-anywhere">
                      {actual === undefined ? (
                        <span className="text-destructive">Feld fehlt</span>
                      ) : (
                        <>
                          {found.length > 160 ? (
                            <Collapsible>
                              <CollapsibleTrigger asChild>
                                <Button type="button" variant="ghost" size="xs" className="group h-auto w-full items-start justify-start px-0 text-left font-mono font-normal whitespace-normal has-[>svg]:px-0">
                                  <ChevronRight aria-hidden="true" className="mt-0.5 transition-transform group-data-[state=open]:rotate-90" />
                                  <span className="min-w-0 wrap-anywhere">{found.slice(0, 100)}…</span>
                                </Button>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <pre className="mt-1 max-h-40 overflow-auto rounded bg-muted p-1.5 whitespace-pre-wrap wrap-anywhere">{found}</pre>
                              </CollapsibleContent>
                            </Collapsible>
                          ) : <code className="font-mono">{found}</code>}
                          <span className="mt-0.5 block text-muted-foreground">{JSON_TYPES[jsonType(actual)]}</span>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="grid flex-1 place-content-center p-5 text-center text-sm text-muted-foreground">
            {empty ? "Das ausgewählte Array ist leer." : skipped ? "Prüfe die Gruppenfilter, zusätzlichen Filter und optionalen Felder." : "Alle angewendeten Regeln wurden erfüllt."}
          </div>
        )}
      </div>

      {pages > 1 && (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground">
          <Button type="button" variant="outline" size="icon-xs" onClick={() => setPaging({ report, index: page - 1 })} disabled={page === 0} aria-label="Vorherige Seite"><ChevronLeft aria-hidden="true" /></Button>
          <span>Seite {page + 1} / {pages}</span>
          <Button type="button" variant="outline" size="icon-xs" onClick={() => setPaging({ report, index: page + 1 })} disabled={page + 1 >= pages} aria-label="Nächste Seite"><ChevronRight aria-hidden="true" /></Button>
        </div>
      )}
    </>
  );
}
