import { useRef, useState, type FormEvent } from "react";
import { ChevronRight, Plus, X } from "lucide-react";
import { PathField, readValue, SelectInput, valueDraft, ValueField } from "@/components/validator/RuleFields";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parsePath, type JsonType } from "@/lib/json-data";
import { changeListMode, listDraft, readList } from "@/lib/rule-values";
import { isRule, type Check, type Rule, type RuleScope } from "@/lib/rules";

const LIST_EXAMPLES = { text: "active\npending", number: "1, 2, 3", json: '[1, "active"]' } as const;

type RuleDialogProps = {
  rule?: Rule;
  scope: RuleScope;
  targetLabel: string;
  fields: string[];
  onCancel: () => void;
  onSave: (rule: Rule) => void;
  onCloseFocus: () => void;
};

export function RuleDialog({ rule, scope, targetLabel, fields, onCancel, onSave, onCloseFocus }: RuleDialogProps) {
  const { messages } = useLanguage();
  const dialog = useRef<HTMLDivElement>(null);
  const [field, setField] = useState(rule?.field ?? "");
  const [check, setCheck] = useState<Check>(rule?.check ?? "oneOf");
  const [required, setRequired] = useState(rule && rule.check !== "required" ? Boolean(rule.required) : true);
  const [type, setType] = useState<JsonType>(rule?.check === "type" ? rule.value : "string");
  const [value, setValue] = useState(() => valueDraft(rule?.check === "equals" || rule?.check === "arrayContains" ? rule.value : undefined));
  const [list, setList] = useState(() => listDraft(rule?.check === "oneOf" || rule?.check === "arrayOnly" ? rule.values : []));
  const [reportMissingValues, setReportMissingValues] = useState(rule?.check === "oneOf" && rule.reportMissingValues === true);
  const [text, setText] = useState(rule?.check === "containsText" ? rule.text : "");
  const [min, setMin] = useState(rule?.check === "range" ? String(rule.min ?? "") : "");
  const [max, setMax] = useState(rule?.check === "range" ? String(rule.max ?? "") : "");
  const [itemField, setItemField] = useState(rule?.check === "arrayObject" ? rule.item.field : "");
  const [itemValue, setItemValue] = useState(() => valueDraft(rule?.check === "arrayObject" ? rule.item.equals : ""));
  const [hasCondition, setHasCondition] = useState(Boolean(rule?.when));
  const [conditionField, setConditionField] = useState(rule?.when?.field ?? "");
  const [conditionValue, setConditionValue] = useState(() => valueDraft(rule?.when?.equals));
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (!parsePath(field)) throw new Error(messages.invalidFieldExample);
      if (hasCondition && !parsePath(conditionField)) throw new Error(messages.invalidConditionField);
      if (check === "arrayObject" && !parsePath(itemField)) throw new Error(messages.invalidItemField);

      const base = {
        scope,
        field: field.trim(),
        required: check !== "required" && required ? true : undefined,
        when: hasCondition ? { field: conditionField.trim(), equals: readValue(conditionValue, messages) } : undefined,
      };
      let next: Rule;
      switch (check) {
        case "required": next = { ...base, check }; break;
        case "type": next = { ...base, check, value: type }; break;
        case "equals":
        case "arrayContains": next = { ...base, check, value: readValue(value, messages) }; break;
        case "oneOf": next = {
          ...base,
          check,
          values: readList(list, messages),
          reportMissingValues: scope === "record" && reportMissingValues ? true : undefined,
        }; break;
        case "arrayOnly": next = { ...base, check, values: readList(list, messages) }; break;
        case "containsText": next = { ...base, check, text }; break;
        case "range": next = { ...base, check, min: min ? Number(min) : undefined, max: max ? Number(max) : undefined }; break;
        case "arrayObject": next = { ...base, check, item: { field: itemField.trim(), equals: readValue(itemValue, messages) } }; break;
      }
      if (!isRule(next)) {
        throw new Error(check === "range" ? messages.invalidRange : messages.incompleteRule);
      }
      onSave(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : messages.saveRuleFailed);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent
        ref={dialog}
        showCloseButton={false}
        className="flex max-h-[min(90dvh,44rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 p-0 shadow-xl"
        onCloseAutoFocus={(event) => { event.preventDefault(); onCloseFocus(); }}
      >
        <DialogHeader className="shrink-0 flex-row items-start justify-between rounded-t-lg border-b bg-muted/50 px-4 py-3 text-left">
          <div className="min-w-0">
            <DialogTitle className="text-base leading-normal">{rule ? messages.editRule : messages.addRule}</DialogTitle>
            <DialogDescription className="wrap-anywhere">{targetLabel}</DialogDescription>
          </div>
          <DialogClose asChild><Button type="button" size="icon-sm" variant="ghost" aria-label={messages.closeDialog}><X aria-hidden="true" /></Button></DialogClose>
        </DialogHeader>
        <form onSubmit={save} onChange={() => { if (error) setError(""); }} className="flex min-h-0 flex-1 flex-col">
          <div className="grid gap-4 overflow-y-auto p-4">
            <PathField id="rule-field" label={messages.field} value={field} options={fields} onChange={setField} placeholder={messages.examplePath(scope === "record" ? "status" : "$.source")} container={dialog} />
            <div className="grid gap-1.5">
              <Label htmlFor="rule-check">{messages.check}</Label>
              <SelectInput id="rule-check" value={check} options={messages.checkLabels} onValueChange={(next) => { setCheck(next); setError(""); }} />
            </div>

            {check === "type" && (
              <div className="grid gap-1.5">
                <Label htmlFor="rule-type">{messages.expectedType}</Label>
                <SelectInput id="rule-type" value={type} options={messages.jsonTypes} onValueChange={setType} />
              </div>
            )}
            {(check === "equals" || check === "arrayContains") && <ValueField id="rule-value" label={messages.expectedValue} value={value} onChange={setValue} />}
            {check === "equals" && value.type === "array" && <p className="text-xs text-muted-foreground">{messages.exactArrayHint}</p>}
            {(check === "oneOf" || check === "arrayOnly") && (
              <div className="grid gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-list-mode">{messages.valueFormat}</Label>
                  <SelectInput id="rule-list-mode" value={list.mode} options={messages.listModes} onValueChange={(mode) => {
                    try {
                      setList(changeListMode(list, mode, messages));
                      setError("");
                    } catch (cause) {
                      if (cause instanceof Error) setError(cause.message);
                    }
                  }} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-list">{messages.allowedValues}</Label>
                  <Textarea id="rule-list" rows={3} spellCheck={false} aria-describedby="rule-list-hint" className="min-h-20 font-mono" placeholder={LIST_EXAMPLES[list.mode]} value={list.input} onChange={(event) => setList({ ...list, input: event.currentTarget.value })} />
                  <p id="rule-list-hint" className="text-xs text-muted-foreground">{messages.listHints[list.mode]}</p>
                </div>
                {scope === "record" && check === "oneOf" && (
                  <div className="flex items-start gap-2 rounded-md border bg-muted/20 p-2.5">
                    <Checkbox
                      id="rule-missing-values"
                      className="mt-0.5"
                      checked={reportMissingValues}
                      aria-describedby="rule-missing-values-hint"
                      onCheckedChange={(checked) => setReportMissingValues(checked === true)}
                    />
                    <div className="grid gap-1">
                      <Label htmlFor="rule-missing-values" className="cursor-pointer leading-snug">{messages.reportMissing}</Label>
                      <p id="rule-missing-values-hint" className="text-xs text-muted-foreground">{messages.reportMissingHint}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
            {check === "containsText" && (
              <div className="grid gap-1.5">
                <Label htmlFor="rule-text">{messages.requiredText}</Label>
                <Input id="rule-text" value={text} onChange={(event) => setText(event.currentTarget.value)} />
              </div>
            )}
            {check === "range" && (
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-min">{messages.minInclusive}</Label>
                  <Input id="rule-min" type="number" step="any" value={min} onChange={(event) => setMin(event.currentTarget.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-max">{messages.maxInclusive}</Label>
                  <Input id="rule-max" type="number" step="any" value={max} onChange={(event) => setMax(event.currentTarget.value)} />
                </div>
              </div>
            )}
            {check === "arrayObject" && (
              <div className="grid gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-item-field">{messages.fieldInObject}</Label>
                  <Input id="rule-item-field" spellCheck={false} className="font-mono" placeholder={messages.examplePath("type")} value={itemField} onChange={(event) => setItemField(event.currentTarget.value)} />
                </div>
                <ValueField id="rule-item-value" label={messages.valueToFind} value={itemValue} onChange={setItemValue} />
              </div>
            )}

            <Collapsible defaultOpen={hasCondition || (!required && check !== "required")} className="border-t pt-2">
              <CollapsibleTrigger asChild>
                <Button type="button" variant="ghost" size="sm" className="group -ml-2 text-muted-foreground">
                  <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" aria-hidden="true" /> {messages.moreOptions}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="grid gap-3 pt-2">
                {check !== "required" && (
                  <div className="flex items-center gap-2">
                    <Checkbox id="rule-required" checked={required} onCheckedChange={(checked) => setRequired(checked === true)} />
                    <Label htmlFor="rule-required" className="cursor-pointer leading-snug">{messages.fieldRequired}</Label>
                  </div>
                )}
                {hasCondition ? (
                  <div className="grid gap-2 rounded-md border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">{messages.conditionHint}</p>
                    <PathField id="condition-field" label={messages.conditionField} value={conditionField} options={fields} onChange={setConditionField} container={dialog} />
                    <ValueField id="condition-value" label={messages.filterValue} value={conditionValue} onChange={setConditionValue} />
                    <Button type="button" size="xs" variant="ghost" className="justify-self-start" onClick={() => { setHasCondition(false); setError(""); }}>{messages.removeCondition}</Button>
                  </div>
                ) : (
                  <Button type="button" size="xs" variant="outline" className="justify-self-start" onClick={() => setHasCondition(true)}>
                    <Plus aria-hidden="true" /> {messages.addCondition}
                  </Button>
                )}
              </CollapsibleContent>
            </Collapsible>
            {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="shrink-0 flex-row justify-end rounded-b-lg border-t bg-muted/30 px-4 py-3">
            <DialogClose asChild><Button type="button" variant="outline" size="sm">{messages.cancel}</Button></DialogClose>
            <Button type="submit" size="sm">{messages.saveRule}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
