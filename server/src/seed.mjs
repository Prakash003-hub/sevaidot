import fs from 'node:fs';
import { DB_FILE, ensureDirectories, saveDb } from './db.mjs';
import { buildSeedDatabase } from './seedData.mjs';

const force = process.argv.includes('--force');

ensureDirectories();
if (fs.existsSync(DB_FILE) && !force) {
  console.log('[seed] Database already exists at', DB_FILE, '(use --force to reset).');
  process.exit(0);
}

const seed = buildSeedDatabase();
saveDb(seed);
console.log('[seed] Seeded local database at', DB_FILE);
