/** Display names of the language ids used in code listings and fenced code blocks. */
const LANGUAGE_LABELS: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  python: 'Python',
  py: 'Python',
  java: 'Java',
  csharp: 'C# (.NET)',
  cs: 'C# (.NET)',
  c: 'C',
  sql: 'SQL',
  css: 'CSS',
  json: 'JSON',
  bash: 'Bash',
};

/** The name to show for a language id, or null when it is unknown or missing. */
export function languageLabel(language: string | undefined): string | null {
  return (language && LANGUAGE_LABELS[language.toLowerCase()]) || null;
}
