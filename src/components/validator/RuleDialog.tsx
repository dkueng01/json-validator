import { useRef, useState, type FormEvent } from "react";
import { ChevronRight, Plus, X } from "lucide-react";
import { PathField, readValue, SelectInput, valueDraft, ValueField } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { JSON_TYPES, parsePath, type JsonType } from "@/lib/json-data";
import { changeListMode, listDraft, LIST_MODES, readList } from "@/lib/rule-values";
import { CHECK_LABELS, isRule, type Check, type Rule, type RuleScope } from "@/lib/rules";

const LIST_HINTS = {
  text: "Ein Textwert pro Zeile. Anführungszeichen werden als Teil des Texts gespeichert.",
  number: "Trenne Zahlen mit Kommas oder Zeilenumbrüchen. Dezimalzahlen verwenden einen Punkt.",
  json: "Verwende ein JSON-Array für gemischte Typen, etwa [1, \"active\"].",
} as const;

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
      if (!parsePath(field)) throw new Error("Gib einen gültigen Feldpfad ein, etwa profile.country.");
      if (hasCondition && !parsePath(conditionField)) throw new Error("Gib einen gültigen Feldpfad für den zusätzlichen Filter ein.");
      if (check === "arrayObject" && !parsePath(itemField)) throw new Error("Gib das Feld im gesuchten Array-Objekt an.");

      const base = {
        scope,
        field: field.trim(),
        required: check !== "required" && required ? true : undefined,
        when: hasCondition ? { field: conditionField.trim(), equals: readValue(conditionValue) } : undefined,
      };
      let next: Rule;
      switch (check) {
        case "required": next = { ...base, check }; break;
        case "type": next = { ...base, check, value: type }; break;
        case "equals":
        case "arrayContains": next = { ...base, check, value: readValue(value) }; break;
        case "oneOf": next = {
          ...base,
          check,
          values: readList(list),
          reportMissingValues: scope === "record" && reportMissingValues ? true : undefined,
        }; break;
        case "arrayOnly": next = { ...base, check, values: readList(list) }; break;
        case "containsText": next = { ...base, check, text }; break;
        case "range": next = { ...base, check, min: min ? Number(min) : undefined, max: max ? Number(max) : undefined }; break;
        case "arrayObject": next = { ...base, check, item: { field: itemField.trim(), equals: readValue(itemValue) } }; break;
      }
      if (!isRule(next)) {
        throw new Error(check === "range" ? "Gib mindestens eine Grenze ein. Das Minimum muss kleiner oder gleich dem Maximum sein." : "Ergänze die Angaben für diese Regel.");
      }
      onSave(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Die Regel konnte nicht gespeichert werden.");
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
            <DialogTitle className="text-base leading-normal">{rule ? "Regel bearbeiten" : "Regel hinzufügen"}</DialogTitle>
            <DialogDescription className="wrap-anywhere">{targetLabel}</DialogDescription>
          </div>
          <DialogClose asChild><Button type="button" size="icon-sm" variant="ghost" aria-label="Dialog schließen"><X aria-hidden="true" /></Button></DialogClose>
        </DialogHeader>
        <form onSubmit={save} onChange={() => { if (error) setError(""); }} className="flex min-h-0 flex-1 flex-col">
          <div className="grid gap-4 overflow-y-auto p-4">
            <PathField id="rule-field" label="Feld" value={field} options={fields} onChange={setField} placeholder={scope === "record" ? "z. B. status" : "z. B. $.source"} container={dialog} />
            <div className="grid gap-1.5">
              <Label htmlFor="rule-check">Prüfung</Label>
              <SelectInput id="rule-check" value={check} options={CHECK_LABELS} onValueChange={(next) => { setCheck(next); setError(""); }} />
            </div>

            {check === "type" && (
              <div className="grid gap-1.5">
                <Label htmlFor="rule-type">Erwarteter Typ</Label>
                <SelectInput id="rule-type" value={type} options={JSON_TYPES} onValueChange={setType} />
              </div>
            )}
            {(check === "equals" || check === "arrayContains") && <ValueField id="rule-value" label="Erwarteter Wert" value={value} onChange={setValue} />}
            {check === "equals" && value.type === "array" && <p className="text-xs text-muted-foreground">Bei Arrays müssen Werte und Reihenfolge übereinstimmen.</p>}
            {(check === "oneOf" || check === "arrayOnly") && (
              <div className="grid gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-list-mode">Wertformat</Label>
                  <SelectInput id="rule-list-mode" value={list.mode} options={LIST_MODES} onValueChange={(mode) => {
                    try {
                      setList(changeListMode(list, mode));
                      setError("");
                    } catch (cause) {
                      if (cause instanceof Error) setError(cause.message);
                    }
                  }} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-list">Erlaubte Werte</Label>
                  <Textarea id="rule-list" rows={3} spellCheck={false} aria-describedby="rule-list-hint" className="min-h-20 font-mono" placeholder={LIST_EXAMPLES[list.mode]} value={list.input} onChange={(event) => setList({ ...list, input: event.currentTarget.value })} />
                  <p id="rule-list-hint" className="text-xs text-muted-foreground">{LIST_HINTS[list.mode]}</p>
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
                      <Label htmlFor="rule-missing-values" className="cursor-pointer leading-snug">Fehlende erlaubte Werte melden</Label>
                      <p id="rule-missing-values-hint" className="text-xs text-muted-foreground">Zeigt im Prüfbericht einen Hinweis für erlaubte Werte, die in den passenden Datensätzen fehlen.</p>
                    </div>
                  </div>
                )}
              </div>
            )}
            {check === "containsText" && (
              <div className="grid gap-1.5">
                <Label htmlFor="rule-text">Enthaltener Text</Label>
                <Input id="rule-text" value={text} onChange={(event) => setText(event.currentTarget.value)} />
              </div>
            )}
            {check === "range" && (
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-min">Minimum (inklusive)</Label>
                  <Input id="rule-min" type="number" step="any" value={min} onChange={(event) => setMin(event.currentTarget.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-max">Maximum (inklusive)</Label>
                  <Input id="rule-max" type="number" step="any" value={max} onChange={(event) => setMax(event.currentTarget.value)} />
                </div>
              </div>
            )}
            {check === "arrayObject" && (
              <div className="grid gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="rule-item-field">Feld im Array-Objekt</Label>
                  <Input id="rule-item-field" spellCheck={false} className="font-mono" placeholder="z. B. type" value={itemField} onChange={(event) => setItemField(event.currentTarget.value)} />
                </div>
                <ValueField id="rule-item-value" label="Gesuchter Wert" value={itemValue} onChange={setItemValue} />
              </div>
            )}

            <Collapsible defaultOpen={hasCondition || (!required && check !== "required")} className="border-t pt-2">
              <CollapsibleTrigger asChild>
                <Button type="button" variant="ghost" size="sm" className="group -ml-2 text-muted-foreground">
                  <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" aria-hidden="true" /> Weitere Optionen
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="grid gap-3 pt-2">
                {check !== "required" && (
                  <div className="flex items-center gap-2">
                    <Checkbox id="rule-required" checked={required} onCheckedChange={(checked) => setRequired(checked === true)} />
                    <Label htmlFor="rule-required" className="cursor-pointer leading-snug">Feld muss vorhanden sein</Label>
                  </div>
                )}
                {hasCondition ? (
                  <div className="grid gap-2 rounded-md border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">Diese Regel wird nur geprüft, wenn das Filterfeld exakt den Filterwert enthält.</p>
                    <PathField id="condition-field" label="Zusätzliches Filterfeld" value={conditionField} options={fields} onChange={setConditionField} container={dialog} />
                    <ValueField id="condition-value" label="Filterwert" value={conditionValue} onChange={setConditionValue} />
                    <Button type="button" size="xs" variant="ghost" className="justify-self-start" onClick={() => { setHasCondition(false); setError(""); }}>Filter entfernen</Button>
                  </div>
                ) : (
                  <Button type="button" size="xs" variant="outline" className="justify-self-start" onClick={() => setHasCondition(true)}>
                    <Plus aria-hidden="true" /> Zusätzlichen Filter hinzufügen
                  </Button>
                )}
              </CollapsibleContent>
            </Collapsible>
            {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="shrink-0 flex-row justify-end rounded-b-lg border-t bg-muted/30 px-4 py-3">
            <DialogClose asChild><Button type="button" variant="outline" size="sm">Abbrechen</Button></DialogClose>
            <Button type="submit" size="sm">Regel speichern</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
