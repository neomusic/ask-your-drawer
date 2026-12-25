import { defineConfig } from 'drizzle-kit';

/**
 * drizzle-kit serve solo in sviluppo, per due cose:
 *
 *   npm run db:studio  -> apre un browser sul database locale
 *   npm run db:diff    -> genera in ./drizzle l'SQL del diff tra schema.ts e DB
 *
 * Le migrazioni applicate a runtime NON sono quelle di drizzle-kit: sono i
 * blocchi SQL in src/server/db/migrations.ts, applicati dal runner in
 * src/server/db/migrate.ts. Quando modifichi schema.ts, usa `db:diff` per
 * ottenere l'SQL e aggiungilo come nuova voce in migrations.ts.
 */
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: `${process.env.DATA_DIR ?? './.data'}/ask-your-drawer.db`,
  },
});
