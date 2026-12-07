import { useRef, useState, type FormEvent } from "react";
import { ComparisonFields, useComparisonDraft } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { JsonValue } from "@/lib/json-data";
import { isCountRule, type CountRule } from "@/lib/rules";

export function CountRuleDialog({ rule, targetLabel, fields, records, onCancel, onCloseFocus, onSave }: {
  rule?: CountRule;
  targetLabel: string;
  fields: string[];
  records: JsonValue[];
  onCancel: () => void;
  onCloseFocus: () => void;
  onSave: (rule: CountRule) => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const draft = useComparisonDraft(rule?.match, records);
  const [expected, setExpected] = useState(rule ? String(rule.expected) : "");
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const next = { match: draft.read(), expected: Number(expected) };
      if (!expected.trim() || !isCountRule(next)) throw new Error("Gib als erwartete Anzahl eine ganze Zahl ab 0 ein.");
      onSave(next);
    } catch (cause) {
      if (cause instanceof Error) setError(cause.message);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent
        ref={dialog}
        showCloseButton={false}
        className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 p-0 shadow-xl"
        onCloseAutoFocus={(event) => { event.preventDefault(); onCloseFocus(); }}
      >
        <DialogHeader className="shrink-0 rounded-t-lg border-b bg-muted/50 px-4 py-3 text-left">
          <DialogTitle className="text-base leading-normal">{rule ? "Anzahlregel bearbeiten" : "Anzahlregel hinzufügen"}</DialogTitle>
          <DialogDescription className="wrap-anywhere">{targetLabel}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="grid gap-4 overflow-y-auto p-4">
            <ComparisonFields id="count" fieldLabel="Feld" valueLabel="Zu zählender Wert" fields={fields} draft={draft} container={dialog} onChange={() => setError("")} />
            <div className="grid gap-1.5">
              <Label htmlFor="count-expected">Erwartete Anzahl</Label>
              <Input id="count-expected" type="number" min={0} step={1} placeholder="z. B. 24" value={expected} onChange={(event) => {
                setExpected(event.currentTarget.value);
                setError("");
              }} />
              <p className="text-xs text-muted-foreground">Gezählt werden Datensätze, deren Feld exakt den gewählten Wert enthält.</p>
              {draft.matchCount !== undefined && records.length > 0 && (
                <p role="status" className="text-xs text-muted-foreground">{draft.matchCount} passende Datensätze in den geladenen Daten.</p>
              )}
            </div>
            {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter className="shrink-0 flex-row justify-end rounded-b-lg border-t bg-muted/30 px-4 py-3">
            <DialogClose asChild><Button type="button" variant="outline" size="sm">Abbrechen</Button></DialogClose>
            <Button type="submit" size="sm">Anzahlregel speichern</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
