-- The Daily Grind Café — cloud database (Neon Postgres, free tier)
-- Run once in the Neon SQL Editor. One row per app: the whole app
-- state lives in a single JSONB document, exactly the shape the site
-- already keeps in localStorage (see js/store.js seedState). This app
-- shares the table with the other business systems; each system gets
-- its own row under its own app id (this one: 'cafe-management-system').

CREATE TABLE IF NOT EXISTS app_state (
  app        TEXT PRIMARY KEY,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
