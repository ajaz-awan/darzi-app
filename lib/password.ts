// Very small guard against passwords that are guessed first.
const COMMON = new Set([
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321", "password", "password1",
  "qwertyui", "qwerty123", "iloveyou", "abcd1234", "abc12345", "03001234567", "pakistan", "pakistan1",
]);
export const MIN_PASSWORD = 8;
export function weakPassword(pw: string): boolean {
  const p = pw.toLowerCase();
  return COMMON.has(p) || new Set(p).size <= 2;
}
