const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, copyFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { DatabaseSync } = require('node:sqlite');
const { scryptSync } = require('node:crypto');

async function start(t, prepare) {
    const dir = mkdtempSync(path.join(tmpdir(), 'kitsune-auth-'));
    for (const file of ['server.js', 'local-usernames.js', 'public-assets.js', 'auth.html', 'auth.js'])
        copyFileSync(path.join(__dirname, '..', file), path.join(dir, file));
    if (prepare) prepare(path.join(dir, 'kitsune.db'));
    const child = spawn(process.execPath, ['server.js'], { cwd: dir, env: { ...process.env, PORT: '0' } });
    const exited = once(child, 'exit');
    t.after(async () => {
        child.kill();
        await exited;
        rmSync(dir, { recursive: true, force: true });
    });
    let output = '';
    const base = await new Promise((resolve, reject) => {
        child.stdout.on('data', chunk => {
            output += chunk;
            const match = output.match(/Kitsune: http:\/\/localhost:(\d+)/);
            if (match) resolve(`http://127.0.0.1:${match[1]}`);
        });
        child.stderr.on('data', chunk => output += chunk);
        child.on('error', reject);
        child.on('exit', code => reject(new Error(`Server exited (${code}): ${output}`)));
    });
    async function api(route, method = 'GET', data, cookie) {
        const response = await fetch(`${base}/api/${route}`, {
            method, headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
            body: data ? JSON.stringify(data) : undefined
        });
        return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
    }
    return { api, base, dir };
}

test('Node registers and logs in with the username payload used by the browser', { timeout: 15000 }, async t => {
    const { api, base } = await start(t);
    const password = 'test-password';
    const registered = await api('auth/register', 'POST', { username: '  Кицунэ  ', password });
    assert.equal(registered.status, 201);
    assert.deepEqual(registered.data.user, { id: registered.data.user.id, name: 'Кицунэ', username: 'кицунэ' });
    assert.ok(registered.cookie);
    assert.deepEqual((await api('auth/session', 'GET', undefined, registered.cookie)).data.user, registered.data.user);
    assert.equal((await api('auth/register', 'POST', { username: 'КИЦУНЭ', password })).status, 409);
    assert.equal((await api('auth/register', 'POST', { username: ' ', password })).status, 400);
    assert.equal((await api('auth/register', 'POST', { username: 'a'.repeat(31), password })).status, 400);
    assert.equal((await api('auth/register', 'POST', { username: 'other', password: 'short' })).status, 400);
    assert.equal((await api('auth/login', 'POST', { username: 'Кицунэ', password: 'wrong' })).status, 401);
    assert.equal((await api('auth/logout', 'POST', undefined, registered.cookie)).status, 200);
    assert.equal((await api('auth/session', 'GET', undefined, registered.cookie)).data.user, null);
    const loggedIn = await api('auth/login', 'POST', { username: ' КИЦУНЭ ', password });
    assert.equal(loggedIn.status, 200);
    assert.deepEqual(loggedIn.data.user, registered.data.user);
    assert.equal((await fetch(`${base}/auth.html`)).status, 200);
    assert.equal((await fetch(`${base}/auth.js`)).status, 200);
    assert.equal((await fetch(`${base}/kitsune.db`)).status, 404);
    assert.equal((await fetch(`${base}/server.js`)).status, 404);
});

test('Existing users, duplicate names, old passwords, email login and sessions survive migration', { timeout: 15000 }, async t => {
    const { api, dir } = await start(t, file => {
        const db = new DatabaseSync(file);
        db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
            CREATE TABLE favorite_anime (user_id TEXT NOT NULL, anime_id TEXT NOT NULL, position INTEGER NOT NULL, PRIMARY KEY(user_id,anime_id));`);
        const insert = db.prepare('INSERT INTO users (id,name,email,password_hash,salt) VALUES (?,?,?,?,?)');
        const salt = 'test-salt';
        for (const [id, name, email, password] of [['1','Лиса','first@example.test','old123'], ['2','ЛИСА','second@example.test','old456'], ['3','second@example.test','third@example.test','old789']])
            insert.run(id, name, email, scryptSync(password, salt, 64).toString('hex'), salt);
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run('legacy-session', '1', Date.now() + 600000);
        db.prepare('INSERT INTO favorite_anime VALUES (?,?,?)').run('1', 'frieren', 0);
        db.close();
    });
    assert.deepEqual((await api('auth/session', 'GET', undefined, 'kitsune_session=legacy-session')).data.user, { id:'1', name:'Лиса', username:'лиса' });
    assert.deepEqual((await api('favorite-anime', 'GET', undefined, 'kitsune_session=legacy-session')).data.favorites, ['frieren']);
    assert.equal((await api('auth/login', 'POST', { username:'ЛИСА', password:'old123' })).data.user.id, '1');
    const duplicate = await api('auth/login', 'POST', { username:'лиса-2', password:'old456' });
    assert.equal(duplicate.data.user.id, '2');
    assert.equal((await api('auth/login', 'POST', { username:'second@example.test', password:'old456' })).data.user.id, '2');
    assert.equal((await api('auth/login', 'POST', { username:'second@example.test-2', password:'old789' })).data.user.id, '3');
    assert.equal((await api('auth/register', 'POST', { username:'first@example.test', password:'test-password' })).status, 409);
    const db = new DatabaseSync(path.join(dir, 'kitsune.db'));
    const before = db.prepare('SELECT id,username,password_hash FROM users ORDER BY id').all();
    require('../local-usernames').migrateUsernames(db);
    assert.deepEqual(db.prepare('SELECT id,username,password_hash FROM users ORDER BY id').all(), before);
    db.close();
});
