"use client";

import type { ReactNode } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { EyeOff } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type CodeEditorProps = {
  value: string;
  onChange?: (value: string) => void;
  onMount?: OnMount;
  readOnly?: boolean;
  label: string;
  onHide: () => void;
  error?: string | null;
  metaInfo?: ReactNode;
  actions?: ReactNode;
};

export function CodeEditor({
  value,
  onChange,
  onMount,
  readOnly = false,
  label,
  onHide,
  error,
  metaInfo,
  actions,
}: CodeEditorProps) {
  const { common } = useLanguage();
  return (
    <section
      aria-label={label}
      className={cn("flex h-full min-h-0 flex-col overflow-hidden rounded-md border bg-background shadow-sm", error && "border-destructive/50")}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b bg-muted/50 px-2.5 py-1.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</h2>
        <div className="flex items-center gap-2">
          {metaInfo && <div className="text-xs text-muted-foreground">{metaInfo}</div>}
          {actions}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground"
            onClick={onHide}
            aria-label={common.hidePane(label)}
            title={common.hidePane(label)}
          >
            <EyeOff aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1 bg-[#1e1e1e]">
        <Editor
          height="100%"
          defaultLanguage="json"
          value={value}
          onChange={onChange && ((nextValue) => onChange(nextValue ?? ""))}
          onMount={onMount}
          theme="vs-dark"
          loading={(
            <Textarea
              aria-label={common.editorLabel(label)}
              className="h-full resize-none rounded-none border-0 bg-transparent font-mono text-[13px] leading-5 text-white focus-visible:ring-inset"
              readOnly={readOnly}
              value={value}
              onChange={(event) => onChange?.(event.currentTarget.value)}
              spellCheck={false}
            />
          )}
          options={{
            ariaLabel: common.editorLabel(label),
            readOnly,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            fontSize: 13,
            lineNumbers: "on",
            automaticLayout: true,
            wordWrap: "on",
            formatOnPaste: !readOnly,
          }}
        />

        {error && (
          <div className="absolute inset-x-2 bottom-2 z-10 max-h-[50%] overflow-auto break-words rounded border border-red-400/50 bg-[#302122] p-2 text-xs text-red-200">
            {error}
          </div>
        )}
      </div>
    </section>
  );
}
