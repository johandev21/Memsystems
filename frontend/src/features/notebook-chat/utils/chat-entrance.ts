export const CHAT_ENTRANCE_CLASS = "";

export function chatEntranceDelay(index: number): number {
  return index < 4 ? index * 35 : 0;
}
