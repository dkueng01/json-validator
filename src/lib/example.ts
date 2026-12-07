import type { RuleSet } from "./rules";

export const EXAMPLE_INPUT = JSON.stringify([
  { id: "1001", name: "Alpha", type: "standard", priority: 1, status: "active", source: "import" },
  { id: "1002", name: "Beta", type: "standard", priority: 2, status: "pending", source: "manual" },
  { id: "1003", name: "Gamma", type: "standard", priority: "2", status: "active", source: "import" },
  { id: "1004", name: "Delta", type: "archived", status: "inactive" },
  { id: "1005", name: "Epsilon", type: "draft", status: "pending" },
], null, 2);

export const EXAMPLE_RULE_SET: RuleSet = {
  version: 2,
  name: "Beispielprüfung",
  arrayPath: "$",
  rules: [],
  groups: [{
    filter: { field: "type", equals: "standard" },
    rules: [
      { scope: "record", field: "priority", check: "oneOf", values: [1, 2, 3], required: true, reportMissingValues: true },
      { scope: "record", field: "status", check: "oneOf", values: ["active", "pending"], required: true },
      { scope: "record", field: "source", check: "oneOf", values: ["import", "manual"], required: true },
    ],
  }],
};
