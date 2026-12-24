-- Khaaos Run — estado sincronizado de Guildas (Lucas, 2026-12-24).
-- Documento versionado único: contas de jogador, guildas, membros,
-- hierarquia, trincheiras, chat e mural. Revisão = lock otimista.
CREATE TABLE IF NOT EXISTS guild_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  doc JSONB NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
