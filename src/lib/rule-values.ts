import { isJsonValue, jsonType, type JsonType, type JsonValue } from "./json-data";

export const LIST_MODES = { text: "Textwerte", number: "Zahlen", json: "JSON-Liste" } as const;
export type ListMode = keyof typeof LIST_MODES;
export type ListDraft = { mode: ListMode; input: string };

function isTextLine(value: JsonValue): value is string {
  return typeof value === "string" && value.length > 0 && !/[\r\n]/.test(value);
}

export function listModeForType(type: JsonType | undefined): ListMode {
  if (type === undefined || type === "string") return "text";
  return type === "number" ? "number" : "json";
}

export function listDraft(values: JsonValue[], mode?: ListMode): ListDraft {
  mode ??= values.every(isTextLine) ? "text" : values.every((value) => typeof value === "number") ? "number" : "json";
  if (mode === "text" && !values.every(isTextLine)) {
    throw new Error("Für diese Werte eignet sich das Format JSON-Liste.");
  }
  if (mode === "number" && !values.every((value) => typeof value === "number")) {
    throw new Error("Die Liste enthält Text oder andere JSON-Werte. Füge reine Zahlen im Zahlenformat ein oder wähle JSON-Liste.");
  }
  return { mode, input: mode === "json" ? JSON.stringify(values, null, 2) : values.join("\n") };
}

export function readList({ mode, input }: ListDraft, allowEmpty = false): JsonValue[] {
  const source = input.trim();
  let values: unknown;
  if (mode === "text") {
    values = input.split(/\r?\n/).filter(Boolean);
  } else if (mode === "number" && !source.startsWith("[")) {
    values = source ? source.split(/,|\r?\n/).map((token) => token.trim()).filter(Boolean).map((token) => {
      if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(token)) {
        throw new Error(`„${token}“ ist keine Zahl. Verwende z. B. 840, 940 oder 12.5.`);
      }
      return Number(token);
    }) : [];
  } else {
    try {
      values = source ? JSON.parse(source) : [];
    } catch {
      throw new Error("Gib eine gültige JSON-Liste ein, z. B. [840, 940].");
    }
  }

  if (!Array.isArray(values) || !values.every(isJsonValue)) {
    throw new Error("Gib eine gültige JSON-Liste ein, z. B. [840, 940].");
  }
  if (mode === "number" && !values.every((value) => typeof value === "number")) {
    throw new Error("Die Liste braucht Zahlen ohne Anführungszeichen, z. B. [840, 940].");
  }
  if (!allowEmpty && values.length === 0) throw new Error("Gib mindestens einen erlaubten Wert ein.");
  return values;
}

export function changeListMode(draft: ListDraft, mode: ListMode): ListDraft {
  if (mode === draft.mode) return draft;
  if (draft.mode === "text" && mode === "number") {
    return { mode, input: draft.input };
  }
  if (draft.mode === "number" && mode === "text") {
    return listDraft(readList(draft, true).map(String), mode);
  }
  return listDraft(readList(draft, true), mode);
}
