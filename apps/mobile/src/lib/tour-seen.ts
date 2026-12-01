export type TourId = 'lessons' | 'notebook' | 'dictionary' | 'dictionaryHint' | 'alphabets' | 'particles' | 'notebookHint' | 'gameTour' | 'guided';

const IDS: readonly string[] = ['lessons', 'notebook', 'dictionary', 'dictionaryHint', 'alphabets', 'particles', 'notebookHint', 'gameTour', 'guided'];

/** Chave de armazenamento por usuário; o SecureStore só aceita letras, números, ponto, hífen e sublinhado. */
export const tourKey = (userId: string): string => `tectalk.tour.${userId.replace(/[^A-Za-z0-9._-]/g, '_')}`;

/** Lê a lista salva, ignorando qualquer coisa que não seja um id de tutorial conhecido. */
export function parseSeen(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string' && IDS.includes(item));
  } catch {
    return [];
  }
}

export function withSeen(list: string[], id: TourId): string[] {
  return list.includes(id) ? list : [...list, id];
}
