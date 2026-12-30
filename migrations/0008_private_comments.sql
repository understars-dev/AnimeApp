ALTER TABLE anime_ratings ADD COLUMN private_comment TEXT NOT NULL DEFAULT '';
ALTER TABLE watchlist_items ADD COLUMN private_comment TEXT NOT NULL DEFAULT '';
