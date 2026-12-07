"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { OnMount } from "@monaco-editor/react";
import { FileUp } from "lucide-react";
import { CodeEditor } from "@/components/editor/CodeEditor";
import { ViewControls } from "@/components/editor/ViewControls";
import { JsonToolsMenu } from "@/components/JsonToolsMenu";
import { ReportPane, type Outcome } from "@/components/validator/ReportPane";
import { RulesPane } from "@/components/validator/RulesPane";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXAMPLE_INPUT, EXAMPLE_RULE_SET } from "@/lib/example";
import { getAt, parseJson, parsePath, suggestPaths } from "@/lib/json-data";
import { isRecordRule, type RuleSet } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { validateData } from "@/lib/validate";
import {
  DEFAULT_WORKSPACE_VIEW,
  WORKSPACE_PANES,
  loadWorkspaceView,
  saveWorkspaceView,
  type WorkspaceLayout,
  type WorkspacePane,
  type WorkspaceView,
} from "@/lib/workspace-view";

const LAYOUT_CLASSES: Record<WorkspaceLayout, string> = {
  columns: "md:grid-flow-col md:auto-cols-fr md:grid-cols-none",
  rows: "",
  output: "md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]",
};

function runChecks(parsed: ReturnType<typeof parseJson>, ruleSet: RuleSet): Outcome {
  if (!parsed.ok) return { error: parsed.error };
  const groupedRules = ruleSet.groups.some((group) => group.rules.length > 0 || group.countRules.length > 0);
  const hasCountRules = ruleSet.countRules.length > 0;
  if (!ruleSet.rules.length && !groupedRules && !hasCountRules) return { error: "Füge mindestens eine Regel hinzu oder lade einen Regelsatz." };
  const byRecord = groupedRules || hasCountRules || ruleSet.rules.some(isRecordRule);
  const arrayPath = byRecord ? parsePath(ruleSet.arrayPath) : [];
  if (!arrayPath) return { error: "Gib für die Datensatzregeln einen gültigen Array-Pfad an." };
  const value = byRecord ? getAt(parsed.value, arrayPath) : undefined;
  return {
    report: validateData(parsed.value, ruleSet, arrayPath),
    records: Array.isArray(value) ? value : [],
    ruleSetName: ruleSet.name,
    arrayPath: ruleSet.arrayPath,
  };
}

