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
      <DropdownMenuLabel className="text-xs text-muted-foreground">{common.language}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        aria-label={common.language}
        value={locale}
        onValueChange={(value) => {
          if (isLocale(value)) setLocale(value);
        }}
      >
        {Object.entries(languages).map(([code, label]) => (
          <DropdownMenuRadioItem key={code} value={code} lang={code}>
            {label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  );
}
