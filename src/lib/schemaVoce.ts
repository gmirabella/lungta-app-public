export const SCHEMA_VOCE = `
  CREATE TABLE IF NOT EXISTS voce (
    id TEXT PRIMARY KEY,
    tipo TEXT NOT NULL,
    tradizione TEXT,
    famiglia TEXT,
    stato TEXT NOT NULL,
    json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_voce_tipo ON voce(tipo);
  CREATE TABLE IF NOT EXISTS kb_versione (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    versione TEXT NOT NULL
  );
`;
