import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { displayValue, isJsonValue, JSON_TYPES, jsonType, parsePath, type JsonType, type JsonValue } from "@/lib/json-data";
import { CHECK_LABELS, isRule, type Check, type Rule, type RuleScope } from "@/lib/rules";

type ValueDraft = { type: JsonType; input: string };
type ListDraft = { mode: "text" | "json"; input: string };

function toValueDraft(value: JsonValue = ""): ValueDraft {
  const type = jsonType(value);
  return { type, input: typeof value === "string" ? value : displayValue(value) };
}

function toListDraft(values: JsonValue[] = []): ListDraft {
  return values.every((value) => typeof value === "string" && value.length > 0 && !/[\r\n]/.test(value))
    ? { mode: "text", input: values.join("\n") }
    : { mode: "json", input: JSON.stringify(values, null, 2) };
}

function readValue({ type, input }: ValueDraft): JsonValue {
  if (type === "string") return input;
  if (type === "null") return null;
  if (type === "boolean") return input === "true";
  if (type === "number") {
    const number = Number(input);
    if (input.trim() && Number.isFinite(number)) return number;
    throw new Error("Gib eine gültige Zahl ein.");
  }

  try {
    const value: unknown = JSON.parse(input);
    if (isJsonValue(value) && jsonType(value) === type) return value;
  } catch {
    // Show the same guidance for a syntax error or an incompatible type.
  }
  throw new Error(type === "array" ? "Gib ein gültiges JSON-Array ein." : "Gib ein gültiges JSON-Objekt ein.");
}

function readList({ mode, input }: ListDraft): JsonValue[] {
  if (mode === "text") {
    const values = input.split(/\r?\n/).filter((line) => line.length > 0);
    if (values.length) return values;
    throw new Error("Gib mindestens einen erlaubten Wert ein.");
  }

  try {
    const value: unknown = JSON.parse(input);
    if (Array.isArray(value) && value.length > 0 && value.every(isJsonValue)) return value;
  } catch {
    // Both cases need a JSON list containing at least one entry.
  }
  throw new Error("Gib eine JSON-Liste mit mindestens einem Wert ein.");
}

