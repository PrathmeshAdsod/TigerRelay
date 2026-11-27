import { DatabaseSync } from 'node:sqlite'
export function openProducer(file: string) {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS register(key TEXT PRIMARY KEY, data TEXT NOT NULL);`)
  function emit() {
    return Number(
      db
        .prepare('INSERT INTO events(at) VALUES(?)')
        .run(new Date().toISOString()).lastInsertRowid,
    )
  }
  return { emit, close: () => db.close() }
}
