import { useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, Download, Ellipsis, FileUp, Filter, Pencil, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { ValidatorMessages } from "@/lib/messages";
import { GroupDialog } from "@/components/validator/GroupDialog";
import { PaneHeader } from "@/components/validator/PaneHeader";
import { RuleDialog } from "@/components/validator/RuleDialog";
import { PathField } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadJson, fileSlug } from "@/lib/download-file";
import { equalJson, getAt, parsePath, suggestPaths, type JsonValue } from "@/lib/json-data";
import { asGroupFilter, describeComparison, describeRule, EMPTY_RULE_SET, importRuleSet, isRecordRule, type Comparison, type Rule, type RuleScope, type RuleSet } from "@/lib/rules";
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
  | { kind: "group"; index: number | null; fromRule?: number }
) & { trigger: HTMLButtonElement | null };

function updateList<T>(items: T[], index: number | null, item?: T) {
  const updated = [...items];
  if (index === null && item !== undefined) updated.push(item);
  else if (index !== null && item !== undefined) updated[index] = item;
  else if (index !== null) updated.splice(index, 1);
  return updated;
}

export function RulesPane({ ruleSet, arrays, root, records, onChange, onHide }: RulesPaneProps) {
  const { messages } = useLanguage();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [feedback, setFeedback] = useState<{ message: (messages: ValidatorMessages) => string; error?: boolean } | null>(null);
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
  const ruleCount = ruleSet.rules.length + ruleSet.groups.reduce((count, group) => count + group.rules.length, 0);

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
        const { error } = loaded;
        setFeedback({
          message: (messages) => "index" in error ? messages[error.key](error.index) : messages[error.key],
          error: true,
        });
        return;
      }
      onChange(loaded.value);
      setEditor(null);
      setFeedback({ message: (messages) => messages.loadedRuleSet(loaded.value.name) });
    } catch {
      if (revision === loadRevision.current) setFeedback({ message: (messages) => messages.cannotReadRules, error: true });
    }
  }

  function download() {
    const usesArray = allRecords.length > 0 || ruleSet.groups.length > 0;
    const arrayPath = ruleSet.arrayPath.trim() || (usesArray ? "" : "$");
    if (!ruleSet.name.trim() || !parsePath(arrayPath)) {
      setFeedback({ message: (messages) => messages.nameAndPathRequired, error: true });
      return;
    }

    const fileName = `${fileSlug(ruleSet.name, "regelsatz")}.rules.json`;
    try {
      downloadJson(fileName, { ...ruleSet, name: ruleSet.name.trim(), arrayPath });
    } catch {
      setFeedback({ message: (messages) => messages.deepRuleSet, error: true });
      return;
    }
    setFeedback({ message: (messages) => messages.downloadStarted(fileName) });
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

  function saveGroup(index: number | null, filter: Comparison, fromRule?: number) {
    const groups = [...ruleSet.groups];
    let rules = ruleSet.rules;
    if (index !== null) {
      groups[index] = { ...groups[index], filter };
    } else if (fromRule !== undefined) {
      const moved = rules.filter((_, current) => current !== fromRule).filter(isRecordRule);
      groups.push({ filter, rules: moved });
      rules = rules.filter((rule) => !isRecordRule(rule));
    } else {
      groups.push({ filter, rules: [] });
    }
    change({ ...ruleSet, groups, rules });
    setEditor(null);
  }

  function openRule(event: MouseEvent<HTMLButtonElement>, scope: RuleScope, group: number | null, index: number | null) {
    setEditor({ kind: "rule", group, index, scope, trigger: event.currentTarget });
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
          migratingRules={fromRule === undefined ? undefined : allRecords.length - 1}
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

    const { group, index, scope } = editor;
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
    const label = target ? describeComparison(target.filter, messages) : scope === "record" ? messages.allRecords : messages.wholeDocument;
    const fields = suggestPaths(target && !roots.length ? records : roots, "fields");
    return (
      <RuleDialog
        rule={index === null ? undefined : (target?.rules ?? ruleSet.rules)[index]}
        scope={scope}
        targetLabel={label}
        fields={fields}
        onCancel={() => setEditor(null)}
        onSave={(rule) => updateRule(group, index, rule)}
        onCloseFocus={closeFocus}
      />
    );
  }

  const showAllRecords = allRecords.length > 0 || ruleSet.groups.length === 0;
  return (
    <section aria-label={messages.panes.rules} className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <PaneHeader label={messages.panes.rules} onHide={onHide}>
        <Input ref={chooser} type="file" accept=".json,application/json" className="hidden" onChange={load} aria-label={messages.ruleFile} />
        <Button type="button" size="xs" variant="outline" onClick={() => chooser.current?.click()} aria-label={messages.loadRules}>
          <FileUp aria-hidden="true" /> {messages.load}
        </Button>
        <Button type="button" size="xs" variant="outline" onClick={download} aria-label={messages.saveRules}>
          <Download aria-hidden="true" /> {messages.save}
        </Button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button ref={settings} type="button" size="icon-xs" variant="ghost" aria-label={messages.ruleSetOptions}><Ellipsis aria-hidden="true" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => change({ ...EMPTY_RULE_SET, arrayPath: arrays[0] ?? "$" })}>{messages.newRuleSet}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditor({ kind: "rule", scope: "record", group: null, index: null, trigger: settings.current })}>{messages.addGlobalRule}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setEditor({ kind: "rule", scope: "document", group: null, index: null, trigger: settings.current })}>{messages.addDocumentRule}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-1.5 border-b bg-muted/20 px-3 py-2.5">
          <Label htmlFor="rule-set-name" className="text-xs text-muted-foreground">{messages.ruleSet}</Label>
          <Input id="rule-set-name" className="h-8 bg-background" placeholder={messages.ruleSetName} value={ruleSet.name} onChange={(event) => change({ ...ruleSet, name: event.currentTarget.value })} />
          <Collapsible defaultOpen={pathError}>
            <CollapsibleTrigger asChild>
              <Button type="button" size="xs" variant="ghost" className="group -ml-1 max-w-full justify-start text-muted-foreground">
                <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" aria-hidden="true" />
                {messages.recordsSource} <code className="min-w-0 truncate">{ruleSet.arrayPath || "—"}</code>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-1 pt-1.5">
              <PathField id="rule-set-array" label={messages.arrayPath} value={ruleSet.arrayPath} options={arrays} onChange={(arrayPath) => {
                if (arrayPath !== ruleSet.arrayPath) change({ ...ruleSet, arrayPath });
              }} placeholder={messages.examplePath("$.data")} invalid={pathError} compact />
              {pathError && <p id="rule-set-array-error" className="text-xs text-destructive">{messages.arrayPathHint}</p>}
            </CollapsibleContent>
          </Collapsible>
          {feedback && <p role={feedback.error ? "alert" : "status"} className={cn("text-xs", feedback.error ? "text-destructive" : "text-muted-foreground")}>{feedback.message(messages)}</p>}
        </div>

        <div className="grid gap-2.5 p-3">
          {showAllRecords && (
            <RuleSection
              label={messages.allRecords}
              rules={allRecords}
              onAdd={(event) => openRule(event, "record", null, null)}
              onEdit={(event, index) => openRule(event, "record", null, index)}
              onRemove={(index) => updateRule(null, index)}
              extra={migrations.length > 0 && (
                <div className="grid justify-items-start gap-1.5 border-t px-2.5 py-2">
                  {migrations.map(({ filter, index }) => (
                    <Button key={index} type="button" variant="outline" size="xs" className="max-w-full" title={describeComparison(filter, messages)} onClick={(event) => {
                      setEditor({ kind: "group", index: null, fromRule: index, trigger: event.currentTarget });
                    }}>
                      <Filter aria-hidden="true" />
                      <span className="truncate">{messages.useAsFilter(filter.field)}</span>
                    </Button>
                  ))}
                </div>
              )}
            />
          )}
          {ruleSet.groups.map((group, groupIndex) => (
            <RuleSection
              key={groupIndex}
              label={describeComparison(group.filter, messages)}
              filtered
              rules={group.rules.map((rule, index) => ({ rule, index }))}
              onAdd={(event) => openRule(event, "record", groupIndex, null)}
              onEdit={(event, index) => openRule(event, "record", groupIndex, index)}
              onRemove={(index) => updateRule(groupIndex, index)}
              onEditGroup={(event) => setEditor({ kind: "group", index: groupIndex, trigger: event.currentTarget })}
            />
          ))}
          {documentRules.length > 0 && (
            <RuleSection
              label={messages.wholeDocument}
              rules={documentRules}
              onAdd={(event) => openRule(event, "document", null, null)}
              onEdit={(event, index) => openRule(event, "document", null, index)}
              onRemove={(index) => updateRule(null, index)}
            />
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-muted/50 px-2.5 py-1.5">
        <span className="text-xs text-muted-foreground">{messages.ruleCount(ruleCount)}</span>
        <Button ref={addGroup} type="button" size="xs" variant="outline" onClick={(event) => {
          setEditor({ kind: "group", index: null, trigger: event.currentTarget });
        }}>
          <Plus aria-hidden="true" /> {messages.addGroup}
        </Button>
      </div>
      {renderEditor()}
    </section>
  );
}

