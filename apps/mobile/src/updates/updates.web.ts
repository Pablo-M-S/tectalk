/** Na web a atualização é publicar o site de novo; nada de OTA. */
export const isEnabled = false;
export const channel: string | null = null;
export const updateId: string | null = null;

export function useUpdates(): { isUpdateAvailable: boolean; isUpdatePending: boolean } {
  return { isUpdateAvailable: false, isUpdatePending: false };
}

export async function checkForUpdateAsync(): Promise<{ isAvailable: boolean }> {
  return { isAvailable: false };
}

export async function fetchUpdateAsync(): Promise<void> {}

export async function reloadAsync(): Promise<void> {
  if (typeof window !== 'undefined') window.location.reload();
}
