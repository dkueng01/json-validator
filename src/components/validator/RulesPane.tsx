import { useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, Download, Ellipsis, FileUp, Filter, Hash, Pencil, Plus, Trash2 } from "lucide-react";
import { CountRuleDialog } from "@/components/validator/CountRuleDialog";
import { GroupDialog } from "@/components/validator/GroupDialog";
import { PaneHeader } from "@/components/validator/PaneHeader";
import { RuleDialog } from "@/components/validator/RuleDialog";
import { PathField } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadJson, fileSlug } from "@/lib/download-json";
import { equalJson, getAt, parsePath, suggestPaths, type JsonValue } from "@/lib/json-data";
import { asGroupFilter, describeComparison, describeRule, EMPTY_RULE_SET, importRuleSet, isRecordRule, type Comparison, type CountRule, type Rule, type RuleScope, type RuleSet } from "@/lib/rules";
import { cn } from "@/lib/utils";

type RulesPaneProps = {
  ruleSet: RuleSet;
  arrays: string[];
  root: JsonValue | undefined;
  records: JsonValue[];
  onChange: (ruleSet: RuleSet) => void;
  onHide: () => void;
};

type Editor = (
  | { kind: "rule"; group: number | null; index: number | null; scope: RuleScope }
  | { kind: "count"; group: number | null; index: number | null }
  | { kind: "group"; index: number | null; fromRule?: number }
) & { trigger: HTMLButtonElement | null };

const RECORD_LABEL = "Alle Datensätze";
const DOCUMENT_LABEL = "Ganzes Dokument";

function updateList<T>(items: T[], index: number | null, item?: T) {
  const updated = [...items];
  if (index === null && item !== undefined) updated.push(item);
  else if (index !== null && item !== undefined) updated[index] = item;
  else if (index !== null) updated.splice(index, 1);
  return updated;
}

