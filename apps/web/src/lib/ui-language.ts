export type UiLanguage = "pt-BR" | "en-US";
export type UiDictionary = Readonly<Record<string, string>>;
export type UiValues = Readonly<Record<string, string | number>>;

export function normalizeUiLanguage(value: unknown): UiLanguage {
  return value === "en-US" ? "en-US" : "pt-BR";
}

export function translateUiText(
  language: UiLanguage,
  source: string,
  dictionary: UiDictionary,
  values: UiValues = {},
): string {
  const template = language === "en-US" ? dictionary[source] ?? source : source;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}
