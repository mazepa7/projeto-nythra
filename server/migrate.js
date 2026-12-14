const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

async function migrate(database = db) {
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(file => /^\d+_[a-z0-9_-]+\.sql$/i.test(file))
    .sort();

  await database.query(`CREATE TABLE IF NOT EXISTS nythra_schema_migrations (
      migration VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

  const appliedMigrations = [];
  for (const file of files) {
    const applied = await database.query(
      'SELECT 1 FROM nythra_schema_migrations WHERE migration = $1',
      [file]
    );
    if (applied.rowCount) continue;

    const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    if (typeof database.exec === 'function') await database.exec(migrationSql);
    else await database.query(migrationSql);
    await database.query(
      'INSERT INTO nythra_schema_migrations (migration) VALUES ($1) ON CONFLICT DO NOTHING',
      [file]
    );
    appliedMigrations.push(file);
  }

  return appliedMigrations;
}

if (require.main === module) {
  migrate()
    .then(applied => {
      applied.forEach(file => console.log(`Migração aplicada: ${file}`));
      console.log('Banco atualizado. Contas existentes precisam confirmar o e-mail.');
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => db.end());
}

module.exports = migrate;
