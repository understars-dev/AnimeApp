CREATE TABLE IF NOT EXISTS anime_ratings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10),
  year TEXT NOT NULL DEFAULT '',
  imdb_url TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 1 CHECK (views >= 1),
  comment TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, name),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS anime_ratings_user_score ON anime_ratings(user_id,score DESC,position);
