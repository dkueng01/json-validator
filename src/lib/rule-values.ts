import { isJsonValue, type JsonValue } from "./json-data";

import { toolMessages, type ValidatorMessages } from "./messages";

export type ListMode = "text" | "number" | "json";
export type ListDraft = { mode: ListMode; input: string };

function isTextLine(value: JsonValue): value is string {
  return typeof value === "string" && value.length > 0 && !/[\r\n]/.test(value);
}

export function listDraft(values: JsonValue[], mode?: ListMode, messages = toolMessages.de): ListDraft {
  mode ??= values.every(isTextLine) ? "text" : values.every((value) => typeof value === "number") ? "number" : "json";
  if (mode === "text" && !values.every(isTextLine)) {
    throw new Error(messages.useJsonList);
  }
  if (mode === "number" && !values.every((value) => typeof value === "number")) {
    throw new Error(messages.numberListConversion);
  }
  return { mode, input: mode === "json" ? JSON.stringify(values, null, 2) : values.join("\n") };
}

export function readList({ mode, input }: ListDraft, messages: ValidatorMessages, allowEmpty = false): JsonValue[] {
  const source = input.trim();
  let values: unknown;
  if (mode === "text") {
    values = input.split(/\r?\n/).filter(Boolean);
  } else if (mode === "number" && !source.startsWith("[")) {
    values = source ? source.split(/,|\r?\n/).map((token) => token.trim()).filter(Boolean).map((token) => {
      if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(token)) {
        throw new Error(messages.invalidNumber(token));
      }
      return Number(token);
    }) : [];
  } else {
    try {
      values = source ? JSON.parse(source) : [];
    } catch {
      throw new Error(messages.invalidJsonList);
    }
  }

  if (!Array.isArray(values) || !values.every(isJsonValue)) {
    throw new Error(messages.invalidJsonList);
  }
  if (mode === "number" && !values.every((value) => typeof value === "number")) {
    throw new Error(messages.unquotedNumbers);
  }
  if (!allowEmpty && values.length === 0) throw new Error(messages.emptyList);
  return values;
}

export function changeListMode(draft: ListDraft, mode: ListMode, messages: ValidatorMessages): ListDraft {
  if (mode === draft.mode) return draft;
  if (draft.mode === "text" && mode === "number") {
    return { mode, input: draft.input };
  }
  if (draft.mode === "number" && mode === "text") {
    return listDraft(readList(draft, messages, true).map(String), mode, messages);
  }
  return listDraft(readList(draft, messages, true), mode, messages);
}
