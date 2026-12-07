import { useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Clock3, Download, Play } from "lucide-react";
import { PaneHeader } from "@/components/validator/PaneHeader";
import { PathField } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { downloadJson, fileSlug } from "@/lib/download-json";
import { displayValue, JSON_TYPES, jsonType, parsePath, suggestPaths, type Path } from "@/lib/json-data";
import { exportReport, identificationValue, type ReportRun } from "@/lib/report";
import { describeComparison } from "@/lib/rules";
import { cn } from "@/lib/utils";

export type Outcome = ReportRun | { error: string };

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat("de");

export function ReportPane({ outcome, stale, onRun, onHide }: {
  outcome: Outcome;
  stale: boolean;
  onRun: () => void;
  onHide: () => void;
}) {
  const [field, setField] = useState<string | undefined>();
  const [exportError, setExportError] = useState<Outcome | null>(null);
  const run = "report" in outcome ? outcome : null;
  const fields = useMemo(() => run ? suggestPaths(run.records, "fields") : [], [run]);
  const defaultField = fields.includes("matnr") ? "matnr" : fields.includes("id") ? "id" : "";
  const identificationField = run?.report.totalRecords != null ? field ?? defaultField : "";
  const identificationPath = parsePath(identificationField);
  const invalid = identificationField.trim() !== "" && !identificationPath;

  function download() {
    if (!run || stale || invalid) return;
    try {
      downloadJson(`${fileSlug(run.ruleSetName, "pruefbericht")}-fehlerliste.json`, exportReport(run, identificationField, identificationPath));
      setExportError(null);
    } catch {
      setExportError(outcome);
    }
  }

  return (
    <section aria-label="Prüfbericht" className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <PaneHeader label="Prüfbericht" onHide={onHide}>
        <Button type="button" size="xs" variant="outline" aria-label="Fehlerliste als JSON herunterladen" onClick={download} disabled={!run || stale || invalid}>
          <Download aria-hidden="true" /> Fehlerliste JSON
        </Button>
        <Button type="button" size="xs" onClick={onRun}><Play aria-hidden="true" /> Prüfen</Button>
      </PaneHeader>
      {stale && (
        <p role="status" className="flex shrink-0 items-center gap-2 border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <Clock3 aria-hidden="true" className="size-3.5" /> Daten oder Regeln wurden geändert. Erneut prüfen.
        </p>
      )}
      {run && run.report.totalRecords !== null && (
        <div className="shrink-0 border-b bg-muted/20 px-3.5 py-2">
          <PathField
            id="report-identification"
            label="Identifikationsfeld"
            options={fields}
            value={identificationField}
            onChange={setField}
            invalid={invalid}
            compact
            placeholder="z. B. matnr, id oder title"
          />
          {invalid && <p id="report-identification-error" className="mt-1 text-xs text-destructive">Gib einen gültigen Feldpfad ein.</p>}
        </div>
      )}
      {exportError === outcome && <p role="alert" className="border-b px-3.5 py-2 text-xs text-destructive">Die Fehlerliste konnte nicht exportiert werden.</p>}
      {"error" in outcome ? (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 p-5 text-center text-sm text-destructive" role={stale ? undefined : "alert"}>
          <CircleAlert aria-hidden="true" className="size-6" />
          <p>{outcome.error}</p>
        </div>
      ) : (
        <ReportContents run={outcome} stale={stale} identificationPath={identificationPath} />
      )}
    </section>
  );
}

function ReportContents({ run, stale, identificationPath }: { run: ReportRun; stale: boolean; identificationPath: Path | null }) {
  const { report, records } = run;
  const [paging, setPaging] = useState({ report, index: 0 });
  const page = paging.report === report ? paging.index : 0;
  const count = report.violations.length;
  const pages = Math.ceil(count / PAGE_SIZE);
  const offset = page * PAGE_SIZE;
  const empty = !count && report.totalRecords === 0 && !report.counts.length;
  const skipped = !count && !report.appliedRules && !empty;
  const passed = !count && !empty && !skipped;
  const StatusIcon = count ? CircleAlert : passed ? CheckCircle2 : ClipboardCheck;
  const label = count ? "Verstöße gefunden" : empty ? "Keine Datensätze" : skipped ? "Keine Regeln angewendet" : "Prüfung bestanden";
  const successfulCounts = report.counts.filter((result) => result.expected === result.actual);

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

      {successfulCounts.length > 0 && (
        <ul aria-label="Erfüllte Anzahlprüfungen" className="max-h-24 shrink-0 divide-y overflow-auto border-b px-3.5 text-xs">
          {successfulCounts.map(({ match, group, actual }, index) => (
            <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-1.5">
              <span className="min-w-0 wrap-anywhere">
                {group && <code className="text-muted-foreground">{describeComparison(group)} · </code>}
                <code>{describeComparison(match)}</code>
              </span>
              <span className="tabular-nums text-muted-foreground">{number.format(actual)} {actual === 1 ? "Datensatz" : "Datensätze"}</span>
            </li>
          ))}
        </ul>
      )}

      {count ? (
        <div role="region" aria-label="Verstöße" tabIndex={0} className="min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-inset">
          <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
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
                const identification = identificationValue(violation, records, identificationPath);
                const label = identification === undefined ? undefined : typeof identification === "string" ? identification : displayValue(identification);
                const found = displayValue(actual);
                return (
                  <tr key={offset + index} className="align-top hover:bg-muted/40">
                    <td className="border-b px-3 py-2.5 font-mono text-xs break-all text-foreground">
                      {violation.kind === "count" && (
                        <>
                          <span className="mb-0.5 block font-medium">{describeComparison(violation.match)}</span>
                          {violation.group && <span className="mb-0.5 block text-muted-foreground">{describeComparison(violation.group)}</span>}
                        </>
                      )}
                      {label !== undefined && <span className="mb-0.5 block font-medium wrap-anywhere">{label}</span>}
                      <span className={cn((label !== undefined || violation.kind === "count") && "text-muted-foreground")}>{path}</span>
                    </td>
                    <td className="border-b px-3 py-2.5 text-xs wrap-anywhere">
                      {typeof expected === "number" ? `${number.format(expected)} ${expected === 1 ? "Datensatz" : "Datensätze"}` : expected}
                    </td>
                    <td className="border-b px-3 py-2.5 text-xs wrap-anywhere">
                      {violation.kind === "count" ? (
                        <span className="font-mono">{number.format(violation.actual)} {violation.actual === 1 ? "Datensatz" : "Datensätze"}</span>
                      ) : actual === undefined ? (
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
        </div>
      ) : (
        <div className="grid flex-1 place-content-center p-5 text-center text-sm text-muted-foreground">
          {empty ? "Das ausgewählte Array ist leer." : skipped ? "Prüfe die Gruppenfilter, zusätzlichen Filter und optionalen Felder." : "Alle angewendeten Regeln wurden erfüllt."}
        </div>
      )}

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
