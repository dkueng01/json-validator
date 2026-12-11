import { ChevronDown, Columns3, PanelRight, Rows3, SlidersHorizontal } from "lucide-react";
import type { Ref } from "react";
import { LanguageMenu } from "@/components/LanguageMenu";
import { useLanguage } from "@/components/LanguageProvider";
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
  { value: "columns", icon: Columns3 },
  { value: "rows", icon: Rows3 },
  { value: "output", icon: PanelRight },
] as const;

type ViewControlsProps = {
  view: WorkspaceView;
  onLayoutChange: (layout: WorkspaceLayout) => void;
  onPaneChange: (pane: WorkspacePane, visible: boolean) => void;
  onIntroChange: (visible: boolean) => void;
  triggerRef: Ref<HTMLButtonElement>;
};

export function ViewControls({ view, onLayoutChange, onPaneChange, onIntroChange, triggerRef }: ViewControlsProps) {
  const { common, messages } = useLanguage();
  const layoutLabels = {
    columns: common.columns,
    rows: common.rows,
    output: common.focusOutput(messages.panes.output),
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" ref={triggerRef} className="text-xs data-[state=open]:bg-accent">
          <SlidersHorizontal aria-hidden="true" className="size-3.5" />
          {common.settings}
          <ChevronDown aria-hidden="true" className="size-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{common.layout}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          aria-label={common.layout}
          value={view.layout}
          onValueChange={(value) => {
            const layout = layouts.find((layout) => layout.value === value);
            if (layout) onLayoutChange(layout.value);
          }}
        >
          {layouts.map(({ value, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} onSelect={(event) => event.preventDefault()}>
              <Icon aria-hidden="true" />
              {layoutLabels[value]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">{common.visibility}</DropdownMenuLabel>
        {WORKSPACE_PANES.map((pane) => (
          <DropdownMenuCheckboxItem
            key={pane}
            checked={view.panes[pane]}
            onCheckedChange={(checked) => onPaneChange(pane, checked)}
            onSelect={(event) => event.preventDefault()}
          >
            {messages.panes[pane]}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuCheckboxItem
          checked={view.showIntro}
          onCheckedChange={onIntroChange}
          onSelect={(event) => event.preventDefault()}
        >
          {common.intro}
        </DropdownMenuCheckboxItem>
        <LanguageMenu />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
