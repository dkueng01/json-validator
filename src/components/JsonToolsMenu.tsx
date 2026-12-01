import { ArrowUpRight, ChevronDown, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const tools = [
  { id: "explorer", label: "JSON Explorer", href: "https://json-explorer-bay.vercel.app/" },
  { id: "query", label: "JSON Query Tool", href: "https://json-query-tool.vercel.app/" },
  { id: "anonymizer", label: "JSON Anonymizer", href: "https://json-anonymizer.vercel.app/" },
  { id: "validator", label: "JSON Validator", href: "https://json-validator-wine.vercel.app/" },
] as const;

type JsonTool = (typeof tools)[number]["id"];

export function JsonToolsMenu({ currentTool }: { currentTool: JsonTool }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="text-xs data-[state=open]:bg-accent">
          <LayoutGrid aria-hidden="true" className="size-3.5" />
          JSON-Tools
          <ChevronDown aria-hidden="true" className="size-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {tools.filter(({ id }) => id !== currentTool).map(({ id, label, href }) => (
          <DropdownMenuItem key={id} asChild className="cursor-pointer justify-between">
            <a href={href} target="_blank" rel="noopener noreferrer">
              {label}
              <span className="sr-only"> (öffnet in einem neuen Tab)</span>
              <ArrowUpRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
