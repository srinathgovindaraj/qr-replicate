/**
 * Web-only stub so expo-sqlite WASM / SharedArrayBuffer is never required in browser previews.
 * Native iOS and Android builds continue using database/sqlite.ts (Expo SQLite).
 */
export async function getDatabase(): Promise<null> {
  return null;
}
