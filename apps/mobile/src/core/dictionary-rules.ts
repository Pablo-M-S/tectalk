export interface DictionaryRow {
  termId: string;
  text: string;
  reading: string | null;
  romanization: string | null;
  meaning: string;
  definition: string;
  memorized: boolean;
}

/** Ordem alfabética pelo termo no idioma estudado, respeitando acentos e maiúsculas. */
export function sortEntries<T extends { text: string }>(rows: T[], locale: string): T[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  return [...rows].sort((a, b) => collator.compare(a.text, b.text));
}

/** Termos já vistos: os que têm cartão de revisão (lições, níveis, prática) e os que entraram no caderno. */
export function studiedIds(cardTermIds: string[], notebookTermIds: string[]): Set<string> {
  return new Set([...cardTermIds, ...notebookTermIds]);
}
