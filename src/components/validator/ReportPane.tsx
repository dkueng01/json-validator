import { useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Clock3, Play } from "lucide-react";
import { PaneHeader } from "@/components/validator/PaneHeader";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { displayValue, JSON_TYPES, jsonType } from "@/lib/json-data";
import type { Report } from "@/lib/validate";
import { cn } from "@/lib/utils";

export type Outcome = { report: Report } | { error: string };

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat("de");

export function ReportPane({ outcome, stale, onRun, onHide }: {
  outcome: Outcome;
  stale: boolean;
  onRun: () => void;
  onHide: () => void;
}) {
  return (
    <section aria-label="Prüfbericht" className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <PaneHeader label="Prüfbericht" onHide={onHide}>
        <Button type="button" size="xs" onClick={onRun}><Play aria-hidden="true" /> Prüfen</Button>
      </PaneHeader>
      {stale && (
        <p role="status" className="flex shrink-0 items-center gap-2 border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <Clock3 aria-hidden="true" className="size-3.5" /> Daten oder Regeln wurden geändert. Erneut prüfen.
        </p>
      )}
      {"error" in outcome ? (
        <div className="grid flex-1 place-content-center justify-items-center gap-2 p-5 text-center text-sm text-destructive" role={stale ? undefined : "alert"}>
          <CircleAlert aria-hidden="true" className="size-6" />
          <p>{outcome.error}</p>
        </div>
      ) : (
        <ReportContents report={outcome.report} stale={stale} />
      )}
    </section>
  );
}

function ReportContents({ report, stale }: { report: Report; stale: boolean }) {
  const [paging, setPaging] = useState({ report, index: 0 });
  const page = paging.report === report ? paging.index : 0;
  const count = report.violations.length;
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
              <span>{number.format(report.totalRecords)} geprüft</span>
              <span>{number.format(report.failedRecords)} {report.failedRecords === 1 ? "Datensatz" : "Datensätze"} fehlerhaft</span>
            </>
          )}
          <span>{number.format(count)} {count === 1 ? "Verstoß" : "Verstöße"}</span>
        </p>
      </div>

      {count ? (
        <div role="region" aria-label="Verstöße" tabIndex={0} className="min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-inset">
          <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-[38%] border-b px-3 py-2 font-medium">JSON-Pfad</th>
                <th scope="col" className="w-[37%] border-b px-3 py-2 font-medium">Erwartet</th>
                <th scope="col" className="border-b px-3 py-2 font-medium">Gefunden</th>
              </tr>
            </thead>
            <tbody>
              {report.violations.slice(offset, offset + PAGE_SIZE).map(({ path, expected, actual }, index) => {
                const found = displayValue(actual);
                return (
                  <tr key={offset + index} className="align-top hover:bg-muted/40">
                    <td className="border-b px-3 py-2.5 font-mono text-xs break-all text-foreground">{path}</td>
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
        </div>
      ) : (
        <div className="grid flex-1 place-content-center p-5 text-center text-sm text-muted-foreground">
          {empty ? "Das ausgewählte Array ist leer." : skipped ? "Die Felder oder Wenn-Bedingungen passen auf keinen Wert in dieser Lieferung." : "Alle angewendeten Regeln wurden erfüllt."}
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
