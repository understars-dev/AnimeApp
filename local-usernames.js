const normalizeUsername = value => value.trim().toLocaleLowerCase('ru');

// Preserve legacy user IDs, password hashes, sessions and related records.
// Reserve existing emails so a username cannot shadow another account's login.
function migrateUsernames(db) {
    db.exec('BEGIN IMMEDIATE');
    try {
        if (!db.prepare('PRAGMA table_info(users)').all().some(column => column.name === 'username'))
            db.exec('ALTER TABLE users ADD COLUMN username TEXT');
        const users = db.prepare('SELECT id,name,email,username FROM users ORDER BY created_at,id').all();
        const emails = new Map(users.map(user => [normalizeUsername(user.email), user.id]));
        const assigned = new Set(users.filter(user => user.username != null).map(user => normalizeUsername(user.username)));
        const update = db.prepare('UPDATE users SET username=? WHERE id=?');
        for (const user of users) {
            if (user.username != null)
                continue;
            const base = (normalizeUsername(user.name) || 'user').slice(0, 30);
            let username = base, number = 2;
            while (assigned.has(username) || (emails.has(username) && emails.get(username) !== user.id)) {
                const suffix = `-${number++}`;
                username = base.slice(0, 30 - suffix.length) + suffix;
            }
            update.run(username, user.id);
            assigned.add(username);
        }
        db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username COLLATE NOCASE)');
        db.exec('COMMIT');
    }
    catch (error) {
        db.exec('ROLLBACK');
        throw error;
    }
}

module.exports = { migrateUsernames, normalizeUsername };