function SelectInput<T extends string>({ id, value, options, onValueChange }: {
  id: string;
  value: T;
  options: Readonly<Record<T, string>>;
  onValueChange: (value: T) => void;
}) {
  return (
    <Select value={value} onValueChange={(next) => onValueChange(next as T)}>
      <SelectTrigger id={id} className="w-full min-w-0 bg-background">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start" collisionPadding={12}>
        {(Object.keys(options) as T[]).map((option) => (
          <SelectItem key={option} value={option}>{options[option]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ValueField({ id, label, value, onChange }: {
  id: string;
  label: string;
  value: ValueDraft;
  onChange: (value: ValueDraft) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <div className="grid content-start gap-1.5">
        <Label htmlFor={`${id}-type`}>Werttyp</Label>
        <SelectInput id={`${id}-type`} value={value.type} options={JSON_TYPES} onValueChange={(type) => {
          const input = type === "boolean" ? "true" : type === "array" ? "[]" : type === "object" ? "{}" : "";
          onChange({ type, input });
        }} />
      </div>
      {value.type !== "null" && (
        <div className="grid content-start gap-1.5">
          <Label htmlFor={id}>{label}</Label>
          {value.type === "boolean" ? (
            <SelectInput id={id} value={value.input} options={{ true: "true", false: "false" }} onValueChange={(input) => onChange({ ...value, input })} />
          ) : value.type === "array" || value.type === "object" ? (
            <Textarea id={id} spellCheck={false} rows={3} className="font-mono" value={value.input} onChange={(event) => onChange({ ...value, input: event.currentTarget.value })} />
          ) : (
            <Input id={id} type={value.type === "number" ? "number" : "text"} step="any" value={value.input} onChange={(event) => onChange({ ...value, input: event.currentTarget.value })} />
          )}
        </div>
      )}
    </div>
  );
}

type RuleDialogProps = {
  rule?: Rule;
  documentFields: string[];
  recordFields: string[];
  defaultScope: RuleScope;
  onCancel: () => void;
  onSave: (rule: Rule) => void;
  onCloseFocus: () => void;
};

export function RuleDialog({ rule, documentFields, recordFields, defaultScope, onCancel, onSave, onCloseFocus }: RuleDialogProps) {
  const [scope, setScope] = useState(rule?.scope ?? defaultScope);
  const [field, setField] = useState(rule?.field ?? "");
  const [check, setCheck] = useState<Check>(rule?.check ?? "required");
  const [required, setRequired] = useState(rule ? Boolean(rule.required) : true);
  const [type, setType] = useState<JsonType>(rule?.check === "type" ? rule.value : "string");
  const [value, setValue] = useState(() => toValueDraft(rule?.check === "equals" || rule?.check === "arrayContains" ? rule.value : ""));
  const [list, setList] = useState(() => toListDraft(rule?.check === "oneOf" || rule?.check === "arrayOnly" ? rule.values : []));
  const [text, setText] = useState(rule?.check === "containsText" ? rule.text : "");
  const [min, setMin] = useState(rule?.check === "range" ? String(rule.min ?? "") : "");
  const [max, setMax] = useState(rule?.check === "range" ? String(rule.max ?? "") : "");
  const [itemField, setItemField] = useState(rule?.check === "arrayObject" ? rule.item.field : "");
  const [itemValue, setItemValue] = useState(() => toValueDraft(rule?.check === "arrayObject" ? rule.item.equals : ""));
  const [hasCondition, setHasCondition] = useState(Boolean(rule?.when));
  const [conditionField, setConditionField] = useState(rule?.when?.field ?? "");
  const [conditionValue, setConditionValue] = useState(() => toValueDraft(rule?.when ? rule.when.equals : ""));
  const [error, setError] = useState("");
  const fields = scope === "document" ? documentFields : recordFields;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (!parsePath(field)) throw new Error("Gib einen gültigen Feldpfad ein, etwa profile.country.");
      if (hasCondition && !parsePath(conditionField)) throw new Error("Gib einen gültigen Feldpfad für die Wenn-Bedingung ein.");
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
        case "oneOf":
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
        showCloseButton={false}
        className="flex max-h-[min(90dvh,44rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 shadow-xl"
        onCloseAutoFocus={(event) => { event.preventDefault(); onCloseFocus(); }}
      >
        <DialogHeader className="shrink-0 flex-row items-start justify-between border-b bg-muted/50 px-4 py-3 text-left">
          <div>
            <DialogTitle className="text-base leading-normal">{rule ? "Regel bearbeiten" : "Regel hinzufügen"}</DialogTitle>
            <DialogDescription>Wähle ein Feld und die passende Prüfung.</DialogDescription>
          </div>
          <DialogClose asChild><Button type="button" size="icon-sm" variant="ghost" aria-label="Dialog schließen"><X aria-hidden="true" /></Button></DialogClose>
        </DialogHeader>
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="grid gap-4 overflow-y-auto p-4">
            <datalist id="rule-field-paths">{fields.map((path) => <option key={path} value={path} />)}</datalist>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="grid gap-1.5">
                <Label htmlFor="rule-scope">Gilt für</Label>
                <SelectInput id="rule-scope" value={scope} options={{ record: "Jeden Datensatz", document: "Das ganze Dokument" }} onValueChange={setScope} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rule-field">Feldpfad</Label>
                <Input id="rule-field" list="rule-field-paths" placeholder={scope === "record" ? "z. B. status" : "z. B. $.data"} spellCheck={false} className="font-mono" value={field} onChange={(event) => setField(event.currentTarget.value)} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rule-check">Prüfung</Label>
              <SelectInput id="rule-check" value={check} options={CHECK_LABELS} onValueChange={setCheck} />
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
              <div className="grid gap-1.5">
                <Label htmlFor="rule-list-mode">Eingabeformat</Label>
                <SelectInput id="rule-list-mode" value={list.mode} options={{ text: "Textwerte, einer pro Zeile", json: "JSON-Liste für beliebige Typen" }} onValueChange={(mode) => {
                  if (mode === "json") {
                    setList({ mode, input: JSON.stringify(list.input.split(/\r?\n/).filter(Boolean), null, 2) });
                  } else {
                    try {
                      const values = readList(list);
                      if (values.every((entry) => typeof entry === "string" && entry.length > 0 && !/[\r\n]/.test(entry))) {
                        setList({ mode, input: values.join("\n") });
                      } else {
                        setError("Für gemischte Werte und leeren Text bleibt das JSON-Format aktiv.");
                      }
                    } catch {
                      if (!list.input.trim() || list.input.trim() === "[]") setList({ mode, input: "" });
                      else setError("Korrigiere die JSON-Liste vor dem Formatwechsel.");
                    }
                  }
                }} />
                <Label htmlFor="rule-list" className="mt-1">Erlaubte Werte</Label>
                <Textarea id="rule-list" rows={4} spellCheck={false} className="font-mono" placeholder={list.mode === "text" ? "pending\nactive\narchived" : '["active", 42, true]'} value={list.input} onChange={(event) => setList({ ...list, input: event.currentTarget.value })} />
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
            {check !== "required" && (
              <div className="flex items-center gap-2">
                <Checkbox id="rule-required" checked={required} onCheckedChange={(checked) => setRequired(checked === true)} />
                <Label htmlFor="rule-required" className="cursor-pointer leading-snug">Feld muss vorhanden sein</Label>
              </div>
            )}
            <div className="grid gap-3 border-t pt-3">
              <div className="flex items-center gap-2">
                <Checkbox id="rule-has-condition" checked={hasCondition} onCheckedChange={(checked) => setHasCondition(checked === true)} />
                <Label htmlFor="rule-has-condition" className="cursor-pointer leading-snug">Nur anwenden, wenn ein Feld einem Wert entspricht</Label>
              </div>
              {hasCondition && (
                <>
                  <div className="grid gap-1.5">
                    <Label htmlFor="condition-field">Feld für die Wenn-Bedingung</Label>
                    <Input id="condition-field" list="rule-field-paths" spellCheck={false} className="font-mono" placeholder="z. B. customerType" value={conditionField} onChange={(event) => setConditionField(event.currentTarget.value)} />
                  </div>
                  <ValueField id="condition-value" label="Vergleichswert" value={conditionValue} onChange={setConditionValue} />
                </>
              )}
            </div>
            {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="shrink-0 flex-row justify-end border-t bg-muted/30 px-4 py-3">
            <DialogClose asChild><Button type="button" variant="outline" size="sm">Abbrechen</Button></DialogClose>
            <Button type="submit" size="sm">Regel speichern</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
