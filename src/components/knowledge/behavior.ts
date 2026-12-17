export const languageOptions = ["English", "Urdu", "Roman Urdu"] as const;
type Language = (typeof languageOptions)[number];
const isLanguage = (value: unknown): value is Language =>
  languageOptions.includes(value as Language);
export function initialBehavior(name: string, saved: unknown) {
  const source = (saved && typeof saved === "object" ? saved : {}) as Record<
    string,
    unknown
  >;
  const legacy = isLanguage(source.language) ? source.language : "English";
  const selected = Array.isArray(source.languages)
    ? languageOptions.filter(
        (language) =>
          source.languages instanceof Array &&
          source.languages.includes(language),
      )
    : [legacy];
  const languages = selected.length ? selected : [legacy];
  return {
    brand: typeof source.brand === "string" ? source.brand : "",
    name: typeof source.name === "string" ? source.name : name,
    tone: typeof source.tone === "string" ? source.tone : "friendly",
    topics: typeof source.topics === "string" ? source.topics : "",
    greeting: typeof source.greeting === "string" ? source.greeting : "",
    fallback: typeof source.fallback === "string" ? source.fallback : "",
    enabled: source.enabled === true,
    languages,
    default_language:
      isLanguage(source.default_language) &&
      languages.includes(source.default_language)
        ? source.default_language
        : languages.includes(legacy)
          ? legacy
          : languages[0],
  };
}
export type BehaviorForm = ReturnType<typeof initialBehavior>;
export function toggleLanguage(
  form: BehaviorForm,
  language: Language,
): BehaviorForm {
  const languages = form.languages.includes(language)
    ? form.languages.filter((item) => item !== language)
    : [...form.languages, language];
  if (!languages.length) return form;
  return {
    ...form,
    languages,
    default_language: languages.includes(form.default_language)
      ? form.default_language
      : languages[0],
  };
}
