import { lookupPoster } from '../../imdb-poster.mjs';

const encoder = new TextEncoder();
const cookieName = 'kitsune_session';
const animeFromRow = row => ({
    ...row,
    genres: JSON.parse(row.genres_json)
});
async function loadAnime(db) {
    const { results = [] } = await db.prepare('SELECT id,name,genre,genres_json,emoji,tone,anilist_name FROM anime_catalog ORDER BY sort_order').all();
    return results.map(animeFromRow);
}
const labels = {
    fantasy: 'фэнтези',
    adventure: 'приключения',
    drama: 'драма',
    'science-fiction': 'фантастика',
    thriller: 'триллер',
    'slice-of-life': 'повседневность',
    action: 'экшен',
    mystery: 'тайны',
    psychological: 'психология',
    comedy: 'комедия',
    family: 'семья',
    supernatural: 'сверхъестественное',
    friendship: 'дружба',
    'magical-girl': 'махо-сёдзё',
    romance: 'романтика',
    noir: 'нуар',
    'coming-of-age': 'взросление',
    sports: 'спорт',
    mecha: 'меха'
};
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
    status,
    headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...headers
    }
});
const error = (message, status = 400) => json({
    error: message
}, status);
const getCookie = (request, name) => {
    const entry = (request.headers.get('Cookie') || '').split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`));
    return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
};
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const fromHex = value => new Uint8Array(value.match(/.{2}/g).map(byte => parseInt(byte, 16)));
const randomHex = length => hex(crypto.getRandomValues(new Uint8Array(length)));
async function digest(value) {
    return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}
async function passwordHash(password, salt) {
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
        'deriveBits'
    ]);
    return hex(await crypto.subtle.deriveBits({
        name: 'PBKDF2',
        salt: encoder.encode(salt),
        iterations: 100000,
        hash: 'SHA-256'
    }, key, 256));
}
async function readJson(request, maxBytes = 900000) {
    const text = await request.text();
    if (encoder.encode(text).length > maxBytes)
        throw new Error('Слишком большой запрос.');
    return JSON.parse(text || '{}');
}
async function currentUser(request, db) {
    const token = getCookie(request, cookieName);
    if (!token)
        return null;
    return db.prepare('SELECT u.id,u.name,u.username FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(token), Date.now()).first();
}
function cookie(token, request, maxAge = 60 * 60 * 24 * 30) {
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    return `${cookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}
function hasHeader(request, name, expected) {
    const actual = request.headers.get(name);
    return !actual || actual === expected;
}
function recommendations(selected, anime) {
    const frequency = new Map();
    for (const item of selected)
        for (const genre of item.genres)
            frequency.set(genre, (frequency.get(genre) || 0) + 1);
    return anime.filter(item => !selected.some(choice => choice.id === item.id)).map(item => {
        const overlap = item.genres.filter(genre => frequency.has(genre)).sort((a, b) => frequency.get(b) - frequency.get(a));
        const shared = overlap.slice(0, 2).map(genre => labels[genre]);
        const extra = item.genres.find(genre => !overlap.includes(genre));
        return {
            id: item.id,
            reason: shared.length ? `В твоей подборке встречаются ${shared.join(' и ')}${extra ? `, здесь к ним добавляются ${labels[extra]}` : ''}.` : `Это добавит новый оттенок: ${item.genres.slice(0, 2).map(genre => labels[genre]).join(' и ')}.`
        };
    }).sort((a, b) => Number(b.reason.includes('подборке')) - Number(a.reason.includes('подборке'))).slice(0, 9);
}
async function insertListEntry(db, table, userId, fields, requested) {
    const { next } = await db.prepare(
        `SELECT COUNT(*) + 1 AS next FROM ${table} WHERE user_id = ?`
    ).bind(userId).first();
    const position = requested ?? next;
    if (!Number.isInteger(position) || position < 1 || position > next) {
        return error(`Укажите позицию от 1 до ${next}.`);
    }

    const id = crypto.randomUUID();
    const { name, genre, score, year, imdbUrl, posterUrl, views, comment } = fields;
    // Number existing rows by their visible order, including gaps left by deletions.
    await db.batch([
        db.prepare(`
            WITH ranked AS MATERIALIZED (
                SELECT id, ROW_NUMBER() OVER (ORDER BY position, rowid) AS place
                FROM ${table} WHERE user_id = ?
            )
            UPDATE ${table} AS item
            SET position = ranked.place + (ranked.place >= ?)
            FROM ranked
            WHERE item.id = ranked.id AND item.position != ranked.place + (ranked.place >= ?)
        `).bind(userId, position, position),
        db.prepare(`
            INSERT INTO ${table}
                (id,user_id,name,genre,score,year,imdb_url,poster_url,views,comment,private_comment,position)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
        `).bind(id, userId, name, genre, score, year, imdbUrl, posterUrl, views, comment, fields.privateComment, position)
    ]);
    return json({ rating: { id, ...fields, position } }, 201);
}

export async function onRequest({ request, env }) {
    const db = env.DATABASE, url = new URL(request.url), route = url.pathname, method = request.method;
    if (!db)
        return error('Не настроено подключение D1: требуется binding DATABASE.', 503);
    try {
        const posterMatch = route.match(/^\/api\/imdb-poster\/(tt\d{7,12})$/);
        if (posterMatch && method === 'GET') {
            if (!await currentUser(request, db)) return error('Требуется вход.', 401);
            const posterUrl = await lookupPoster(posterMatch[1]);
            return json({ posterUrl }, 200, {
                'Cache-Control': posterUrl ? 'private, max-age=86400' : 'no-store'
            });
        }
        if (route === '/api/health' && method === 'GET') {
            const schema = {
                users: 'id,name,email,username,password_hash,salt,created_at',
                sessions: 'token_hash,user_id,expires_at',
                recipe_likes: 'recipe_id,user_id,created_at',
                favorite_anime: 'user_id,anime_id,position',
                user_recipes: 'id,user_id,name,time,description,ingredients,steps,image,created_at',
                anime_catalog: 'id,name,genre,genres_json,emoji,tone,anilist_name,sort_order',
                anime_ratings: 'id,user_id,name,genre,score,year,imdb_url,poster_url,views,comment,private_comment,position,created_at,updated_at',
                watchlist_items: 'id,user_id,name,genre,score,year,imdb_url,poster_url,views,comment,private_comment,position,created_at,updated_at',
                anime_rating_shares: 'user_id,token,created_at'
            }, missing = [];
            for (const [table, columns] of Object.entries(schema)) {
                try {
                    await db.prepare(`SELECT ${columns} FROM ${table} LIMIT 0`).all();
                }
                catch {
                    missing.push(table);
                }
            }
            if (missing.length)
                return json({
                    ok: false,
                    service: 'kitsune-worker',
                    database: 'connected',
                    error: 'D1 migration is missing or outdated.',
                    missingTables: missing
                }, 503);
            return json({
                ok: true,
                service: 'kitsune-worker',
                database: 'connected',
                schema: 'ready'
            });
        }
        if (route === '/api/auth/register' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const { username, password } = await readJson(request, 20000);
            if (typeof username !== 'string' || !username.trim() || username.trim().length > 30 || typeof password !== 'string' || password.length < 8)
                return error('Укажите имя аккаунта (до 30 символов) и пароль не короче 8 символов.');
            const accountName = username.trim(), normalizedUsername = accountName.toLocaleLowerCase('ru'), { results: accountRows = [] } = await db.prepare('SELECT username FROM users').all();
            if (accountRows.some(row => String(row.username).toLocaleLowerCase('ru') === normalizedUsername))
                return error('Это имя аккаунта уже занято.', 409);
            const id = crypto.randomUUID(), salt = randomHex(16), token = randomHex(32), hash = await passwordHash(password, salt), internalEmail = `${id}@accounts.kitsune.invalid`;
            await db.prepare('INSERT INTO users (id,name,email,username,password_hash,salt) VALUES (?,?,?,?,?,?)').bind(id, accountName, internalEmail, normalizedUsername, hash, salt).run();
            await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await digest(token), id, Date.now() + 30 * 86400000).run();
            return json({
                user: {
                    id,
                    name: accountName,
                    username: normalizedUsername
                }
            }, 201, {
                'Set-Cookie': cookie(token, request)
            });
        }
        if (route === '/api/auth/login' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const { username, password } = await readJson(request, 20000);
            if (typeof username !== 'string' || typeof password !== 'string')
                return error('Проверьте имя аккаунта и пароль.', 401);
            const normalizedUsername = username.trim().toLocaleLowerCase('ru'), user = await db.prepare('SELECT id,name,username,salt,password_hash FROM users WHERE username=?').bind(normalizedUsername).first();
            if (!user)
                return error('Проверьте имя аккаунта и пароль.', 401);
            const candidate = await passwordHash(password, user.salt);
            if (candidate !== user.password_hash)
                return error('Проверьте имя аккаунта и пароль.', 401);
            const token = randomHex(32);
            await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await digest(token), user.id, Date.now() + 30 * 86400000).run();
            return json({
                user: {
                    id: user.id,
                    name: user.name,
                    username: user.username
                }
            }, 200, {
                'Set-Cookie': cookie(token, request)
            });
        }
        if (route === '/api/auth/logout' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const token = getCookie(request, cookieName);
            if (token)
                await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(token)).run();
            return json({
                ok: true
            }, 200, {
                'Set-Cookie': cookie('', request, 0)
            });
        }
        if (route === '/api/auth/session' && method === 'GET')
            return json({
                user: await currentUser(request, db)
            });
        if (route === '/api/likes' && method === 'GET') {
            const recipe = url.searchParams.get('recipe');
            if (!recipe)
                return error('recipe is required');
            const user = await currentUser(request, db);
            const row = await db.prepare('SELECT COUNT(*) AS count FROM recipe_likes WHERE recipe_id=?').bind(recipe).first();
            const liked = user ? Boolean(await db.prepare('SELECT 1 FROM recipe_likes WHERE recipe_id=? AND user_id=?').bind(recipe, user.id).first()) : false;
            return json({
                recipe,
                count: row.count,
                liked
            });
        }
        if (route === '/api/likes' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { recipe } = await readJson(request, 10000);
            if (typeof recipe !== 'string' || !recipe.trim() || recipe.length > 180)
                return error('Некорректный рецепт.');
            const existing = await db.prepare('SELECT 1 FROM recipe_likes WHERE recipe_id=? AND user_id=?').bind(recipe, user.id).first();
            if (existing)
                await db.prepare('DELETE FROM recipe_likes WHERE recipe_id=? AND user_id=?').bind(recipe, user.id).run();
            else
                await db.prepare('INSERT INTO recipe_likes (recipe_id,user_id) VALUES (?,?)').bind(recipe, user.id).run();
            const row = await db.prepare('SELECT COUNT(*) AS count FROM recipe_likes WHERE recipe_id=?').bind(recipe).first();
            return json({
                recipe,
                liked: !existing,
                count: row.count
            });
        }
        if (route === '/api/recipes' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { results = [] } = await db.prepare('SELECT id,name,time,description,ingredients,steps,image FROM user_recipes WHERE user_id=? ORDER BY created_at DESC,rowid DESC').bind(user.id).all();
            return json({
                recipes: results.map(item => ({
                    ...item,
                    ingredients: JSON.parse(item.ingredients),
                    steps: JSON.parse(item.steps)
                }))
            });
        }
        if (route === '/api/recipes' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const data = await readJson(request, 900000);
            const { name, time = '', description, ingredients, steps, image = '' } = data;
            if (typeof name !== 'string' || !name.trim() || name.trim().length > 60 || typeof time !== 'string' || time.length > 30 || typeof description !== 'string' || !description.trim() || description.length > 220 || !Array.isArray(ingredients) || !ingredients.length || ingredients.length > 40 || ingredients.some(x => typeof x !== 'string' || !x.trim()) || !Array.isArray(steps) || !steps.length || steps.length > 40 || steps.some(x => typeof x !== 'string' || !x.trim()))
                return error('Проверьте название, описание, ингредиенты и шаги рецепта.');
            if (typeof image !== 'string' || (image && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) || encoder.encode(image).length > 820000)
                return error('Фото должно быть JPG, PNG или WebP размером до 600 КБ.');
            const recipe = {
                id: crypto.randomUUID(),
                name: name.trim(),
                time: time.trim(),
                description: description.trim(),
                ingredients: ingredients.map(x => x.trim()),
                steps: steps.map(x => x.trim()),
                image
            };
            await db.prepare('INSERT INTO user_recipes (id,user_id,name,time,description,ingredients,steps,image) VALUES (?,?,?,?,?,?,?,?)').bind(recipe.id, user.id, recipe.name, recipe.time, recipe.description, JSON.stringify(recipe.ingredients), JSON.stringify(recipe.steps), recipe.image).run();
            return json({
                recipe
            }, 201);
        }
        if (route === '/api/anime' && method === 'GET')
            return json({
                anime: (await loadAnime(db)).map(({ id, name, genre, emoji, tone, anilist_name }) => ({
                    id,
                    name,
                    genre,
                    emoji,
                    tone,
                    anilistName: anilist_name
                }))
            });
        if (route === '/api/watchlist' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { results = [] } = await db.prepare('SELECT id,name,genre,score,year,imdb_url AS imdbUrl,poster_url AS posterUrl,views,comment,private_comment AS privateComment,position FROM watchlist_items WHERE user_id=? ORDER BY position ASC').bind(user.id).all();
            return json({
                ratings: results
            });
        }
        const toPlans = route.match(/^\/api\/anime-ratings\/([^/]+)\/move-to-watchlist$/);
        const transfer = toPlans || route.match(/^\/api\/watchlist\/([^/]+)\/move-to-rating$/);
        if (transfer && (method === 'GET' || method === 'POST')) {
            if (method === 'POST' && !hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user) return error('Требуется вход.', 401);
            const sourceTable = toPlans ? 'anime_ratings' : 'watchlist_items';
            const destination = toPlans ? 'watchlist_items' : 'anime_ratings';
            const sourceId = decodeURIComponent(transfer[1]);
            const { next } = await db.prepare(
                `SELECT COUNT(*) + 1 AS next FROM ${destination} WHERE user_id = ?`
            ).bind(user.id).first();
            if (method === 'GET') return json({ next }, 200, { 'Cache-Control': 'no-store' });

            const { score, position, posterUrl = '' } = await readJson(request, 8192);
            if (typeof posterUrl !== 'string' || posterUrl.length > 1000 ||
                (posterUrl && !/^https:\/\//i.test(posterUrl)))
                return error('Проверьте ссылку на постер.');
            if (!Number.isInteger(score) || score < 1 || score > 10)
                return error('Выберите оценку от 1 до 10.');
            if (!Number.isInteger(position) || position < 1 || position > next)
                return error(`Укажите позицию от 1 до ${next}.`);

            const id = crypto.randomUUID();
            // Only a successful insert authorizes reordering and removing the source.
            const [insert] = await db.batch([
                db.prepare(`
                    INSERT INTO ${destination}
                        (id,user_id,name,genre,score,year,imdb_url,poster_url,views,comment,private_comment,position)
                    SELECT ?, w.user_id,w.name,w.genre,?,w.year,w.imdb_url,
                           COALESCE(NULLIF(w.poster_url,''),?),w.views,w.comment,w.private_comment,?
                    FROM ${sourceTable} w WHERE w.id=? AND w.user_id=?
                    AND NOT EXISTS (
                        SELECT 1 FROM ${destination} r WHERE r.user_id=w.user_id
                        AND (r.name=w.name COLLATE NOCASE OR (w.imdb_url<>'' AND
                            rtrim(substr(r.imdb_url,1,instr(r.imdb_url||'?', '?')-1),'/') =
                            rtrim(substr(w.imdb_url,1,instr(w.imdb_url||'?', '?')-1),'/')))
                    )
                `).bind(id, score, posterUrl, position, sourceId, user.id),
                db.prepare(`
                    WITH ranked AS MATERIALIZED (
                        SELECT id, ROW_NUMBER() OVER (ORDER BY position, rowid) AS place
                        FROM ${destination} WHERE user_id=? AND id<>?
                    )
                    UPDATE ${destination} AS item SET position=place+(place>=?)
                    FROM ranked WHERE item.id=ranked.id AND item.position<>place+(place>=?)
                    AND EXISTS (SELECT 1 FROM ${destination} WHERE id=?)
                `).bind(user.id, id, position, position, id),
                db.prepare(`
                    DELETE FROM ${sourceTable} WHERE id=? AND user_id=?
                    AND EXISTS (SELECT 1 FROM ${destination} WHERE id=?)
                `).bind(sourceId, user.id, id)
            ]);
            if (!insert.meta.changes)
                return error(toPlans ? 'Это аниме уже есть в списке «Посмотреть позже».' : 'Это аниме уже есть в рейтинге или удалено из списка.', 409);
            return json({ id, position, score }, 201);
        }
        const watchlistMatch = route.match(/^\/api\/watchlist\/([^/]+)$/);
        if (watchlistMatch && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const rating = await db.prepare('SELECT id,name,genre,score,year,imdb_url AS imdbUrl,poster_url AS posterUrl,views,comment,private_comment AS privateComment,position FROM watchlist_items WHERE id=? AND user_id=?').bind(decodeURIComponent(watchlistMatch[1]), user.id).first();
            if (!rating)
                return error('Аниме не найдено в списке «Посмотреть позже».', 404);
            return json({
                rating
            });
        }
        if (route === '/api/watchlist' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const data = await readJson(request, 140000), name = typeof data.name === 'string' ? data.name.trim() : '', genre = typeof data.genre === 'string' ? data.genre.trim() : '', year = typeof data.year === 'string' ? data.year.trim() : '', imdbUrl = typeof data.imdbUrl === 'string' ? data.imdbUrl.trim() : '', posterUrl = typeof data.posterUrl === 'string' ? data.posterUrl.trim() : '', comment = typeof data.comment === 'string' ? data.comment.trim() : '', score = Number(data.score ?? 10), views = Number(data.views ?? 1);
            if (data.privateComment !== undefined && (typeof data.privateComment !== 'string' || data.privateComment.length > 10000))
                return error('Личный комментарий должен содержать не более 10 000 символов.');
            if (!name || name.length > 120 || genre.length > 80 || year.length > 30 || !Number.isInteger(score) || score < 1 || score > 10 || !Number.isInteger(views) || views < 1 || views > 100000 || comment.length > 10000 || posterUrl.length > 1000 || (posterUrl && !/^https:\/\//i.test(posterUrl)) || imdbUrl && !/^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(imdbUrl))
                return error('Проверьте название, жанр, приоритет и ссылку IMDb.');
            return await insertListEntry(db, 'watchlist_items', user.id, {
                name, genre, score, year, imdbUrl, posterUrl, views, comment, privateComment: data.privateComment?.trim() || ''
            }, data.position);
        }
        if (route === '/api/watchlist/import' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { ratings } = await readJson(request, 2000000);
            if (!Array.isArray(ratings) || !ratings.length || ratings.length > 2000)
                return error('В файле должно быть от 1 до 2000 строк.');
            const clean = ratings.map((row, index) => {
                if (row.privateComment !== undefined && (typeof row.privateComment !== 'string' || row.privateComment.length > 10000))
                    throw new Error(`Проверь строку ${index + 1}: неверные значения.`);
                const name = typeof row.name === 'string' ? row.name.trim() : '', genre = typeof row.genre === 'string' ? row.genre.trim() : '', year = typeof row.year === 'string' ? row.year.trim() : '', imdbUrl = typeof row.imdbUrl === 'string' ? row.imdbUrl.trim() : '', posterUrl = typeof row.posterUrl === 'string' ? row.posterUrl.trim() : '', comment = typeof row.comment === 'string' ? row.comment.trim() : '', score = Number(row.score ?? 10), views = Number(row.views ?? 1);
                if (!name || name.length > 120 || genre.length > 80 || year.length > 30 || !Number.isInteger(score) || score < 1 || score > 10 || !Number.isInteger(views) || views < 1 || views > 100000 || comment.length > 10000 || posterUrl.length > 1000 || (posterUrl && !/^https:\/\//i.test(posterUrl)) || imdbUrl && !/^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(imdbUrl))
                    throw new Error(`Проверь строку ${index + 1}: неверные значения.`);
                return {
                    id: crypto.randomUUID(),
                    name,
                    genre,
                    score,
                    year,
                    imdbUrl,
                    posterUrl,
                    views,
                    comment,
                    privateComment: row.privateComment?.trim() ?? null,
                    position: index + 1
                };
            });
            for (let offset = 0; offset < clean.length; offset += 100) {
                const statements = clean.slice(offset, offset + 100).map(row => db.prepare('INSERT INTO watchlist_items (id,user_id,name,genre,score,year,imdb_url,poster_url,views,comment,private_comment,position) VALUES (?,?,?,?,?,?,?,?,?,?,COALESCE(?,\'\'),?) ON CONFLICT(user_id,name) DO UPDATE SET genre=excluded.genre,score=excluded.score,year=excluded.year,imdb_url=excluded.imdb_url,poster_url=excluded.poster_url,views=excluded.views,comment=excluded.comment,private_comment=COALESCE(?,private_comment),position=excluded.position,updated_at=CURRENT_TIMESTAMP').bind(row.id, user.id, row.name, row.genre, row.score, row.year, row.imdbUrl, row.posterUrl, row.views, row.comment, row.privateComment, row.position, row.privateComment));
                await db.batch(statements);
            }
            return json({
                imported: clean.length
            });
        }
        if (route === '/api/watchlist/order' && method === 'PUT') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { ids } = await readJson(request, 100000), existing = await db.prepare('SELECT id FROM watchlist_items WHERE user_id=?').bind(user.id).all();
            if (!Array.isArray(ids) || ids.length !== existing.results.length || new Set(ids).size !== ids.length || ids.some(id => !existing.results.some(row => row.id === id)))
                return error('Список изменился. Обнови страницу и повтори перемещение.', 409);
            for (let offset = 0; offset < ids.length; offset += 100) {
                const statements = ids.slice(offset, offset + 100).map((id, index) => db.prepare('UPDATE watchlist_items SET position=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?').bind(offset + index + 1, id, user.id));
                await db.batch(statements);
            }
            return json({
                ok: true
            });
        }
        if (watchlistMatch && method === 'PUT') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const data = await readJson(request, 140000), id = decodeURIComponent(watchlistMatch[1]), name = typeof data.name === 'string' ? data.name.trim() : '', genre = typeof data.genre === 'string' ? data.genre.trim() : '', year = typeof data.year === 'string' ? data.year.trim() : '', imdbUrl = typeof data.imdbUrl === 'string' ? data.imdbUrl.trim() : '', posterUrl = typeof data.posterUrl === 'string' ? data.posterUrl.trim() : '', comment = typeof data.comment === 'string' ? data.comment.trim() : '', score = Number(data.score ?? 10), views = Number(data.views ?? 1);
            if (data.privateComment !== undefined && (typeof data.privateComment !== 'string' || data.privateComment.length > 10000))
                return error('Личный комментарий должен содержать не более 10 000 символов.');
            if (!name || name.length > 120 || genre.length > 80 || year.length > 30 || !Number.isInteger(score) || score < 1 || score > 10 || !Number.isInteger(views) || views < 1 || views > 100000 || comment.length > 10000 || posterUrl.length > 1000 || (posterUrl && !/^https:\/\//i.test(posterUrl)) || imdbUrl && !/^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(imdbUrl))
                return error('Проверьте название, жанр, приоритет и ссылку IMDb.');
            const result = await db.prepare('UPDATE watchlist_items SET name=?,genre=?,score=?,year=?,imdb_url=?,poster_url=?,views=?,comment=?,private_comment=COALESCE(?,private_comment),updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?').bind(name, genre, score, year, imdbUrl, posterUrl, views, comment, data.privateComment?.trim() ?? null, id, user.id).run();
            if (!result.meta.changes)
                return error('Запись списка не найдена.', 404);
            return json({
                rating: {
                    id,
                    name,
                    genre,
                    score,
                    year,
                    imdbUrl,
                    posterUrl,
                    views,
                    comment
                }
            });
        }
        if (watchlistMatch && method === 'DELETE') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const result = await db.prepare('DELETE FROM watchlist_items WHERE id=? AND user_id=?').bind(decodeURIComponent(watchlistMatch[1]), user.id).run();
            if (!result.meta.changes)
                return error('Запись списка не найдена.', 404);
            return json({
                ok: true
            });
        }
        if (route === '/api/anime-ratings' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { results = [] } = await db.prepare('SELECT id,name,genre,score,year,imdb_url AS imdbUrl,poster_url AS posterUrl,views,comment,private_comment AS privateComment,position FROM anime_ratings WHERE user_id=? ORDER BY position ASC').bind(user.id).all();
            return json({
                ratings: results
            });
        }
        if (route === '/api/anime-ratings/share' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const row = await db.prepare('SELECT token FROM anime_rating_shares WHERE user_id=?').bind(user.id).first();
            return json({
                token: row?.token || null
            });
        }
        if (route === '/api/anime-ratings/share' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const existing = await db.prepare('SELECT token FROM anime_rating_shares WHERE user_id=?').bind(user.id).first(), token = existing?.token || randomHex(24);
            if (!existing)
                await db.prepare('INSERT INTO anime_rating_shares (user_id,token) VALUES (?,?)').bind(user.id, token).run();
            return json({
                token
            });
        }
        if (route === '/api/anime-ratings/share' && method === 'DELETE') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            await db.prepare('DELETE FROM anime_rating_shares WHERE user_id=?').bind(user.id).run();
            return json({
                ok: true
            });
        }
        const sharedRatingMatch = route.match(/^\/api\/shared-ratings\/([a-f0-9]{48})$/);
        if (sharedRatingMatch && method === 'GET') {
            const token = sharedRatingMatch[1], owner = await db.prepare('SELECT u.id,u.name FROM anime_rating_shares s JOIN users u ON u.id=s.user_id WHERE s.token=?').bind(token).first();
            if (!owner)
                return error('Ссылка на рейтинг не найдена или отозвана.', 404);
            const { results = [] } = await db.prepare('SELECT id,name,genre,score,year,imdb_url AS imdbUrl,poster_url AS posterUrl,views,comment,position FROM anime_ratings WHERE user_id=? ORDER BY position ASC').bind(owner.id).all();
            return json({
                name: owner.name,
                ratings: results
            });
        }
        if (route === '/api/anime-ratings' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const data = await readJson(request, 140000);
            const name = typeof data.name === 'string' ? data.name.trim() : '', genre = typeof data.genre === 'string' ? data.genre.trim() : '', year = typeof data.year === 'string' ? data.year.trim() : '', imdbUrl = typeof data.imdbUrl === 'string' ? data.imdbUrl.trim() : '', posterUrl = typeof data.posterUrl === 'string' ? data.posterUrl.trim() : '', comment = typeof data.comment === 'string' ? data.comment.trim() : '', score = Number(data.score), views = Number(data.views ?? 1);
            if (data.privateComment !== undefined && (typeof data.privateComment !== 'string' || data.privateComment.length > 10000))
                return error('Личный комментарий должен содержать не более 10 000 символов.');
            if (!name || name.length > 120 || genre.length > 80 || year.length > 30 || !Number.isInteger(score) || score < 1 || score > 10 || !Number.isInteger(views) || views < 1 || views > 100000 || comment.length > 10000 || posterUrl.length > 1000 || (posterUrl && !/^https:\/\//i.test(posterUrl)) || imdbUrl && !/^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(imdbUrl))
                return error('Проверьте название, жанр, оценку от 1 до 10, просмотры и ссылку IMDb.');
            return await insertListEntry(db, 'anime_ratings', user.id, {
                name, genre, score, year, imdbUrl, posterUrl, views, comment, privateComment: data.privateComment?.trim() || ''
            }, data.position);
        }
        if (route === '/api/anime-ratings/import' && method === 'POST') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { ratings } = await readJson(request, 2000000);
            if (!Array.isArray(ratings) || !ratings.length || ratings.length > 2000)
                return error('В файле должно быть от 1 до 2000 строк рейтинга.');
            const clean = ratings.map((row, index) => {
                if (row.privateComment !== undefined && (typeof row.privateComment !== 'string' || row.privateComment.length > 10000))
                    throw new Error(`Проверь строку ${index + 1}: неверные значения.`);
                const name = typeof row.name === 'string' ? row.name.trim() : '', genre = typeof row.genre === 'string' ? row.genre.trim() : '', year = typeof row.year === 'string' ? row.year.trim() : '', imdbUrl = typeof row.imdbUrl === 'string' ? row.imdbUrl.trim() : '', posterUrl = typeof row.posterUrl === 'string' ? row.posterUrl.trim() : '', comment = typeof row.comment === 'string' ? row.comment.trim() : '', score = Number(row.score), views = Number(row.views ?? 1);
                if (!name || name.length > 120 || genre.length > 80 || year.length > 30 || !Number.isInteger(score) || score < 1 || score > 10 || !Number.isInteger(views) || views < 1 || views > 100000 || comment.length > 10000 || posterUrl.length > 1000 || (posterUrl && !/^https:\/\//i.test(posterUrl)) || imdbUrl && !/^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(imdbUrl))
                    throw new Error(`Проверь строку ${index + 1}: неверные значения.`);
                return {
                    id: crypto.randomUUID(),
                    name,
                    genre,
                    score,
                    year,
                    imdbUrl,
                    posterUrl,
                    views,
                    comment,
                    privateComment: row.privateComment?.trim() ?? null,
                    position: index + 1
                };
            });
            for (let offset = 0; offset < clean.length; offset += 100) {
                const statements = clean.slice(offset, offset + 100).map(row => db.prepare('INSERT INTO anime_ratings (id,user_id,name,genre,score,year,imdb_url,poster_url,views,comment,private_comment,position) VALUES (?,?,?,?,?,?,?,?,?,?,COALESCE(?,\'\'),?) ON CONFLICT(user_id,name) DO UPDATE SET genre=excluded.genre,score=excluded.score,year=excluded.year,imdb_url=excluded.imdb_url,poster_url=excluded.poster_url,views=excluded.views,comment=excluded.comment,private_comment=COALESCE(?,private_comment),position=excluded.position,updated_at=CURRENT_TIMESTAMP').bind(row.id, user.id, row.name, row.genre, row.score, row.year, row.imdbUrl, row.posterUrl, row.views, row.comment, row.privateComment, row.position, row.privateComment));
                await db.batch(statements);
            }
            return json({
                imported: clean.length
            });
        }
        if (route === '/api/anime-ratings/order' && method === 'PUT') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { ids } = await readJson(request, 100000), existing = await db.prepare('SELECT id FROM anime_ratings WHERE user_id=?').bind(user.id).all();
            if (!Array.isArray(ids) || ids.length !== existing.results.length || new Set(ids).size !== ids.length || ids.some(id => !existing.results.some(row => row.id === id)))
                return error('Список рейтинга изменился. Обнови страницу и повтори перемещение.', 409);
            for (let offset = 0; offset < ids.length; offset += 100) {
                const statements = ids.slice(offset, offset + 100).map((id, index) => db.prepare('UPDATE anime_ratings SET position=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?').bind(offset + index + 1, id, user.id));
                await db.batch(statements);
            }
            return json({
                ok: true
            });
        }
        const animeRatingMatch = route.match(/^\/api\/anime-ratings\/([^/]+)$/);
        if (animeRatingMatch && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const rating = await db.prepare('SELECT id,name,genre,score,year,imdb_url AS imdbUrl,poster_url AS posterUrl,views,comment,private_comment AS privateComment,position FROM anime_ratings WHERE id=? AND user_id=?').bind(decodeURIComponent(animeRatingMatch[1]), user.id).first();
            if (!rating)
                return error('Аниме не найдено в рейтинге.', 404);
            return json({
                rating
            });
        }
        if (animeRatingMatch && method === 'PUT') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const data = await readJson(request, 140000), id = decodeURIComponent(animeRatingMatch[1]), name = typeof data.name === 'string' ? data.name.trim() : '', genre = typeof data.genre === 'string' ? data.genre.trim() : '', year = typeof data.year === 'string' ? data.year.trim() : '', imdbUrl = typeof data.imdbUrl === 'string' ? data.imdbUrl.trim() : '', posterUrl = typeof data.posterUrl === 'string' ? data.posterUrl.trim() : '', comment = typeof data.comment === 'string' ? data.comment.trim() : '', score = Number(data.score), views = Number(data.views ?? 1);
            if (data.privateComment !== undefined && (typeof data.privateComment !== 'string' || data.privateComment.length > 10000))
                return error('Личный комментарий должен содержать не более 10 000 символов.');
            if (!name || name.length > 120 || genre.length > 80 || year.length > 30 || !Number.isInteger(score) || score < 1 || score > 10 || !Number.isInteger(views) || views < 1 || views > 100000 || comment.length > 10000 || posterUrl.length > 1000 || (posterUrl && !/^https:\/\//i.test(posterUrl)) || imdbUrl && !/^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(imdbUrl))
                return error('Проверьте название, жанр, оценку от 1 до 10, просмотры и ссылку IMDb.');
            const result = await db.prepare('UPDATE anime_ratings SET name=?,genre=?,score=?,year=?,imdb_url=?,poster_url=?,views=?,comment=?,private_comment=COALESCE(?,private_comment),updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?').bind(name, genre, score, year, imdbUrl, posterUrl, views, comment, data.privateComment?.trim() ?? null, id, user.id).run();
            if (!result.meta.changes)
                return error('Запись рейтинга не найдена.', 404);
            return json({
                rating: {
                    id,
                    name,
                    genre,
                    score,
                    year,
                    imdbUrl,
                    posterUrl,
                    views,
                    comment
                }
            });
        }
        if (animeRatingMatch && method === 'DELETE') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const result = await db.prepare('DELETE FROM anime_ratings WHERE id=? AND user_id=?').bind(decodeURIComponent(animeRatingMatch[1]), user.id).run();
            if (!result.meta.changes)
                return error('Запись рейтинга не найдена.', 404);
            return json({
                ok: true
            });
        }
        const recipeMatch = route.match(/^\/api\/recipes\/([^/]+)$/);
        if (recipeMatch && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const row = await db.prepare('SELECT id,name,time,description,ingredients,steps,image FROM user_recipes WHERE id=? AND user_id=?').bind(decodeURIComponent(recipeMatch[1]), user.id).first();
            if (!row)
                return error('Рецепт не найден.', 404);
            return json({
                recipe: {
                    ...row,
                    ingredients: JSON.parse(row.ingredients),
                    steps: JSON.parse(row.steps)
                }
            });
        }
        if (route === '/api/favorite-anime' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { results = [] } = await db.prepare('SELECT anime_id FROM favorite_anime WHERE user_id=? ORDER BY position').bind(user.id).all();
            return json({
                favorites: results.map(row => row.anime_id)
            });
        }
        if (route === '/api/favorite-anime/from-rating' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const [top, anime] = await Promise.all([
                db.prepare('SELECT name FROM anime_ratings WHERE user_id=? ORDER BY position ASC LIMIT 9').bind(user.id).all(),
                loadAnime(db)
            ]), normalize = value => String(value || '').normalize('NFKD').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), byName = new Map(anime.flatMap(item => [
                [
                    normalize(item.name),
                    item.id
                ],
                [
                    normalize(item.anilist_name),
                    item.id
                ]
            ])), found = [], missing = [];
            for (const row of top.results) {
                const id = byName.get(normalize(row.name));
                if (id && !found.includes(id))
                    found.push(id);
                else if (!id)
                    missing.push(row.name);
            }
            return json({
                favorites: found,
                matched: found.length,
                missing,
                total: top.results.length
            });
        }
        if (route === '/api/favorite-anime' && method === 'PUT') {
            if (!hasHeader(request, 'Origin', url.origin))
                return error('Недопустимый источник запроса.', 403);
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const { favorites } = await readJson(request, 10000);
            const catalog = await loadAnime(db), ids = new Set(catalog.map(item => item.id));
            if (!Array.isArray(favorites) || favorites.length > 9 || new Set(favorites).size !== favorites.length || favorites.some(id => !ids.has(id)))
                return error('Выберите не более девяти аниме из каталога.');
            const statements = [
                db.prepare('DELETE FROM favorite_anime WHERE user_id=?').bind(user.id),
                ...favorites.map((id, index) => db.prepare('INSERT INTO favorite_anime (user_id,anime_id,position) VALUES (?,?,?)').bind(user.id, id, index))
            ];
            await db.batch(statements);
            return json({
                favorites
            });
        }
        if (route === '/api/favorite-anime/similar-users' && method === 'GET') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const animeCatalog = await loadAnime(db), own = await db.prepare('SELECT anime_id FROM favorite_anime WHERE user_id=?').bind(user.id).all(), ids = own.results.map(row => row.anime_id);
            if (!ids.length)
                return json({
                    users: [],
                    favoriteCount: 0
                });
            const marks = ids.map(() => '?').join(',');
            const similar = await db.prepare(`SELECT u.id,u.name,COUNT(DISTINCT f.anime_id) AS sharedCount FROM favorite_anime f JOIN users u ON u.id=f.user_id WHERE f.anime_id IN (${marks}) AND u.id<>? GROUP BY u.id,u.name HAVING sharedCount>0 ORDER BY sharedCount DESC,u.name COLLATE NOCASE LIMIT 50`).bind(...ids, user.id).all();
            const rows = similar.results;
            const favoritesByUser = rows.length ? await db.prepare(`SELECT user_id,anime_id FROM favorite_anime WHERE user_id IN (${rows.map(() => '?').join(',')})`).bind(...rows.map(row => row.id)).all() : {
                results: []
            };
            return json({
                favoriteCount: ids.length,
                users: rows.map(row => ({
                    id: row.id,
                    name: row.name,
                    sharedCount: row.sharedCount,
                    sharedAnime: favoritesByUser.results.filter(item => item.user_id === row.id && ids.includes(item.anime_id)).map(item => animeCatalog.find(a => a.id === item.anime_id)?.name).filter(Boolean)
                }))
            });
        }
        if (route === '/api/favorite-anime/recommendations' && method === 'POST') {
            const user = await currentUser(request, db);
            if (!user)
                return error('Требуется вход.', 401);
            const anime = await loadAnime(db), favorites = await db.prepare('SELECT anime_id FROM favorite_anime WHERE user_id=? ORDER BY position').bind(user.id).all();
            const selected = favorites.results.map(row => anime.find(item => item.id === row.anime_id)).filter(Boolean);
            if (selected.length !== 9)
                return error('Сначала сохраните ровно девять любимых аниме.', 400);
            let modelName = 'Резервный подбор по жанрам', model = 'genre-similarity-fallback', modelSelection = 'fallback';
            const recommendationsList = recommendations(selected, anime);
            let fallbackReason = '';
            if (env.OPENROUTER_API_KEY) {
                try {
                    const candidates = anime.filter(item => !selected.some(choice => choice.id === item.id));
                    const prompt = `Любимые аниме: ${selected.map(item => item.name).join(', ')}. Из этого списка выбери девять ID по интересу: ${candidates.map(item => item.id).join(', ')}. Верни только ID, по одному на строку.`;
                    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
                            'Content-Type': 'application/json',
                            'HTTP-Referer': url.origin,
                            'X-Title': 'Kitsune'
                        },
                        body: JSON.stringify({
                            model: 'openrouter/free',
                            temperature: .2,
                            max_tokens: 600,
                            messages: [
                                {
                                    role: 'user',
                                    content: prompt
                                }
                            ]
                        }),
                        signal: AbortSignal.timeout(25000)
                    });
                    if (response.ok) {
                        const result = await response.json(), text = result.choices?.[0]?.message?.content || '', order = [
                            ...new Set(text.match(/[a-z][a-z0-9-]+/g) || [])
                        ].filter(id => candidates.some(item => item.id === id));
                        if (order.length) {
                            const ordered = order.map(id => recommendationsList.find(item => item.id === id)).filter(Boolean);
                            recommendationsList.splice(0, ordered.length, ...ordered);
                            model = result.model || 'openrouter/free';
                            modelName = 'OpenRouter Free Router + совпадение жанров';
                            modelSelection = 'router';
                        }
                    }
                    else
                        fallbackReason = `OpenRouter недоступен (HTTP ${response.status}).`;
                }
                catch {
                    fallbackReason = 'Не удалось связаться с OpenRouter; показан подбор по совпадению жанров.';
                }
            }
            return json({
                recommendations: recommendationsList,
                model,
                modelName,
                modelSelection,
                ...(fallbackReason ? {
                    fallbackReason
                } : {})
            });
        }
        return error('API route not found.', 404);
    }
    catch (cause) {
        const incidentId = crypto.randomUUID();
        console.error('Worker API error', JSON.stringify({
            incidentId,
            route,
            method,
            cause: String(cause?.message || cause),
            stack: cause?.stack
        }));
        const message = String(cause?.message || cause);
        if (/^Проверь строку \d+: неверные значения\.$/.test(message))
            return error(message, 400);
        if (/no such table|no such column|SQLITE_ERROR/i.test(message))
            return error('Схема D1 не установлена или устарела. Примените миграции из папки migrations к remote базе.', 503);
        if (/UNIQUE constraint failed:\s*users\.email/i.test(message))
            return error('Не удалось создать аккаунт.', 409);
        if (/UNIQUE constraint failed:\s*users\.username/i.test(message))
            return error('Это имя аккаунта уже занято.', 409);
        if (/UNIQUE constraint failed:\s*anime_ratings\.user_id,\s*anime_ratings\.name/i.test(message))
            return error('Это аниме уже есть в твоём рейтинге.', 409);
        if (/UNIQUE constraint failed:\s*watchlist_items\.user_id,\s*watchlist_items\.name/i.test(message))
            return error('Это аниме уже есть в списке «Посмотреть позже».', 409);
        return error(`Внутренняя ошибка сервера. Код: ${incidentId}`, 500);
    }
}
