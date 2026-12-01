/** Lembretes agendados não existem no navegador: tudo aqui é inerte. */
export const AndroidImportance = { DEFAULT: 3 } as const;
export const SchedulableTriggerInputTypes = { DAILY: 'daily', WEEKLY: 'weekly', TIME_INTERVAL: 'timeInterval' } as const;

const denied = { granted: false, status: 'denied' as const, canAskAgain: false };

export function setNotificationHandler(_handler: unknown): void {}
export async function setNotificationChannelAsync(_id: string, _channel: unknown): Promise<void> {}
export async function getPermissionsAsync() {
  return denied;
}
export async function requestPermissionsAsync() {
  return denied;
}
export async function getAllScheduledNotificationsAsync(): Promise<{ identifier: string }[]> {
  return [];
}
export async function cancelScheduledNotificationAsync(_id: string): Promise<void> {}
export async function scheduleNotificationAsync(_request: unknown): Promise<string> {
  return '';
}
