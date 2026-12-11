import { toolMessages, type ValidatorMessages } from "./messages";

export type JsonValue = null | boolean | string | number | JsonValue[] | JsonObject;
export type JsonObject = { [key: string]: JsonValue };
export type Path = (string | number)[];

export const JSON_TYPES = ["string", "number", "boolean", "object", "array", "null"] as const;
export type JsonType = (typeof JSON_TYPES)[number];
export type JsonInputError = "emptyInput" | "invalidInput";

export function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function jsonType(value: JsonValue): JsonType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value as Exclude<JsonType, "array" | "null">;
}

export function parseJson(input: string): { ok: true; value: JsonValue } | { ok: false; error: JsonInputError } {
  const source = input.replace(/^\uFEFF/, "").trim();
  if (!source) return { ok: false, error: "emptyInput" };

  try {
    return { ok: true, value: JSON.parse(source) };
  } catch {
    return { ok: false, error: "invalidInput" };
  }
}

const PROPERTY = /^[A-Za-z_$][\w$]*$/;

export function formatPath(path: Path) {
  return "$" + path.map((part) => {
    if (typeof part === "number") return `[${part}]`;
    return PROPERTY.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`;
  }).join("");
}

export function parsePath(input: string): Path | null {
  const source = input.trim();
  if (!source) return null;

  let offset = 0;
  const parts: Path = [];
  if (source === "$" || source.startsWith("$.") || source.startsWith("$[")) {
    offset = 1;
  } else if (!source.startsWith("[")) {
    const head = /^[A-Za-z_$][\w$]*/.exec(source)?.[0];
    if (!head) return null;
    parts.push(head);
    offset = head.length;
  }

  const segment = /\.([A-Za-z_$][\w$]*)|\[(0|[1-9]\d*|"(?:[^"\\]|\\.)*")\]/gy;
  while (offset < source.length) {
    segment.lastIndex = offset;
    const match = segment.exec(source);
    if (!match) return null;

    if (match[1]) {
      parts.push(match[1]);
    } else if (match[2].startsWith('"')) {
      try {
        parts.push(JSON.parse(match[2]));
      } catch {
        return null;
      }
    } else {
      const index = Number(match[2]);
      if (!Number.isSafeInteger(index)) return null;
      parts.push(index);
    }
    offset = segment.lastIndex;
  }

  return parts;
}

export function getAt(value: JsonValue, path: Path): JsonValue | undefined {
  let current: JsonValue | undefined = value;
  for (const part of path) {
    if (typeof part === "number" && Array.isArray(current)) {
      current = current[part];
    } else if (typeof part === "string" && isObject(current) && Object.hasOwn(current, part)) {
      current = (current as JsonObject)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

export function* valuesAt(roots: JsonValue[], field: string) {
  const path = parsePath(field);
  if (!path) return;
  for (const root of roots) {
    const value = getAt(root, path);
    if (value !== undefined) yield value;
  }
}

export function suggestPaths(roots: JsonValue[], mode: "fields" | "arrays") {
  const suggestions = new Set<string>();

  for (const root of roots) {
    const pending: { value: JsonValue; path: Path }[] = [{ value: root, path: [] }];
    while (pending.length) {
      const { value, path } = pending.pop()!;
      if (mode === "arrays" ? Array.isArray(value) : path.length > 0) {
        const absolute = formatPath(path);
        suggestions.add(mode === "arrays" || path[0] === "$" ? absolute : absolute.replace(/^\$\.?/, ""));
        if (suggestions.size >= 150) return [...suggestions];
      }

      if (isObject(value)) {
        for (const key of Object.keys(value).reverse()) {
          pending.push({ value: (value as JsonObject)[key], path: [...path, key] });
        }
      } else if (mode === "arrays" && Array.isArray(value)) {
        for (let index = value.length - 1; index >= 0; index--) {
          const child = value[index];
          if (child !== null && typeof child === "object") {
            pending.push({ value: child, path: [...path, index] });
          }
        }
      }
    }
  }
  return [...suggestions];
}

export function isJsonValue(value: unknown): value is JsonValue {
  const pending: unknown[] = [value];
  while (pending.length) {
    const entry = pending.pop();
    if (entry === null || typeof entry === "string" || typeof entry === "boolean") continue;
    if (typeof entry === "number" && Number.isFinite(entry)) continue;
    if (Array.isArray(entry) || isObject(entry)) {
      for (const child of Object.values(entry)) pending.push(child);
    } else {
      return false;
    }
  }
  return true;
}

export function equalJson(left: JsonValue, right: JsonValue) {
  const pending: [JsonValue, JsonValue][] = [[left, right]];
  while (pending.length) {
    const [actual, expected] = pending.pop()!;
    if (actual === expected) continue;
    if (Array.isArray(actual) && Array.isArray(expected) && actual.length === expected.length) {
      for (let index = 0; index < actual.length; index++) pending.push([actual[index], expected[index]]);
    } else if (isObject(actual) && isObject(expected)) {
      const keys = Object.keys(expected);
      if (Object.keys(actual).length !== keys.length) return false;
      for (const key of keys) {
        if (!Object.hasOwn(actual, key)) return false;
        pending.push([(actual as JsonObject)[key], (expected as JsonObject)[key]]);
      }
    } else {
      return false;
    }
  }
  return true;
}

export function displayValue(value: JsonValue | undefined, messages: ValidatorMessages = toolMessages.de) {
  if (value === undefined) return messages.missingField;
  if (typeof value === "number") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return messages.deepValue;
  }
}
