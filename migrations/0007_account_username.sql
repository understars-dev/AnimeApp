ALTER TABLE users ADD COLUMN username TEXT;

UPDATE users
SET username = name
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY lower(name) ORDER BY created_at, id) AS duplicate_number
    FROM users
  )
  WHERE duplicate_number = 1
);

UPDATE users
SET username = name || '-' || substr(replace(id, '-', ''), 1, 6)
WHERE username IS NULL;

CREATE UNIQUE INDEX users_username_unique ON users(username COLLATE NOCASE);
