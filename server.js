const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { migrateUsernames, normalizeUsername } = require('./local-usernames');
const publicAssets = new Set(require('./public-assets'));
const root = __dirname;
function loadEnvFile() {
    try {
        const contents = fs.readFileSync(path.join(root, '.env'), 'utf8');
        for (const line of contents.split(/\r?\n/)) {
            const entry = line.trim().replace(/^export\s+/, '');
            if (!entry || entry.startsWith('#'))
                continue;
            const separator = entry.indexOf('=');
            if (separator < 1)
                continue;
            const key = entry.slice(0, separator).trim();
            if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || process.env[key] !== undefined)
                continue;
            let value = entry.slice(separator + 1).trim();
            if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
                value = value.slice(1, -1);
            else
                value = value.replace(/\s+#.*$/, '');
            process.env[key] = value;
        }
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            console.error('Не удалось прочитать .env:', error.message);
    }
}
loadEnvFile();
const db = new DatabaseSync(path.join(root, 'kitsune.db'));
const animeCatalog = [
    [
        'frieren',
        'Провожающая в последний путь Фрирен',
        'фэнтези, приключения, меланхоличный темп'
    ],
    [
        'fullmetal',
        'Стальной алхимик: Братство',
        'приключения, драма, продуманный мир'
    ],
    [
        'steins-gate',
        'Врата Штейна',
        'научная фантастика, триллер, путешествия во времени'
    ],
    [
        'violet-evergarden',
        'Вайолет Эвергарден',
        'драма, эмоции, повседневность'
    ],
    [
        'aot',
        'Атака титанов',
        'экшен, тёмное фэнтези, тайны мира'
    ],
    [
        'death-note',
        'Тетрадь смерти',
        'психологический триллер, интеллектуальное противостояние'
    ],
    [
        'demon-slayer',
        'Истребитель демонов',
        'экшен, фэнтези, семейная история'
    ],
    [
        'spy-family',
        'Семья шпиона',
        'комедия, шпионы, найденная семья'
    ],
    [
        'jujutsu-kaisen',
        'Магическая битва',
        'экшен, сверхъестественное, командная динамика'
    ],
    [
        'one-piece',
        'Ван-Пис',
        'большое приключение, юмор, дружба'
    ],
    [
        'naruto',
        'Наруто',
        'приключения, экшен, рост героя'
    ],
    [
        'sailor-moon',
        'Сейлор Мун',
        'махо-сёдзё, романтика, дружба'
    ],
    [
        'cowboy-bebop',
        'Ковбой Бибоп',
        'космический нуар, музыка, взрослая драма'
    ],
    [
        'spirited-away',
        'Унесённые призраками',
        'авторское фэнтези, взросление, визуальная сказка'
    ],
    [
        'howls-moving-castle',
        'Ходячий замок',
        'фэнтези, романтика, антивоенные темы'
    ],
    [
        'your-name',
        'Твоё имя',
        'романтика, фантастика, судьба'
    ],
    [
        'haikyuu',
        'Волейбол!!',
        'спорт, командная работа, энергия'
    ],
    [
        'mob-psycho',
        'Моб Психо 100',
        'комедия, экшен, эмоциональный рост'
    ],
    [
        'evangelion',
        'Евангелион',
        'меха, психологическая драма, философия'
    ],
    [
        'hunter-x-hunter',
        'Охотник × Охотник',
        'приключения, тактические бои, дружба'
    ]
].map(([id, name, tags]) => ({
    id,
    name,
    tags
}));
const animeById = new Map(animeCatalog.map(anime => [
    anime.id,
    anime
]));
const animeGenres = {
    frieren: [
        'fantasy',
        'adventure',
        'drama'
    ],
    fullmetal: [
        'fantasy',
        'adventure',
        'drama'
    ],
    'steins-gate': [
        'science-fiction',
        'thriller'
    ],
    'violet-evergarden': [
        'drama',
        'slice-of-life'
    ],
    aot: [
        'action',
        'fantasy',
        'mystery'
    ],
    'death-note': [
        'thriller',
        'psychological'
    ],
    'demon-slayer': [
        'action',
        'fantasy',
        'drama'
    ],
    'spy-family': [
        'comedy',
        'adventure',
        'family'
    ],
    'jujutsu-kaisen': [
        'action',
        'supernatural',
        'fantasy'
    ],
    'one-piece': [
        'adventure',
        'comedy',
        'friendship'
    ],
    naruto: [
        'adventure',
        'action',
        'fantasy',
        'friendship'
    ],
    'sailor-moon': [
        'magical-girl',
        'romance',
        'friendship'
    ],
    'cowboy-bebop': [
        'science-fiction',
        'noir',
        'drama'
    ],
    'spirited-away': [
        'fantasy',
        'adventure',
        'coming-of-age'
    ],
    'howls-moving-castle': [
        'fantasy',
        'romance',
        'drama'
    ],
    'your-name': [
        'romance',
        'science-fiction',
        'drama'
    ],
    haikyuu: [
        'sports',
        'comedy',
        'friendship'
    ],
    'mob-psycho': [
        'comedy',
        'action',
        'supernatural',
        'drama'
    ],
    evangelion: [
        'mecha',
        'psychological',
        'science-fiction',
        'drama'
    ],
    'hunter-x-hunter': [
        'adventure',
        'fantasy',
        'friendship'
    ]
};
const genreLabels = {
    'fantasy': 'фэнтези',
    'adventure': 'приключения',
    'drama': 'драма',
    'science-fiction': 'фантастика',
    'thriller': 'триллер',
    'slice-of-life': 'повседневность',
    'action': 'экшен',
    'mystery': 'тайны',
    'psychological': 'психологические темы',
    'comedy': 'комедия',
    'family': 'семья',
    'supernatural': 'сверхъестественное',
    'friendship': 'дружба',
    'magical-girl': 'махо-сёдзё',
    'romance': 'романтика',
    'noir': 'нуар',
    'coming-of-age': 'взросление',
    'sports': 'спорт',
    'mecha': 'меха'
};
function matchAnimeIds(text, candidates) {
    const source = text.replace(/<think>[\s\S]*?<\/think>/gi, '').toLocaleLowerCase('ru'), matches = [];
    for (const anime of candidates) {
        let position = -1;
        for (const value of [
            anime.id,
            anime.name.toLocaleLowerCase('ru')
        ]) {
            let index = source.indexOf(value);
            while (index !== -1) {
                const before = source[index - 1] || ' ', after = source[index + value.length] || ' ';
                const valid = value === anime.id ? !/[a-z0-9-]/i.test(before) && !/[a-z0-9-]/i.test(after) : true;
                if (valid) {
                    position = position === -1 ? index : Math.min(position, index);
                    break;
                }
                index = source.indexOf(value, index + 1);
            }
        }
        if (position !== -1)
            matches.push({
                id: anime.id,
                position
            });
    }
    return matches.sort((a, b) => a.position - b.position).map(item => item.id);
}
function buildAnimeRecommendations(selected, candidates, modelOrder = []) {
    const frequency = new Map();
    for (const anime of selected)
        for (const genre of animeGenres[anime.id] || [])
            frequency.set(genre, (frequency.get(genre) || 0) + 1);
    const rank = new Map(modelOrder.map((id, index) => [
        id,
        index
    ]));
    const ranked = candidates.map(anime => {
        const genres = animeGenres[anime.id] || [], genreScore = genres.reduce((sum, genre) => sum + (frequency.get(genre) || 0), 0) / Math.max(1, selected.length * genres.length);
        const modelIndex = rank.get(anime.id), modelScore = modelIndex === undefined ? 0 : (candidates.length - modelIndex) / candidates.length;
        return {
            anime,
            score: modelOrder.length ? genreScore * .65 + modelScore * .35 : genreScore
        };
    }).sort((a, b) => b.score - a.score || a.anime.name.localeCompare(b.anime.name, 'ru')).slice(0, 9);
    return ranked.map(({ anime }) => {
        const overlap = (animeGenres[anime.id] || []).filter(genre => frequency.has(genre)).sort((a, b) => (frequency.get(b) || 0) - (frequency.get(a) || 0));
        const shared = overlap.slice(0, 2).map(genre => genreLabels[genre]);
        const extra = (animeGenres[anime.id] || []).find(genre => !overlap.includes(genre));
        const reason = shared.length ? `В твоей подборке встречаются ${shared.join(' и ')} — здесь они сочетаются${extra ? ` с темой «${genreLabels[extra]}»` : ''}.` : `Это добавит новый оттенок к любимому: ${((animeGenres[anime.id] || []).slice(0, 2).map(genre => genreLabels[genre])).join(' и ')}.`;
        return {
            id: anime.id,
            reason
        };
    });
}
db.exec(`CREATE TABLE IF NOT EXISTS recipe_likes (
  recipe_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (recipe_id, user_id)
)`);
db.exec(`CREATE TABLE IF NOT EXISTS favorite_anime (
  user_id TEXT NOT NULL,
  anime_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (user_id, anime_id),
  FOREIGN KEY(user_id) REFERENCES users(id)
)`);
db.exec(`CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, username TEXT,
  password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
); CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id)
); CREATE TABLE IF NOT EXISTS user_recipes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  time TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  ingredients TEXT NOT NULL,
  steps TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
)`);
migrateUsernames(db);
const type = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp'
};
function sendJson(response, status, data) {
    response.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
    });
    response.end(JSON.stringify(data));
}
function count(recipe) {
    return db.prepare('SELECT COUNT(*) AS count FROM recipe_likes WHERE recipe_id = ?').get(recipe).count;
}
async function body(request) {
    let text = '';
    for await (const chunk of request)
        text += chunk;
    return JSON.parse(text || '{}');
}
const cookies = request => Object.fromEntries((request.headers.cookie || '').split(';').filter(Boolean).map(item => {
    const [key, ...value] = item.trim().split('=');
    return [
        key,
        decodeURIComponent(value.join('='))
    ];
}));
function userFromSession(request) {
    const token = cookies(request).kitsune_session;
    if (!token)
        return null;
    return db.prepare('SELECT users.id, users.name, users.username FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token=? AND sessions.expires_at>?').get(token, Date.now()) || null;
}
function hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString('hex');
}
function sessionCookie(token) {
    return `kitsune_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}`;
}
const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const posterMatch = url.pathname.match(/^\/api\/imdb-poster\/(tt\d{7,12})$/);
    if (posterMatch && request.method === 'GET') {
        if (!userFromSession(request)) return sendJson(response, 401, { error: 'Требуется вход.' });
        const { lookupPoster } = await import('./imdb-poster.mjs');
        return sendJson(response, 200, { posterUrl: await lookupPoster(posterMatch[1]) });
    }
    if (url.pathname === '/api/auth/register' && request.method === 'POST') {
        try {
            const { username, password } = await body(request);
            if (typeof username !== 'string' || !username.trim() || username.trim().length > 30 || typeof password !== 'string' || password.length < 8)
                return sendJson(response, 400, {
                    error: 'Укажите имя аккаунта (до 30 символов) и пароль не короче 8 символов.'
                });
            const name = username.trim(), normalizedUsername = normalizeUsername(name);
            if (db.prepare('SELECT 1 FROM users WHERE username=? OR email=?').get(normalizedUsername, normalizedUsername))
                return sendJson(response, 409, {
                    error: 'Это имя аккаунта уже занято.'
                });
            const id = crypto.randomUUID(), salt = crypto.randomBytes(16).toString('hex'), token = crypto.randomBytes(32).toString('hex');
            const internalEmail = `${id}@accounts.kitsune.invalid`;
            db.prepare('INSERT INTO users (id,name,email,username,password_hash,salt) VALUES (?,?,?,?,?,?)').run(id, name, internalEmail, normalizedUsername, hashPassword(password, salt), salt);
            db.prepare('INSERT INTO sessions (token,user_id,expires_at) VALUES (?,?,?)').run(token, id, Date.now() + 1000 * 60 * 60 * 24 * 30);
            response.setHeader('Set-Cookie', sessionCookie(token));
            return sendJson(response, 201, {
                user: { id, name, username: normalizedUsername }
            });
        }
        catch (error) {
            if (/UNIQUE constraint failed: users\.username/i.test(error.message))
                return sendJson(response, 409, { error: 'Это имя аккаунта уже занято.' });
            return sendJson(response, 400, {
                error: 'Не удалось создать аккаунт.'
            });
        }
    }
    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
        try {
            const { username, email, password } = await body(request);
            const identifier = username ?? email;
            if (typeof identifier !== 'string' || typeof password !== 'string')
                return sendJson(response, 401, { error: 'Проверьте имя аккаунта и пароль.' });
            const normalized = normalizeUsername(identifier);
            // Old local accounts can still use their original email address.
            const user = db.prepare('SELECT * FROM users WHERE username=?').get(normalized)
                || db.prepare("SELECT * FROM users WHERE email=? AND email NOT LIKE '%@accounts.kitsune.invalid'").get(normalized);
            if (!user || !crypto.timingSafeEqual(Buffer.from(user.password_hash, 'hex'), Buffer.from(hashPassword(password, user.salt), 'hex')))
                return sendJson(response, 401, {
                    error: 'Проверьте имя аккаунта и пароль.'
                });
            const token = crypto.randomBytes(32).toString('hex');
            db.prepare('INSERT INTO sessions (token,user_id,expires_at) VALUES (?,?,?)').run(token, user.id, Date.now() + 1000 * 60 * 60 * 24 * 30);
            response.setHeader('Set-Cookie', sessionCookie(token));
            return sendJson(response, 200, {
                user: { id: user.id, name: user.name, username: user.username }
            });
        }
        catch {
            return sendJson(response, 401, {
                error: 'Проверьте имя аккаунта и пароль.'
            });
        }
    }
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
        const token = cookies(request).kitsune_session;
        if (token)
            db.prepare('DELETE FROM sessions WHERE token=?').run(token);
        response.setHeader('Set-Cookie', 'kitsune_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
        return sendJson(response, 200, {
            ok: true
        });
    }
    if (url.pathname === '/api/auth/session' && request.method === 'GET')
        return sendJson(response, 200, {
            user: userFromSession(request)
        });
    if (url.pathname === '/api/favorite-anime' && request.method === 'GET') {
        const user = userFromSession(request);
        if (!user)
            return sendJson(response, 401, {
                error: 'Требуется вход.'
            });
        const favorites = db.prepare('SELECT anime_id FROM favorite_anime WHERE user_id=? ORDER BY position').all(user.id).map(row => row.anime_id);
        return sendJson(response, 200, {
            favorites
        });
    }
    if (url.pathname === '/api/favorite-anime' && request.method === 'PUT') {
        try {
            const user = userFromSession(request);
            if (!user)
                return sendJson(response, 401, {
                    error: 'Требуется вход.'
                });
            const { favorites } = await body(request);
            if (!Array.isArray(favorites) || favorites.length > 9 || new Set(favorites).size !== favorites.length || favorites.some(id => typeof id !== 'string' || !animeById.has(id)))
                return sendJson(response, 400, {
                    error: 'Выберите не более девяти аниме из каталога.'
                });
            db.exec('BEGIN');
            try {
                db.prepare('DELETE FROM favorite_anime WHERE user_id=?').run(user.id);
                const insert = db.prepare('INSERT INTO favorite_anime (user_id,anime_id,position) VALUES (?,?,?)');
                favorites.forEach((id, index) => insert.run(user.id, id, index));
                db.exec('COMMIT');
            }
            catch (error) {
                db.exec('ROLLBACK');
                throw error;
            }
            return sendJson(response, 200, {
                favorites
            });
        }
        catch {
            return sendJson(response, 400, {
                error: 'Не удалось сохранить выбор.'
            });
        }
    }
    if (url.pathname === '/api/favorite-anime/similar-users' && request.method === 'GET') {
        const user = userFromSession(request);
        if (!user)
            return sendJson(response, 401, {
                error: 'Требуется вход.'
            });
        const favorites = db.prepare('SELECT anime_id FROM favorite_anime WHERE user_id=? ORDER BY position').all(user.id).map(row => row.anime_id);
        if (!favorites.length)
            return sendJson(response, 200, {
                users: [],
                favoriteCount: 0
            });
        const placeholders = favorites.map(() => '?').join(',');
        const similar = db.prepare(`SELECT u.id,u.name,COUNT(DISTINCT f.anime_id) AS sharedCount FROM favorite_anime f JOIN users u ON u.id=f.user_id WHERE f.anime_id IN (${placeholders}) AND u.id<>? GROUP BY u.id,u.name HAVING sharedCount>0 ORDER BY sharedCount DESC,u.name COLLATE NOCASE ASC LIMIT 50`).all(...favorites, user.id);
        const otherFavorites = similar.length ? db.prepare(`SELECT user_id,anime_id FROM favorite_anime WHERE user_id IN (${similar.map(() => '?').join(',')})`).all(...similar.map(item => item.id)) : [];
        const animeIdsByUser = new Map();
        for (const favorite of otherFavorites) {
            if (!animeIdsByUser.has(favorite.user_id))
                animeIdsByUser.set(favorite.user_id, []);
            animeIdsByUser.get(favorite.user_id).push(favorite.anime_id);
        }
        const ownFavoriteSet = new Set(favorites);
        return sendJson(response, 200, {
            favoriteCount: favorites.length,
            users: similar.map(item => ({
                id: item.id,
                name: item.name,
                sharedCount: item.sharedCount,
                sharedAnime: (animeIdsByUser.get(item.id) || []).filter(id => ownFavoriteSet.has(id)).map(id => animeById.get(id)?.name).filter(Boolean)
            }))
        });
    }
    if (url.pathname === '/api/favorite-anime/recommendations' && request.method === 'POST') {
        const user = userFromSession(request);
        if (!user)
            return sendJson(response, 401, {
                error: 'Требуется вход.'
            });
        const apiKey = process.env.OPENROUTER_API_KEY;
        if (!apiKey)
            return sendJson(response, 503, {
                error: 'Добавьте OPENROUTER_API_KEY в переменные среды и перезапустите сервер.'
            });
        const selected = db.prepare('SELECT anime_id FROM favorite_anime WHERE user_id=? ORDER BY position').all(user.id).map(row => animeById.get(row.anime_id)).filter(Boolean);
        if (selected.length !== 9)
            return sendJson(response, 400, {
                error: 'Сначала сохраните ровно девять любимых аниме.'
            });
        const candidates = animeCatalog.filter(anime => !selected.some(item => item.id === anime.id));
        const genreFallback = reason => sendJson(response, 200, {
            recommendations: buildAnimeRecommendations(selected, candidates),
            model: 'genre-similarity-fallback',
            modelName: 'Резервный подбор по совпадению жанров',
            modelSelection: 'fallback',
            fallbackReason: reason
        });
        try {
            const modelsResponse = await fetch('https://openrouter.ai/api/v1/models?output_modalities=text&max_price=0&sort=intelligence-high-to-low', {
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    'HTTP-Referer': 'http://localhost:3000',
                    'X-Title': 'Kitsune Anime Recommendations'
                },
                signal: AbortSignal.timeout(20000)
            });
            if (!modelsResponse.ok) {
                if (modelsResponse.status === 401)
                    return sendJson(response, 502, {
                        error: 'OpenRouter отклонил API-ключ. Проверьте значение OPENROUTER_API_KEY в файле .env.'
                    });
                if (modelsResponse.status === 429)
                    return genreFallback('OpenRouter временно ограничил частоту запросов к каталогу моделей (429).');
                return genreFallback(`OpenRouter не отдал каталог бесплатных моделей (HTTP ${modelsResponse.status}).`);
            }
            const modelsData = await modelsResponse.json();
            const freeTextModels = (modelsData.data || []).filter(model => model.architecture?.input_modalities?.includes('text') && model.architecture?.output_modalities?.includes('text') && Number(model.pricing?.prompt) === 0 && Number(model.pricing?.completion) === 0 && (model.context_length || 0) >= 4096);
            if (!freeTextModels.length)
                return genreFallback('В каталоге OpenRouter сейчас не нашлось бесплатных текстовых моделей, подходящих фильтрам приложения.');
            const selectedText = selected.map(item => `${item.name} (${item.tags})`).join('\n');
            const candidatesText = candidates.map(item => `${item.id} — ${item.name} (${item.tags})`).join('\n');
            const prompt = `Любимые аниме зрителя:\n${selectedText}\n\nВарианты для рекомендаций (выбери только отсюда, не повторяй любимые):\n${candidatesText}\n\nОцени совместимость с предпочтениями и выведи ровно 9 ID в порядке убывания интереса, каждый с новой строки. Верни только ID, без JSON, заголовков, нумерации или пояснений.`;
            let bestOrder = [], bestModel = null, lastFailure = 'Модели не вернули ответ со списком рекомендаций.';
            const modelChoices = [
                ...freeTextModels.slice(0, 3),
                {
                    id: 'openrouter/free',
                    name: 'OpenRouter Free Router',
                    routerFallback: true
                }
            ];
            for (const model of modelChoices) {
                try {
                    const completionResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${apiKey}`,
                            'Content-Type': 'application/json',
                            'HTTP-Referer': 'http://localhost:3000',
                            'X-Title': 'Kitsune Anime Recommendations'
                        },
                        body: JSON.stringify({
                            model: model.id,
                            temperature: 0.2,
                            max_completion_tokens: 900,
                            messages: [
                                {
                                    role: 'system',
                                    content: 'Ты рекомендатель аниме. В ответе на русском запросе верни строго девять ID из списка, один на строку. Не используй JSON, Markdown или другие слова.'
                                },
                                {
                                    role: 'user',
                                    content: prompt
                                }
                            ]
                        }),
                        signal: AbortSignal.timeout(30000)
                    });
                    if (!completionResponse.ok) {
                        if (completionResponse.status === 401)
                            return sendJson(response, 502, {
                                error: 'OpenRouter отклонил API-ключ. Проверьте значение OPENROUTER_API_KEY в файле .env.'
                            });
                        if (completionResponse.status === 429)
                            lastFailure = 'OpenRouter ограничил запросы к бесплатным моделям (429); лимит бесплатных запросов мог быть исчерпан.';
                        else if (completionResponse.status === 404)
                            lastFailure = 'Выбранная бесплатная модель или маршрут OpenRouter сейчас недоступны (404).';
                        else
                            lastFailure = `Запрос к бесплатной модели OpenRouter завершился ошибкой HTTP ${completionResponse.status}.`;
                        continue;
                    }
                    const completion = await completionResponse.json();
                    const messageContent = completion.choices?.[0]?.message?.content;
                    const content = typeof messageContent === 'string' ? messageContent : Array.isArray(messageContent) ? messageContent.map(part => part.text || '').join('\n') : '';
                    const order = matchAnimeIds(content, candidates);
                    if (!order.length)
                        lastFailure = 'Модель ответила, но её ответ не содержал распознаваемых ID аниме.';
                    if (order.length > bestOrder.length) {
                        bestOrder = order;
                        bestModel = {
                            ...model,
                            actualModel: completion.model || model.id
                        };
                    }
                    if (order.length === candidates.length)
                        break;
                }
                catch (error) {
                    lastFailure = error.name === 'TimeoutError' ? 'Бесплатная модель OpenRouter не ответила за отведённое время.' : 'Не удалось связаться с бесплатными моделями OpenRouter.';
                }
            }
            const recommendations = buildAnimeRecommendations(selected, candidates, bestOrder);
            return sendJson(response, 200, {
                recommendations,
                model: bestModel?.actualModel || 'genre-similarity-fallback',
                modelName: bestModel ? (bestModel.routerFallback ? 'OpenRouter Free Router + совпадение жанров' : `${bestModel.name} + совпадение жанров`) : 'Резервный подбор по совпадению жанров',
                modelSelection: bestModel ? (bestModel.routerFallback ? 'router' : 'intelligence') : 'fallback',
                ...(bestModel ? {} : {
                    fallbackReason: lastFailure
                })
            });
        }
        catch (error) {
            console.error('OpenRouter anime recommendations failed:', error.name || 'Error', error.message || '');
            return genreFallback(error.name === 'TimeoutError' ? 'OpenRouter не ответил за отведённое время.' : 'Не удалось связаться с OpenRouter; проверьте подключение к интернету и повторите попытку.');
        }
    }
    if (url.pathname === '/api/recipes' && request.method === 'GET') {
        const user = userFromSession(request);
        if (!user)
            return sendJson(response, 401, {
                error: 'Требуется вход.'
            });
        const recipes = db.prepare('SELECT id,name,time,description,ingredients,steps,image FROM user_recipes WHERE user_id=? ORDER BY created_at DESC, rowid DESC').all(user.id).map(recipe => ({
            ...recipe,
            ingredients: JSON.parse(recipe.ingredients),
            steps: JSON.parse(recipe.steps)
        }));
        return sendJson(response, 200, {
            recipes
        });
    }
    if (url.pathname === '/api/recipes' && request.method === 'POST') {
        try {
            const user = userFromSession(request);
            if (!user)
                return sendJson(response, 401, {
                    error: 'Требуется вход.'
                });
            const { name, time = '', description, ingredients, steps, image = '' } = await body(request);
            if (typeof name !== 'string' || !name.trim() || name.trim().length > 60 || typeof time !== 'string' || time.length > 30 || typeof description !== 'string' || !description.trim() || description.trim().length > 220 || !Array.isArray(ingredients) || !ingredients.length || ingredients.some(item => typeof item !== 'string' || !item.trim()) || !Array.isArray(steps) || !steps.length || steps.some(item => typeof item !== 'string' || !item.trim()))
                return sendJson(response, 400, {
                    error: 'Проверьте название, описание, ингредиенты и шаги рецепта.'
                });
            if (typeof image !== 'string' || (image && !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) || Buffer.byteLength(image, 'utf8') > 850 * 1024)
                return sendJson(response, 400, {
                    error: 'Фото должно быть JPG, PNG или WebP размером до 600 КБ.'
                });
            const id = crypto.randomUUID();
            const normalized = {
                id,
                name: name.trim(),
                time: time.trim(),
                description: description.trim(),
                ingredients: ingredients.map(item => item.trim()).filter(Boolean),
                steps: steps.map(item => item.trim()).filter(Boolean),
                image
            };
            db.prepare('INSERT INTO user_recipes (id,user_id,name,time,description,ingredients,steps,image) VALUES (?,?,?,?,?,?,?,?)').run(id, user.id, normalized.name, normalized.time, normalized.description, JSON.stringify(normalized.ingredients), JSON.stringify(normalized.steps), normalized.image);
            return sendJson(response, 201, {
                recipe: normalized
            });
        }
        catch {
            return sendJson(response, 400, {
                error: 'Не удалось сохранить рецепт.'
            });
        }
    }
    const userRecipeMatch = url.pathname.match(/^\/api\/recipes\/([^/]+)$/);
    if (userRecipeMatch && request.method === 'GET') {
        const user = userFromSession(request);
        if (!user)
            return sendJson(response, 401, {
                error: 'Требуется вход.'
            });
        const recipe = db.prepare('SELECT id,name,time,description,ingredients,steps,image FROM user_recipes WHERE id=? AND user_id=?').get(decodeURIComponent(userRecipeMatch[1]), user.id);
        if (!recipe)
            return sendJson(response, 404, {
                error: 'Рецепт не найден.'
            });
        return sendJson(response, 200, {
            recipe: {
                ...recipe,
                ingredients: JSON.parse(recipe.ingredients),
                steps: JSON.parse(recipe.steps)
            }
        });
    }
    if (url.pathname === '/api/likes' && request.method === 'GET') {
        const recipe = url.searchParams.get('recipe');
        if (!recipe)
            return sendJson(response, 400, {
                error: 'recipe is required'
            });
        const user = userFromSession(request);
        return sendJson(response, 200, {
            recipe,
            count: count(recipe),
            liked: user ? Boolean(db.prepare('SELECT 1 FROM recipe_likes WHERE recipe_id=? AND user_id=?').get(recipe, user.id)) : false
        });
    }
    if (url.pathname === '/api/likes' && request.method === 'POST') {
        try {
            const { recipe } = await body(request), user = userFromSession(request);
            if (!user)
                return sendJson(response, 401, {
                    error: 'Требуется вход.'
                });
            if (!recipe)
                return sendJson(response, 400, {
                    error: 'recipe is required'
                });
            const exists = db.prepare('SELECT 1 FROM recipe_likes WHERE recipe_id=? AND user_id=?').get(recipe, user.id);
            if (exists)
                db.prepare('DELETE FROM recipe_likes WHERE recipe_id=? AND user_id=?').run(recipe, user.id);
            else
                db.prepare('INSERT INTO recipe_likes (recipe_id,user_id) VALUES (?,?)').run(recipe, user.id);
            return sendJson(response, 200, {
                recipe,
                liked: !exists,
                count: count(recipe)
            });
        }
        catch {
            return sendJson(response, 400, {
                error: 'Invalid request body'
            });
        }
    }
    if (request.method !== 'GET')
        return sendJson(response, 405, {
            error: 'Method not allowed'
        });
    const asset = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!publicAssets.has(asset)) {
        response.writeHead(404);
        return response.end('Not found');
    }
    const file = path.join(root, asset);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        response.writeHead(404);
        return response.end('Not found');
    }
    response.writeHead(200, {
        'Content-Type': type[path.extname(file)] || 'application/octet-stream'
    });
    fs.createReadStream(file).pipe(response);
});
server.listen(process.env.PORT || 3000, () => console.log(`Kitsune: http://localhost:${server.address().port}`));