export function RulesPane({ ruleSet, arrays, root, records, onChange, onHide }: RulesPaneProps) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const addGroup = useRef<HTMLButtonElement>(null);
  const loadRevision = useRef(0);

  const allRecords = ruleSet.rules.flatMap((rule, index) => isRecordRule(rule) ? [{ rule, index }] : []);
  const documentRules = ruleSet.rules.flatMap((rule, index) => rule.scope === "document" ? [{ rule, index }] : []);
  const migrations = allRecords.flatMap(({ rule, index }) => {
    const filter = asGroupFilter(rule);
    return filter ? [{ filter, index }] : [];
  });
  const pathError = !parsePath(ruleSet.arrayPath);
  const ruleCount = ruleSet.rules.length + ruleSet.countRules.length
    + ruleSet.groups.reduce((count, group) => count + group.rules.length + group.countRules.length, 0);

  function change(next: RuleSet) {
    loadRevision.current++;
    setFeedback(null);
    onChange(next);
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
    const usesArray = allRecords.length > 0 || ruleSet.groups.length > 0 || ruleSet.countRules.length > 0;
    const arrayPath = ruleSet.arrayPath.trim() || (usesArray ? "" : "$");
    if (!ruleSet.name.trim() || !parsePath(arrayPath)) {
      setFeedback({ message: "Gib dem Regelsatz einen Namen und einen gültigen Array-Pfad.", error: true });
      return;
    }

    const fileName = `${fileSlug(ruleSet.name, "regelsatz")}.rules.json`;
    try {
      downloadJson(fileName, { ...ruleSet, name: ruleSet.name.trim(), arrayPath });
    } catch {
      setFeedback({ message: "Der Regelsatz enthält einen zu tief verschachtelten Wert.", error: true });
      return;
    }
    setFeedback({ message: `${fileName} · Download gestartet` });
  }

  function updateRule(group: number | null, index: number | null, rule?: Rule) {
    if (group === null) {
      change({ ...ruleSet, rules: updateList(ruleSet.rules, index, rule) });
    } else {
      const groups = [...ruleSet.groups];
      if (rule && !isRecordRule(rule)) return;
      const rules = updateList(groups[group].rules, index, rule);
      groups[group] = { ...groups[group], rules };
      change({ ...ruleSet, groups });
    }
    setEditor(null);
  }

  function updateCount(group: number | null, index: number | null, rule?: CountRule) {
    if (group === null) {
      change({ ...ruleSet, countRules: updateList(ruleSet.countRules, index, rule) });
    } else {
      const groups = [...ruleSet.groups];
      groups[group] = { ...groups[group], countRules: updateList(groups[group].countRules, index, rule) };
      change({ ...ruleSet, groups });
    }
    setEditor(null);
  }

  function saveGroup(index: number | null, filter: Comparison, fromRule?: number) {
    const groups = [...ruleSet.groups];
    let rules = ruleSet.rules;
    let countRules = ruleSet.countRules;
    if (index !== null) {
      groups[index] = { ...groups[index], filter };
    } else if (fromRule !== undefined) {
      const moved = rules.filter((_, current) => current !== fromRule).filter(isRecordRule);
      groups.push({ filter, rules: moved, countRules });
      rules = rules.filter((rule) => !isRecordRule(rule));
      countRules = [];
    } else {
      groups.push({ filter, rules: [], countRules: [] });
    }
    change({ ...ruleSet, groups, rules, countRules });
    setEditor(null);
  }

  function openRule(event: MouseEvent<HTMLButtonElement>, scope: RuleScope, group: number | null, index: number | null) {
    setEditor({ kind: "rule", group, index, scope, trigger: event.currentTarget });
  }

  function openCount(event: MouseEvent<HTMLButtonElement>, group: number | null, index: number | null) {
    setEditor({ kind: "count", group, index, trigger: event.currentTarget });
  }

  function closeFocus() {
    if (editor?.trigger?.isConnected) editor.trigger.focus();
    else addGroup.current?.focus();
  }

  function renderEditor() {
    if (!editor) return null;
    if (editor.kind === "group") {
      const { index, fromRule } = editor;
      return (
        <GroupDialog
          filter={index !== null ? ruleSet.groups[index].filter : fromRule !== undefined ? asGroupFilter(ruleSet.rules[fromRule]) : undefined}
          migratingRules={fromRule === undefined ? undefined : allRecords.length - 1 + ruleSet.countRules.length}
          fields={suggestPaths(records, "fields")}
          records={records}
          onCancel={() => setEditor(null)}
          onCloseFocus={closeFocus}
          onSave={(filter) => saveGroup(index, filter, fromRule)}
          onDelete={index === null ? undefined : () => {
            change({ ...ruleSet, groups: ruleSet.groups.filter((_, group) => group !== index) });
            setEditor(null);
          }}
        />
      );
    }

    const { group, index } = editor;
    const scope = editor.kind === "count" ? "record" : editor.scope;
    const target = group === null ? undefined : ruleSet.groups[group];
    let roots = records;
    if (scope === "document") {
      roots = root === undefined ? [] : [root];
    } else if (target) {
      const path = parsePath(target.filter.field)!;
      roots = records.filter((record) => {
        const value = getAt(record, path);
        return value !== undefined && equalJson(value, target.filter.equals);
      });
    }
    const label = target ? describeComparison(target.filter) : scope === "record" ? RECORD_LABEL : DOCUMENT_LABEL;
    const fields = suggestPaths(target && !roots.length ? records : roots, "fields");
    if (editor.kind === "count") {
      return (
        <CountRuleDialog
          rule={index === null ? undefined : (target?.countRules ?? ruleSet.countRules)[index]}
          targetLabel={label}
          fields={fields}
          records={roots}
          onCancel={() => setEditor(null)}
          onCloseFocus={closeFocus}
          onSave={(rule) => updateCount(group, index, rule)}
        />
      );
    }
    return (
      <RuleDialog
        rule={index === null ? undefined : (target?.rules ?? ruleSet.rules)[index]}
        scope={scope}
        targetLabel={label}
        fields={fields}
        roots={roots}
        onCancel={() => setEditor(null)}
        onSave={(rule) => updateRule(group, index, rule)}
        onCloseFocus={closeFocus}
      />
    );
  }

  const showAllRecords = allRecords.length > 0 || ruleSet.countRules.length > 0 || ruleSet.groups.length === 0;
  return (
    <section aria-label="Regeln" className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <PaneHeader label="Regeln" onHide={onHide}>
        <Input ref={chooser} type="file" accept=".json,application/json" className="hidden" onChange={load} aria-label="Regeldatei" />
        <Button type="button" size="xs" variant="outline" onClick={() => chooser.current?.click()} aria-label="Regelsatz laden">
          <FileUp aria-hidden="true" /> Laden
        </Button>
        <Button type="button" size="xs" variant="outline" onClick={download} aria-label="Regelsatz speichern">
          <Download aria-hidden="true" /> Speichern
        </Button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button ref={settings} type="button" size="icon-xs" variant="ghost" aria-label="Regelsatzoptionen"><Ellipsis aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => change({ ...EMPTY_RULE_SET, arrayPath: arrays[0] ?? "$" })}>Neuer Regelsatz</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditor({ kind: "rule", scope: "record", group: null, index: null, trigger: settings.current })}>Regel für alle Datensätze</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditor({ kind: "count", group: null, index: null, trigger: settings.current })}>Anzahlregel für alle Datensätze</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditor({ kind: "rule", scope: "document", group: null, index: null, trigger: settings.current })}>Dokumentregel hinzufügen</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-1.5 border-b bg-muted/20 px-3 py-2.5">
          <Label htmlFor="rule-set-name" className="text-xs text-muted-foreground">Regelsatz</Label>
          <Input id="rule-set-name" className="h-8 bg-background" placeholder="Name des Regelsatzes" value={ruleSet.name} onChange={(event) => change({ ...ruleSet, name: event.currentTarget.value })} />
          <Collapsible defaultOpen={pathError}>
            <CollapsibleTrigger asChild>
              <Button type="button" size="xs" variant="ghost" className="group -ml-1 max-w-full justify-start text-muted-foreground">
                <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" aria-hidden="true" />
                Datensatzquelle <code className="min-w-0 truncate">{ruleSet.arrayPath || "—"}</code>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-1 pt-1.5">
              <PathField id="rule-set-array" label="Array-Pfad" value={ruleSet.arrayPath} options={arrays} onChange={(arrayPath) => {
                if (arrayPath !== ruleSet.arrayPath) change({ ...ruleSet, arrayPath });
              }} placeholder="z. B. $.data" invalid={pathError} compact />
              {pathError && <p id="rule-set-array-error" className="text-xs text-destructive">Gib einen Pfad wie $ oder $.data.products ein.</p>}
            </CollapsibleContent>
          </Collapsible>
          {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("text-xs", feedback.error ? "text-destructive" : "text-muted-foreground")}>{feedback.message}</p>}
        </div>

        <div className="grid gap-2.5 p-3">
          {showAllRecords && (
            <RuleSection
              label={RECORD_LABEL}
              rules={allRecords}
              onAdd={(event) => openRule(event, "record", null, null)}
              onEdit={(event, index) => openRule(event, "record", null, index)}
              onRemove={(index) => updateRule(null, index)}
              countRules={{
                items: ruleSet.countRules,
                onAdd: (event) => openCount(event, null, null),
                onEdit: (event, index) => openCount(event, null, index),
                onRemove: (index) => updateCount(null, index),
              }}
              extra={migrations.length > 0 && (
                <div className="grid justify-items-start gap-1.5 border-t px-2.5 py-2">
                  {migrations.map(({ filter, index }) => (
                    <Button key={index} type="button" variant="outline" size="xs" className="max-w-full" title={describeComparison(filter)} onClick={(event) => {
                      setEditor({ kind: "group", index: null, fromRule: index, trigger: event.currentTarget });
                    }}>
                      <Filter aria-hidden="true" />
                      <span className="truncate">{filter.field} als Gruppenfilter verwenden</span>
                    </Button>
                  ))}
                </div>
              )}
            />
          )}
          {ruleSet.groups.map((group, groupIndex) => (
            <RuleSection
              key={groupIndex}
              label={describeComparison(group.filter)}
              filtered
              rules={group.rules.map((rule, index) => ({ rule, index }))}
              onAdd={(event) => openRule(event, "record", groupIndex, null)}
              onEdit={(event, index) => openRule(event, "record", groupIndex, index)}
              onRemove={(index) => updateRule(groupIndex, index)}
              countRules={{
                items: group.countRules,
                onAdd: (event) => openCount(event, groupIndex, null),
                onEdit: (event, index) => openCount(event, groupIndex, index),
                onRemove: (index) => updateCount(groupIndex, index),
              }}
              onEditGroup={(event) => setEditor({ kind: "group", index: groupIndex, trigger: event.currentTarget })}
            />
          ))}
          {documentRules.length > 0 && (
            <RuleSection
              label={DOCUMENT_LABEL}
              rules={documentRules}
              onAdd={(event) => openRule(event, "document", null, null)}
              onEdit={(event, index) => openRule(event, "document", null, index)}
              onRemove={(index) => updateRule(null, index)}
            />
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-muted/50 px-2.5 py-1.5">
        <span className="text-xs text-muted-foreground">{ruleCount} {ruleCount === 1 ? "Regel" : "Regeln"}</span>
        <Button ref={addGroup} type="button" size="xs" variant="outline" onClick={(event) => {
          setEditor({ kind: "group", index: null, trigger: event.currentTarget });
        }}>
          <Plus aria-hidden="true" /> Regelgruppe hinzufügen
        </Button>
      </div>
      {renderEditor()}
    </section>
  );
}

