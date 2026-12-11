import { Globe2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { isLocale, languages } from "@/lib/i18n";

export function LanguageMenu() {
  const { common, locale, setLocale } = useLanguage();

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Globe2 aria-hidden="true" className="size-3.5" />
        {common.language}
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup
        aria-label={common.language}
        value={locale}
        onValueChange={(value) => {
          if (isLocale(value)) setLocale(value);
        }}
      >
        {Object.entries(languages).map(([code, { label, flag }]) => (
          <DropdownMenuRadioItem key={code} value={code} lang={code} textValue={label}>
            <span aria-hidden="true" className="w-5 shrink-0 text-center">{flag}</span>
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  );
}