export default function JsonValidatorPage() {
  const [input, setInput] = useState(EXAMPLE_INPUT);
  const [inputEditor, setInputEditor] = useState<Parameters<OnMount>[0] | null>(null);
  const [inputFileError, setInputFileError] = useState<string | null>(null);
  const [ruleSet, setRuleSet] = useState(EXAMPLE_RULE_SET);
  const [run, setRun] = useState(() => ({
    input: EXAMPLE_INPUT,
    ruleSet: EXAMPLE_RULE_SET,
    outcome: runChecks(parseJson(EXAMPLE_INPUT), EXAMPLE_RULE_SET),
  }));
  const [view, setView] = useState(DEFAULT_WORKSPACE_VIEW);
  const viewTrigger = useRef<HTMLButtonElement>(null);
  const inputFile = useRef<HTMLInputElement>(null);
  const loadRevision = useRef(0);

  useEffect(() => {
    setView(loadWorkspaceView());
  }, []);

  const parsed = useMemo(() => parseJson(input), [input]);
  const arrays = useMemo(() => parsed.ok ? suggestPaths([parsed.value], "arrays") : [], [parsed]);
  const records = useMemo(() => {
    const path = parsePath(ruleSet.arrayPath);
    const value = parsed.ok && path ? getAt(parsed.value, path) : undefined;
    return Array.isArray(value) ? value : [];
  }, [parsed, ruleSet.arrayPath]);
  const inputSize = useMemo(() => new TextEncoder().encode(input).length, [input]);
  const inputError = inputFileError ?? (!parsed.ok && input.trim() ? parsed.error : null);
  const stale = run.input !== input || run.ruleSet !== ruleSet;

  function updateInput(value: string) {
    loadRevision.current++;
    setInputFileError(null);
    setInput(value);
  }

  async function loadInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const revision = ++loadRevision.current;
    try {
      const value = await file.text();
      if (revision === loadRevision.current) updateInput(value.replace(/^\uFEFF/, ""));
    } catch {
      if (revision === loadRevision.current) setInputFileError("Die JSON-Datei konnte nicht gelesen werden.");
    }
  }

  function updateView(nextView: WorkspaceView) {
    setView(nextView);
    saveWorkspaceView(nextView);
  }

  function setPaneVisibility(pane: WorkspacePane, visible: boolean) {
    updateView({ ...view, panes: { ...view.panes, [pane]: visible } });
  }

  function hidePane(pane: WorkspacePane) {
    viewTrigger.current?.focus();
    setPaneVisibility(pane, false);
  }

  const { panes } = view;
  const paneCount = Object.values(panes).filter(Boolean).length;
  const layout = view.layout === "output" && (!panes.output || paneCount < 2) ? "columns" : view.layout;

  return (
    <main aria-label="JSON-Arbeitsbereich" className="flex h-dvh w-full flex-col gap-3 bg-background p-3 text-foreground md:p-4">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div hidden={!view.showIntro}>
          <h1 className="text-lg font-semibold tracking-tight">JSON Validator</h1>
          <p className="text-xs text-muted-foreground">Prüfe JSON-Lieferungen gegen eigene wiederverwendbare Regeln.</p>
        </div>
        <div className="relative z-20 ml-auto flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          <div role="status" className="text-xs font-medium">
            <span className={cn("flex items-center gap-1.5", inputError ? "text-destructive" : parsed.ok ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {inputError ? "JSON-Fehler" : parsed.ok ? "JSON gültig" : "Bereit"}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <ViewControls view={view} onLayoutChange={(layout) => updateView({ ...view, layout })} onPaneChange={setPaneVisibility} onIntroChange={(showIntro) => updateView({ ...view, showIntro })} triggerRef={viewTrigger} />
            <JsonToolsMenu currentTool="validator" />
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {paneCount === 0 && (
          <div className="grid flex-1 place-content-center justify-items-center gap-3 rounded-md border border-dashed p-6 text-center">
            <p className="text-sm text-muted-foreground">Alle Fenster sind ausgeblendet.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => {
              viewTrigger.current?.focus();
              updateView({ ...view, panes: DEFAULT_WORKSPACE_VIEW.panes });
            }}>Alle Fenster einblenden</Button>
          </div>
        )}
        <div className={cn(
          "min-h-0 flex-1 auto-rows-[minmax(21rem,1fr)] grid-cols-1 gap-3",
          paneCount > 0 ? "grid" : "hidden",
          LAYOUT_CLASSES[layout],
          layout === "output" && (paneCount === 3 ? "md:grid-rows-[minmax(13rem,2fr)_minmax(20rem,3fr)]" : "md:grid-rows-[minmax(18rem,1fr)]")
        )}>
          <div className="min-h-0 min-w-0" hidden={!panes.input}>
            <CodeEditor
              label={WORKSPACE_PANES.input}
              value={input}
              onChange={updateInput}
              onMount={setInputEditor}
              onHide={() => hidePane("input")}
              error={inputError}
              metaInfo={<span>{(inputSize / 1000).toFixed(2)} KB</span>}
              actions={(
                <>
                  <Input ref={inputFile} type="file" accept=".json,application/json" className="hidden" onChange={loadInput} aria-label="JSON-Datei" />
                  <Button type="button" size="xs" variant="outline" onClick={() => inputFile.current?.click()} aria-label="JSON-Datei öffnen">
                    <FileUp aria-hidden="true" /> Datei
                  </Button>
                  <Button type="button" size="xs" variant="outline" onClick={() => updateInput(EXAMPLE_INPUT)} disabled={input === EXAMPLE_INPUT}>Beispiel</Button>
                  <Button type="button" size="xs" variant="outline" onClick={() => void inputEditor?.getAction("editor.action.formatDocument")?.run()} disabled={!inputEditor || !parsed.ok}>Formatieren</Button>
                </>
              )}
            />
          </div>
          <div className="min-h-0 min-w-0" hidden={!panes.rules}>
            <RulesPane ruleSet={ruleSet} arrays={arrays} root={parsed.ok ? parsed.value : undefined} records={records} onChange={setRuleSet} onHide={() => hidePane("rules")} />
          </div>
          <div className={cn("min-h-0 min-w-0", layout === "output" && "md:col-start-2 md:row-span-full")} hidden={!panes.output}>
            <ReportPane outcome={run.outcome} stale={stale} onRun={() => setRun({ input, ruleSet, outcome: runChecks(parsed, ruleSet) })} onHide={() => hidePane("output")} />
          </div>
        </div>
      </div>
    </main>
  );
}
