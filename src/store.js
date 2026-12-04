import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const initialSize = 5;

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS museums (
        id TEXT PRIMARY KEY NOT NULL,
        balance INTEGER CHECK (balance >= 0),
        initial_size INTEGER NOT NULL CHECK (initial_size > 0)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS purchased_tiles (
        museum_id TEXT NOT NULL REFERENCES museums(id),
        x INTEGER NOT NULL,
        y INTEGER NOT NULL,
        PRIMARY KEY (museum_id, x, y)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS museum_progress (
        museum_id TEXT PRIMARY KEY NOT NULL REFERENCES museums(id),
        progress TEXT NOT NULL
      ) STRICT;
    `);
    const readMuseum = db.prepare('SELECT balance, initial_size AS initialSize FROM museums WHERE id = ?');
    const readTiles = db.prepare('SELECT x, y FROM purchased_tiles WHERE museum_id = ? ORDER BY y, x');
    const createMuseum = db.prepare('INSERT OR IGNORE INTO museums VALUES (?, ?, ?)');
    const readProgress = db.prepare('SELECT progress FROM museum_progress WHERE museum_id = ?');
    const writeProgress = db.prepare(`INSERT INTO museum_progress VALUES (?, ?)
      ON CONFLICT(museum_id) DO UPDATE SET progress = excluded.progress`);
    const setBalance = db.prepare('UPDATE museums SET balance = ? WHERE id = ?');
    const addTile = db.prepare('INSERT INTO purchased_tiles VALUES (?, ?, ?)');
    const deleteTiles = db.prepare('DELETE FROM purchased_tiles WHERE museum_id = ?');
    const removeRows = ['museum_progress', 'purchased_tiles'].map(table =>
      db.prepare(`DELETE FROM ${table} WHERE museum_id = ?`)).concat(db.prepare('DELETE FROM museums WHERE id = ?'));

    function read(id, startingBalance) {
      const museum = id && readMuseum.get(id);
      if (!museum) return { initialSize, balance: startingBalance, purchasedTiles: [] };
      return { ...museum, purchasedTiles: readTiles.all(id), ...JSON.parse(readProgress.get(id)?.progress ?? '{}') };
    }

    return {
      read,
      update(id, startingBalance, apply) {
        db.exec('BEGIN IMMEDIATE');
        try {
          createMuseum.run(id, startingBalance, initialSize);
          const state = read(id, startingBalance);
          const tileCount = state.purchasedTiles.length;
          const oldTiles = state.purchasedTiles.map(tile => ({ ...tile }));
          const oldBalance = state.balance;
          const oldProgress = readProgress.get(id)?.progress;
          const result = apply(state);
          if (result === false) {
            db.exec('ROLLBACK');
            return false;
          }
          const { balance, initialSize: _size, purchasedTiles, ...progress } = state;
          const serialized = JSON.stringify(progress);
          if (oldProgress !== serialized) writeProgress.run(id, serialized);
          if (balance !== oldBalance) setBalance.run(balance, id);
          // Pingu peut reverrouiller une case : la liste est alors réécrite en entier.
          const kept = purchasedTiles.length >= tileCount && oldTiles.every((tile, index) =>
            tile.x === purchasedTiles[index].x && tile.y === purchasedTiles[index].y);
          if (!kept) deleteTiles.run(id);
          for (const { x, y } of purchasedTiles.slice(kept ? tileCount : 0)) addTile.run(id, x, y);
          db.exec('COMMIT');
          return state;
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      },
      remove(id) {
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const statement of removeRows) statement.run(id);
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      },
      close() {
        db.close();
      }
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
