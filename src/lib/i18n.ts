export const languages = {
  de: { label: "Deutsch", flag: "🇩🇪" },
  en: { label: "English", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  es: { label: "Español", flag: "🇪🇸" },
};

export type Locale = keyof typeof languages;
export const DEFAULT_LOCALE: Locale = "de";

export function isLocale(value: string | null): value is Locale {
  return value !== null && Object.hasOwn(languages, value);
}

const de = {
  language: "Sprache",
  settings: "Einstellungen",
  layout: "Layout",
  columns: "Nebeneinander",
  rows: "Untereinander",
  focusOutput: (pane: string) => `${pane} im Fokus`,
  visibility: "Sichtbarkeit",
  intro: "Titel und Beschreibung",
  workspace: "JSON-Arbeitsbereich",
  showAllPanes: "Alle Fenster einblenden",
  hidePane: (pane: string) => `${pane} ausblenden`,
  resize: (isColumn: boolean, before: string, after: string) =>
    `${isColumn ? "Breite" : "Höhe"} zwischen ${before} und ${after} ändern`,
  editorLabel: (pane: string) => `Editor für ${pane}`,
  tools: "JSON-Tools",
  newTab: "(öffnet in einem neuen Tab)",
};

export const commonMessages: Record<Locale, typeof de> = {
  de,
  en: {
    language: "Language",
    settings: "Settings",
    layout: "Layout",
    columns: "Side by side",
    rows: "Stacked",
    focusOutput: (pane) => `Focus on ${pane}`,
    visibility: "Visibility",
    intro: "Title and description",
    workspace: "JSON workspace",
    showAllPanes: "Show all panes",
    hidePane: (pane) => `Hide ${pane}`,
    resize: (isColumn, before, after) =>
      `Adjust ${isColumn ? "width" : "height"} between ${before} and ${after}`,
    editorLabel: (pane) => `Editor for ${pane}`,
    tools: "JSON tools",
    newTab: "(opens in a new tab)",
  },
  es: {
    language: "Idioma",
    settings: "Ajustes",
    layout: "Distribución",
    columns: "En columnas",
    rows: "En filas",
    focusOutput: (pane) => `Destacar: ${pane}`,
    visibility: "Visibilidad",
    intro: "Título y descripción",
    workspace: "Espacio de trabajo JSON",
    showAllPanes: "Mostrar todos los paneles",
    hidePane: (pane) => `Ocultar ${pane}`,
    resize: (isColumn, before, after) =>
      `Ajustar ${isColumn ? "el ancho" : "la altura"} entre ${before} y ${after}`,
    editorLabel: (pane) => `Editor de ${pane}`,
    tools: "Herramientas JSON",
    newTab: "(se abre en una pestaña nueva)",
  },
};
