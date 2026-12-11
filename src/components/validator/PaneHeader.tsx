import type { ReactNode } from "react";
import { EyeOff } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";

export function PaneHeader({ label, onHide, children }: { label: string; onHide: () => void; children?: ReactNode }) {
  const { common } = useLanguage();

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b bg-muted/50 px-2.5 py-1.5">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h2>
      <div className="ml-auto flex items-center gap-1.5">
        {children}
        <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground" onClick={onHide} aria-label={common.hidePane(label)} title={common.hidePane(label)}>
          <EyeOff aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
