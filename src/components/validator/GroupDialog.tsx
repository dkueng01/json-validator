import { useRef, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { ComparisonFields, useComparisonDraft } from "@/components/validator/RuleFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { JsonValue } from "@/lib/json-data";
import type { Comparison } from "@/lib/rules";

type GroupDialogProps = {
  filter?: Comparison;
  migratingRules?: number;
  fields: string[];
  records: JsonValue[];
  onCancel: () => void;
  onCloseFocus: () => void;
  onSave: (filter: Comparison) => void;
  onDelete?: () => void;
};

export function GroupDialog({ filter, migratingRules, fields, records, onCancel, onCloseFocus, onSave, onDelete }: GroupDialogProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const draft = useComparisonDraft(filter, records);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      onSave(draft.read());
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
          <DialogTitle className="text-base leading-normal">
            {deleting ? "Regelgruppe löschen?" : migratingRules !== undefined ? "Regel als Gruppenfilter verwenden" : onDelete ? "Gruppenfilter bearbeiten" : "Regelgruppe hinzufügen"}
          </DialogTitle>
          <DialogDescription>
            {deleting
              ? "Der Filter und die Regeln dieser Gruppe werden gelöscht."
              : migratingRules !== undefined
                ? `Diese Regel wird zum Filter. Die übrigen Regeln aus „Alle Datensätze“ (${migratingRules}) werden in die Gruppe übernommen.`
                : "Die Regeln dieser Gruppe werden für Datensätze geprüft, deren Filterfeld exakt den gewählten Wert enthält."}
          </DialogDescription>
        </DialogHeader>
        {deleting ? (
          <DialogFooter className="flex-row justify-end p-3">
            <Button type="button" size="sm" variant="outline" onClick={() => setDeleting(false)}>Zurück</Button>
            <Button type="button" size="sm" variant="destructive" onClick={onDelete}>Gruppe löschen</Button>
          </DialogFooter>
        ) : (
          <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
            <div className="grid gap-4 overflow-y-auto p-4">
              <ComparisonFields id="group" fieldLabel="Filterfeld" valueLabel="Filterwert" fields={fields} draft={draft} container={dialog} onChange={() => setError("")} />
              {draft.matchCount !== undefined && records.length > 0 && (
                <p role="status" className="text-xs text-muted-foreground">{draft.matchCount} von {records.length} geladenen Datensätzen passen zum Filter.</p>
              )}
              {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter className="shrink-0 flex-row flex-wrap justify-end rounded-b-lg border-t bg-muted/30 px-4 py-3">
              {onDelete && (
                <Button type="button" size="sm" variant="ghost" className="mr-auto text-destructive hover:text-destructive" onClick={() => setDeleting(true)}>
                  <Trash2 aria-hidden="true" /> Löschen
                </Button>
              )}
              <DialogClose asChild><Button type="button" variant="outline" size="sm">Abbrechen</Button></DialogClose>
              <Button type="submit" size="sm">{migratingRules !== undefined ? "Regeln in Gruppe übernehmen" : "Gruppe speichern"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
