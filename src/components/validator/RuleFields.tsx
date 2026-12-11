import { useMemo, useState, type RefObject } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import type { ValidatorMessages } from "@/lib/messages";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { displayValue, equalJson, isJsonValue, jsonType, parsePath, valuesAt, type JsonType, type JsonValue } from "@/lib/json-data";
import type { Comparison } from "@/lib/rules";

export function PathField({ id, label, value, options, onChange, placeholder, container, invalid, compact }: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (path: string) => void;
  placeholder?: string;
  container?: RefObject<HTMLDivElement | null>;
  invalid?: boolean;
  compact?: boolean;
}) {
  const { messages } = useLanguage();

  return (
    <div className={compact ? "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2" : "grid gap-1.5"}>
      <Label htmlFor={id} className={compact ? "text-xs text-muted-foreground" : undefined}>{label}</Label>
      <Combobox
        items={options}
        value={options.includes(value) ? value : null}
        inputValue={value}
        onInputValueChange={(path, { reason }) => {
          if (reason === "input-change") onChange(path);
        }}
        onValueChange={(path) => { if (path !== null) onChange(path); }}
      >
        <ComboboxInput
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={compact ? "h-8 bg-background font-mono [&_input]:h-full" : "bg-background font-mono"}
          placeholder={placeholder}
          triggerLabel={messages.showSuggestions(label)}
          showTrigger={options.length > 0}
          autoComplete="off"
          spellCheck={false}
        />
        <ComboboxContent container={container} className="min-w-0">
          <ComboboxEmpty>{messages.noPaths}</ComboboxEmpty>
          <ComboboxList>
            {(path: string) => (
              <ComboboxItem key={path} value={path} className="font-mono text-xs">
                <span className="min-w-0 truncate" title={path}>{path}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

export function SelectInput<T extends string>({ id, value, options, onValueChange }: {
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

export type ValueDraft = { type: JsonType; input: string };

export function valueDraft(value: JsonValue = ""): ValueDraft {
  return { type: jsonType(value), input: typeof value === "string" ? value : displayValue(value) };
}

export function emptyValueDraft(type: JsonType = "string"): ValueDraft {
  const defaults: Record<JsonType, string> = { string: "", number: "", boolean: "true", array: "[]", object: "{}", null: "" };
  return { type, input: defaults[type] };
}

export function readValue({ type, input }: ValueDraft, messages: ValidatorMessages): JsonValue {
  if (type === "string") return input;
  if (type === "null") return null;

  try {
    const value: unknown = JSON.parse(input);
    if (isJsonValue(value) && jsonType(value) === type) return value;
  } catch {
    // The error below covers both invalid syntax and a different JSON type.
  }
  throw new Error(messages.invalidTypeValue(messages.jsonTypes[type]));
}

export function ValueField({ id, label, value, onChange }: {
  id: string;
  label: string;
  value: ValueDraft;
  onChange: (value: ValueDraft) => void;
}) {
  const { messages } = useLanguage();

  return (
    <div className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <div className="grid content-start gap-1.5">
        <Label htmlFor={`${id}-type`}>{messages.valueType}</Label>
        <SelectInput id={`${id}-type`} value={value.type} options={messages.jsonTypes} onValueChange={(type) => onChange(emptyValueDraft(type))} />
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

export function useComparisonDraft(comparison: Comparison | undefined, records: JsonValue[]) {
  const { messages } = useLanguage();
  const [field, setField] = useState(comparison?.field ?? "");
  const [draft, setDraft] = useState<ValueDraft | undefined>(() => comparison ? valueDraft(comparison.equals) : undefined);
  const suggestions = useMemo(() => {
    const values = new Set<JsonValue>();
    for (const value of valuesAt(records, field)) {
      if (value === null || typeof value !== "object") values.add(value);
      if (values.size === 30) break;
    }
    return [...values];
  }, [records, field]);
  const input = draft ?? emptyValueDraft();

  const matchCount = useMemo(() => {
    if (!field || (input.input === "" && input.type !== "null" && !draft)) return;
    try {
      const expected = readValue(input, messages);
      let count = 0;
      for (const value of valuesAt(records, field)) {
        if (equalJson(value, expected)) count++;
      }
      return count;
    } catch {
      return undefined;
    }
  }, [draft, field, input, messages, records]);

  function read(): Comparison {
    if (!parsePath(field)) throw new Error(messages.invalidFilterPath);
    return { field: field.trim(), equals: readValue(input, messages) };
  }

  return { field, setField, input, setDraft, suggestions, matchCount, read };
}

export function ComparisonFields({ id, fieldLabel, valueLabel, fields, draft, container, onChange }: {
  id: string;
  fieldLabel: string;
  valueLabel: string;
  fields: string[];
  draft: ReturnType<typeof useComparisonDraft>;
  container: RefObject<HTMLDivElement | null>;
  onChange: () => void;
}) {
  const { messages } = useLanguage();
  const { field, setField, suggestions, input, setDraft } = draft;
  const selected = suggestions.findIndex((value) => {
    const candidate = valueDraft(value);
    return candidate.type === input.type && candidate.input === input.input;
  });
  return (
    <>
      <PathField id={`${id}-field`} label={fieldLabel} value={field} options={fields} onChange={(next) => {
        setField(next);
        onChange();
      }} placeholder={messages.examplePath("status")} container={container} />
      {suggestions.length > 0 && (
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-suggestion`}>{messages.suggestedValue}</Label>
          <Select value={selected < 0 ? "" : String(selected)} onValueChange={(index) => {
            setDraft(valueDraft(suggestions[Number(index)]));
            onChange();
          }}>
            <SelectTrigger id={`${id}-suggestion`} className="w-full min-w-0"><SelectValue placeholder={messages.chooseValue} /></SelectTrigger>
            <SelectContent position="popper" align="start">
              {suggestions.map((value, index) => <SelectItem key={index} value={String(index)}>{displayValue(value, messages)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      <ValueField id={`${id}-value`} label={valueLabel} value={input} onChange={(next) => { setDraft(next); onChange(); }} />
    </>
  );
}
