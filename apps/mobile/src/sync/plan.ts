import type { ManifestTrack } from './types';

/**
 * Decide o que baixar: trilhas que o aparelho não tem ou cuja versão mudou. As do idioma que a
 * pessoa estuda vêm primeiro, para o app ficar útil offline o quanto antes.
 */
export function planDownloads(
  remote: ManifestTrack[],
  local: Record<string, number>,
  preferredLanguage?: string,
): ManifestTrack[] {
  return remote
    .filter((track) => local[track.slug] === undefined || local[track.slug] !== track.version)
    .sort((a, b) => {
      const rank = (track: ManifestTrack) => (track.targetLanguage === preferredLanguage ? 0 : 1);
      return rank(a) - rank(b);
    });
}