function RuleSection({ label, rules, filtered, onAdd, onEdit, onRemove, onEditGroup, countRules, extra }: {
  label: string;
  rules: { rule: Rule; index: number }[];
  filtered?: boolean;
  onAdd: (event: MouseEvent<HTMLButtonElement>) => void;
  onEdit: (event: MouseEvent<HTMLButtonElement>, index: number) => void;
  onRemove: (index: number) => void;
  onEditGroup?: (event: MouseEvent<HTMLButtonElement>) => void;
  countRules?: {
    items: CountRule[];
    onAdd: (event: MouseEvent<HTMLButtonElement>) => void;
    onEdit: (event: MouseEvent<HTMLButtonElement>, index: number) => void;
    onRemove: (index: number) => void;
  };
  extra?: ReactNode;
}) {
  return (
    <section aria-label={label} className="min-w-0 rounded-md border">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 rounded-t-md border-b bg-muted/50 px-2.5 py-1.5">
        <h3 className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
          {filtered && <Filter aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
          <span className={cn("truncate", filtered && "font-mono")} title={label}>{label}</span>
        </h3>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
          {onEditGroup && <Button type="button" variant="ghost" size="icon-xs" onClick={onEditGroup} aria-label="Gruppenfilter bearbeiten" title="Gruppenfilter bearbeiten"><Pencil aria-hidden="true" /></Button>}
          <Button type="button" size="xs" variant="outline" onClick={onAdd}><Plus aria-hidden="true" /> Regel hinzufügen</Button>
          {countRules && <Button type="button" size="xs" variant="outline" onClick={countRules.onAdd}><Hash aria-hidden="true" /> Anzahlregel</Button>}
        </div>
      </div>
      {rules.length || countRules?.items.length ? (
        <ul className="divide-y">
          {rules.map(({ rule, index }) => (
            <li key={index} className="flex min-w-0 items-center gap-1 px-2 py-1">
              <Button
                type="button"
                variant="ghost"
                onClick={(event) => onEdit(event, index)}
                aria-label={`Regel für ${rule.field} bearbeiten`}
                className="h-auto min-w-0 flex-1 justify-between px-1.5 py-1 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate font-mono text-xs font-medium" title={rule.field}>{rule.field}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground" title={describeRule(rule)}>{describeRule(rule)}</span>
                  {rule.when && <span className="block truncate text-xs font-normal text-muted-foreground" title={describeComparison(rule.when)}>Wenn {describeComparison(rule.when)}</span>}
                </span>
                <Pencil aria-hidden="true" className="text-muted-foreground" />
              </Button>
              <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:text-destructive" onClick={() => onRemove(index)} aria-label={`Regel für ${rule.field} entfernen`} title="Regel entfernen">
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
          {countRules?.items.map((rule, index) => {
            const comparison = describeComparison(rule.match);
            return (
              <li key={`count-${index}`} className="flex min-w-0 items-center gap-1 px-2 py-1">
                <Button type="button" variant="ghost" onClick={(event) => countRules.onEdit(event, index)}
                  aria-label={`Anzahlregel für ${comparison} bearbeiten`} className="h-auto min-w-0 flex-1 justify-between px-1.5 py-1 text-left">
                  <span className="min-w-0">
                    <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs font-medium">
                      <Hash aria-hidden="true" className="text-muted-foreground" />
                      <span className="truncate" title={comparison}>{comparison}</span>
                    </span>
                    <span className="block truncate text-xs font-normal text-muted-foreground">Genau {rule.expected} {rule.expected === 1 ? "Datensatz" : "Datensätze"}</span>
                  </span>
                  <Pencil aria-hidden="true" className="text-muted-foreground" />
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:text-destructive" onClick={() => countRules.onRemove(index)}
                  aria-label={`Anzahlregel für ${comparison} entfernen`} title="Anzahlregel entfernen">
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-2.5 py-3 text-xs text-muted-foreground">{filtered ? "Für diese Gruppe sind noch keine Regeln angelegt." : "Regeln hier gelten für jeden Datensatz in der gewählten Quelle."}</p>
      )}
      {extra}
    </section>
  );
}
