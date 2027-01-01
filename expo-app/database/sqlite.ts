import * as SQLite from 'expo-sqlite';

import { APP_INFO } from '@/constants/app';
import {
  CREATE_SETTINGS_TABLE_SQL,
  CREATE_TICKETS_INDEX_SQL,
  CREATE_TICKETS_TABLE_SQL,
} from '@/database/schema';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Opens and initializes the local SQLite database exactly once per app session.
 * All data stays strictly on the device.
 */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }
  if (!initPromise) {
    initPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(APP_INFO.databaseName);
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await db.execAsync(CREATE_TICKETS_TABLE_SQL);
      await db.execAsync(CREATE_TICKETS_INDEX_SQL);
      await db.execAsync(CREATE_SETTINGS_TABLE_SQL);
      dbInstance = db;
      return db;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
