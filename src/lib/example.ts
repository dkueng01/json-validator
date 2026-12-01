import type { RuleSet } from "./rules";

export const EXAMPLE_INPUT = JSON.stringify({
  source: "crm",
  data: {
    customers: [
      { id: 101, type: "private", status: "active", quantity: 3, roles: ["reader"] },
      { id: 102, type: "business", status: "hold", quantity: 12, roles: ["reader", "editor"] },
      { id: 103, type: "business", companyName: "Alpen GmbH", status: "active", quantity: "24", roles: ["reader"] },
    ],
  },
}, null, 2);

export const EXAMPLE_RULE_SET: RuleSet = {
  version: 1,
  name: "Kundenimport",
  arrayPath: "$.data.customers",
  rules: [
    { scope: "record", field: "status", check: "oneOf", values: ["pending", "active", "archived"], required: true },
    { scope: "record", field: "companyName", check: "type", value: "string", required: true, when: { field: "type", equals: "business" } },
    { scope: "record", field: "quantity", check: "range", min: 1, max: 100, required: true },
    { scope: "document", field: "$.source", check: "equals", value: "crm", required: true },
  ],
};
