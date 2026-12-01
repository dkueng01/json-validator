import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { Download, FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import { RuleDialog } from "@/components/validator/RuleDialog";
import { PaneHeader } from "@/components/validator/PaneHeader";
import { Button } from "@/components/ui/button";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parsePath } from "@/lib/json-data";
import { describeComparison, describeRule, EMPTY_RULE_SET, importRuleSet, type Rule, type RuleSet } from "@/lib/rules";
import { cn } from "@/lib/utils";

type RulesPaneProps = {
  ruleSet: RuleSet;
  arrays: string[];
  documentFields: string[];
  recordFields: string[];
  onChange: (ruleSet: RuleSet) => void;
  onHide: () => void;
};

export function RulesPane({ ruleSet, arrays, documentFields, recordFields, onChange, onHide }: RulesPaneProps) {
  const [editor, setEditor] = useState<{ index: number | null } | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const loadRevision = useRef(0);

  function change(next: RuleSet) {
    loadRevision.current++;
    setFeedback(null);
    onChange(next);
  }

  function changeArrayPath(path: string) {
    if (path !== ruleSet.arrayPath) change({ ...ruleSet, arrayPath: path });
  }

  async function load(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const revision = ++loadRevision.current;

    try {
      const loaded = importRuleSet(await file.text());
      if (revision !== loadRevision.current) return;
      if (!loaded.ok) {
        setFeedback({ message: loaded.error, error: true });
        return;
      }
      onChange(loaded.value);
      setEditor(null);
      setFeedback({ message: `„${loaded.value.name}“ wurde geladen.` });
    } catch {
      if (revision === loadRevision.current) setFeedback({ message: "Die Regeldatei konnte nicht gelesen werden.", error: true });
    }
  }

  function download() {
    const arrayPath = ruleSet.arrayPath.trim() || (ruleSet.rules.some((rule) => rule.scope === "record") ? "" : "$");
    if (!ruleSet.name.trim() || !parsePath(arrayPath)) {
      setFeedback({ message: "Gib dem Regelsatz einen Namen und einen gültigen Array-Pfad.", error: true });
      return;
    }

    const fileName = ruleSet.name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "regelsatz";
    let content: string;
    try {
      content = JSON.stringify({ ...ruleSet, name: ruleSet.name.trim(), arrayPath }, null, 2);
    } catch {
      setFeedback({ message: "Der Regelsatz enthält einen zu tief verschachtelten Wert.", error: true });
      return;
    }
    const url = URL.createObjectURL(new Blob([content + "\n"], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.rules.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback({ message: `${link.download} · Download gestartet` });
  }

  function openEditor(event: MouseEvent<HTMLButtonElement>, index: number | null) {
    editorTrigger.current = event.currentTarget;
    setEditor({ index });
  }

  function saveRule(rule: Rule) {
    const rules = [...ruleSet.rules];
    if (editor?.index == null) rules.push(rule);
    else rules[editor.index] = rule;
    change({ ...ruleSet, rules });
    setEditor(null);
  }

  const pathError = ruleSet.arrayPath.trim() !== "" && !parsePath(ruleSet.arrayPath);

  return (
    <section aria-label="Regeln" className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <PaneHeader label="Regeln" onHide={onHide}>
        <input ref={chooser} type="file" accept=".json,application/json" className="hidden" onChange={load} />
        <Button type="button" size="xs" variant="outline" onClick={() => chooser.current?.click()} aria-label="Regelsatz laden">
          <FileUp aria-hidden="true" /> Laden
        </Button>
        <Button type="button" size="xs" variant="outline" onClick={download} aria-label="Regelsatz speichern">
          <Download aria-hidden="true" /> Speichern
        </Button>
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-1.5 border-b bg-muted/20 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="rule-set-name" className="text-xs text-muted-foreground">Regelsatz</Label>
            <Button type="button" variant="ghost" size="xs" onClick={() => change({ ...EMPTY_RULE_SET, arrayPath: arrays[0] ?? "$" })} title="Leeren Regelsatz beginnen">
              Neu
            </Button>
          </div>
          <div className="grid gap-2">
            <Input
              id="rule-set-name"
              className="h-8"
              placeholder="Name des Regelsatzes"
              value={ruleSet.name}
              onChange={(event) => change({ ...ruleSet, name: event.currentTarget.value })}
            />
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <Label htmlFor="rule-set-array" className="text-xs text-muted-foreground">Array für Datensätze</Label>
              <Combobox
                items={arrays}
                value={arrays.includes(ruleSet.arrayPath) ? ruleSet.arrayPath : null}
                inputValue={ruleSet.arrayPath}
                onInputValueChange={(path, { reason }) => {
                  if (reason === "input-change") changeArrayPath(path);
                }}
                onValueChange={(path) => {
                  if (path !== null) changeArrayPath(path);
                }}
              >
                <ComboboxInput
                  id="rule-set-array"
                  aria-invalid={pathError}
                  aria-describedby={pathError ? "rule-set-array-error" : undefined}
                  className="h-8 bg-background font-mono [&_input]:h-full"
                  placeholder="Array-Pfad, z. B. $.data"
                  title="Array-Pfad für Regeln pro Datensatz"
                  triggerLabel="Array-Pfade anzeigen"
                  autoComplete="off"
                  spellCheck={false}
                />
                <ComboboxContent className="min-w-0">
                  <ComboboxEmpty>Keine passenden Array-Pfade.</ComboboxEmpty>
                  <ComboboxList>
                    {(path: string) => (
                      <ComboboxItem key={path} value={path} className="font-mono text-xs" title={path}>
                        <span className="min-w-0 truncate">{path}</span>
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </div>
          </div>
          {pathError && <p id="rule-set-array-error" className="text-xs text-destructive">Gib einen Pfad wie $ oder $.data.customers ein.</p>}
          {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("text-xs", feedback.error ? "text-destructive" : "text-muted-foreground")}>{feedback.message}</p>}
        </div>

        {ruleSet.rules.length ? (
          <ul className="divide-y" aria-label="Regelliste">
            {ruleSet.rules.map((rule, index) => (
              <li key={index} className="flex min-w-0 items-center gap-1 px-2.5 py-1 hover:bg-muted/40">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={(event) => openEditor(event, index)}
                  aria-label={`Regel ${index + 1} bearbeiten: ${rule.field}`}
                  className="h-auto min-w-0 flex-1 justify-between rounded-sm px-1 py-1 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-xs font-medium" title={rule.field}>{rule.field}</span>
                    <span className="block truncate text-xs text-muted-foreground" title={describeRule(rule)}>{describeRule(rule)}</span>
                    {rule.when && <span className="block truncate text-xs text-muted-foreground" title={describeComparison(rule.when)}>Wenn {describeComparison(rule.when)}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <span>{rule.scope === "record" ? "Datensatz" : "Dokument"}</span>
                    <Pencil aria-hidden="true" className="size-3" />
                  </span>
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:text-destructive" onClick={() => change({ ...ruleSet, rules: ruleSet.rules.filter((_, current) => current !== index) })} aria-label={`Regel ${index + 1} entfernen: ${rule.field}`} title="Regel entfernen">
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-4 text-sm text-muted-foreground">Füge eine erste Regel hinzu oder lade einen Regelsatz.</p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t bg-muted/50 px-2.5 py-1.5">
        <span className="text-xs text-muted-foreground">{ruleSet.rules.length} {ruleSet.rules.length === 1 ? "Regel" : "Regeln"}</span>
        <Button type="button" size="xs" variant="outline" onClick={(event) => openEditor(event, null)}>
          <Plus aria-hidden="true" /> Regel hinzufügen
        </Button>
      </div>

      {editor && (
        <RuleDialog
          rule={editor.index === null ? undefined : ruleSet.rules[editor.index]}
          documentFields={documentFields}
          recordFields={recordFields}
          defaultScope={arrays.length || ruleSet.rules.some((rule) => rule.scope === "record") ? "record" : "document"}
          onCancel={() => setEditor(null)}
          onSave={saveRule}
          onCloseFocus={() => editorTrigger.current?.focus()}
        />
      )}
    </section>
  );
}
