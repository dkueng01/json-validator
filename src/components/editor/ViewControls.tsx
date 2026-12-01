import { ChevronDown, Columns3, PanelRight, Rows3, SlidersHorizontal } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  WORKSPACE_PANES,
  type WorkspaceLayout,
  type WorkspacePane,
  type WorkspaceView,
} from "@/lib/workspace-view";

const layouts = [
  { value: "columns", label: "Nebeneinander", icon: Columns3 },
  { value: "rows", label: "Untereinander", icon: Rows3 },
  { value: "output", label: "Prüfbericht im Fokus", icon: PanelRight },
] as const;

const paneIds = Object.keys(WORKSPACE_PANES) as WorkspacePane[];

type ViewControlsProps = {
  view: WorkspaceView;
  onLayoutChange: (layout: WorkspaceLayout) => void;
  onPaneChange: (pane: WorkspacePane, visible: boolean) => void;
  onIntroChange: (visible: boolean) => void;
  triggerRef: Ref<HTMLButtonElement>;
};

export function ViewControls({ view, onLayoutChange, onPaneChange, onIntroChange, triggerRef }: ViewControlsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" ref={triggerRef} className="text-xs data-[state=open]:bg-accent">
          <SlidersHorizontal aria-hidden="true" className="size-3.5" />
          Ansicht
          <ChevronDown aria-hidden="true" className="size-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Layout</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          aria-label="Layout"
          value={view.layout}
          onValueChange={(value) => {
            const layout = layouts.find((layout) => layout.value === value);
            if (layout) onLayoutChange(layout.value);
          }}
        >
          {layouts.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} onSelect={(event) => event.preventDefault()}>
              <Icon aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Sichtbarkeit</DropdownMenuLabel>
        {paneIds.map((pane) => (
          <DropdownMenuCheckboxItem
            key={pane}
            checked={view.panes[pane]}
            onCheckedChange={(checked) => onPaneChange(pane, checked)}
            onSelect={(event) => event.preventDefault()}
          >
            {WORKSPACE_PANES[pane]}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuCheckboxItem
          checked={view.showIntro}
          onCheckedChange={onIntroChange}
          onSelect={(event) => event.preventDefault()}
        >
          Titel und Beschreibung
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