function RuleSection({ label, rules, filtered, onAdd, onEdit, onRemove, onEditGroup, extra }: {
  label: string;
  rules: { rule: Rule; index: number }[];
  filtered?: boolean;
  onAdd: (event: MouseEvent<HTMLButtonElement>) => void;
  onEdit: (event: MouseEvent<HTMLButtonElement>, index: number) => void;
  onRemove: (index: number) => void;
  onEditGroup?: (event: MouseEvent<HTMLButtonElement>) => void;
  extra?: ReactNode;
}) {
  const { messages } = useLanguage();

  return (
    <section aria-label={label} className="min-w-0 rounded-md border">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 rounded-t-md border-b bg-muted/50 px-2.5 py-1.5">
        <h3 className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
          {filtered && <Filter aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
          <span className={cn("truncate", filtered && "font-mono")} title={label}>{label}</span>
        </h3>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
          {onEditGroup && <Button type="button" variant="ghost" size="icon-xs" onClick={onEditGroup} aria-label={messages.editGroup} title={messages.editGroup}><Pencil aria-hidden="true" /></Button>}
          <Button type="button" size="xs" variant="outline" onClick={onAdd}><Plus aria-hidden="true" /> {messages.addRule}</Button>
        </div>
      </div>
      {rules.length ? (
        <ul className="divide-y">
          {rules.map(({ rule, index }) => (
            <li key={index} className="flex min-w-0 items-center gap-1 px-2 py-1">
              <Button
                type="button"
                variant="ghost"
                onClick={(event) => onEdit(event, index)}
                aria-label={messages.editFieldRule(rule.field)}
                className="h-auto min-w-0 flex-1 justify-between px-1.5 py-1 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate font-mono text-xs font-medium" title={rule.field}>{rule.field}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground" title={describeRule(rule, messages)}>{describeRule(rule, messages)}</span>
                  {rule.when && <span className="block truncate text-xs font-normal text-muted-foreground" title={describeComparison(rule.when, messages)}>{messages.when} {describeComparison(rule.when, messages)}</span>}
                </span>
                <Pencil aria-hidden="true" className="text-muted-foreground" />
              </Button>
              <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:text-destructive" onClick={() => onRemove(index)} aria-label={messages.removeFieldRule(rule.field)} title={messages.removeRule}>
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2.5 py-3 text-xs text-muted-foreground">{filtered ? messages.noGroupRules : messages.globalRuleHint}</p>
      )}
      {extra}
    </section>
  );
}
