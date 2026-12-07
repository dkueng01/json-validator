import type { RuleSet } from "./rules";

export const EXAMPLE_INPUT = JSON.stringify([
  { id: "1001", CfgID_s: "Batten", CFLength_i: 1000, V_LightColor: "TL840", V_Bal: "V_HF" },
  { id: "1002", CfgID_s: "Batten", CFLength_i: 1500, V_LightColor: "TL940", V_Bal: "V_HFI" },
  { id: "1003", CfgID_s: "Batten", CFLength_i: "1500", V_LightColor: "TL840", V_Bal: "V_HF" },
  { id: "1004", CfgID_s: "Track", CFLength_i: 2400 },
  { id: "1005", CfgID_s: "Diffuser", CFLength_i: 2500 },
], null, 2);

export const EXAMPLE_RULE_SET: RuleSet = {
  version: 2,
  name: "Leuchtenfamilie · Beispiel",
  arrayPath: "$",
  rules: [],
  countRules: [],
  groups: [{
    filter: { field: "CfgID_s", equals: "Batten" },
    rules: [
      { scope: "record", field: "CFLength_i", check: "oneOf", values: [1000, 1500], required: true },
      { scope: "record", field: "V_LightColor", check: "oneOf", values: ["TL840", "TL940"], required: true },
      { scope: "record", field: "V_Bal", check: "oneOf", values: ["V_HF", "V_HFI"], required: true },
    ],
    countRules: [{ match: { field: "V_Bal", equals: "V_HF" }, expected: 2 }],
  }],
};
