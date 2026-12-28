const fs = require('node:fs');
const path = require('node:path');
const root = __dirname, dist = path.join(root, 'dist');
const files = [
    'index.html',
    'kitchen.html',
    'profile.html',
    'auth.html',
    'recipe.html',
    'anime.html',
    'rating.html',
    'watchlist.html',
    'anime-card.html',
    'style.css',
    'app.js',
    'kitchen.js',
    'profile.js',
    'auth.js',
    'auth-state.js',
    'recipe-detail.js',
    'anime.js',
    'rating.js',
    'watchlist.js',
    'anime-card.js',
    'imdb-search.js',
    'imdb-animation-titles.json',
    'language.js'
];
if (path.dirname(path.resolve(dist)) !== path.resolve(root))
    throw new Error('Refusing to build outside the project directory.');
fs.rmSync(dist, {
    recursive: true,
    force: true
});
fs.mkdirSync(dist, {
    recursive: true
});
for (const file of files)
    fs.copyFileSync(path.join(root, file), path.join(dist, file));
console.log(`Prepared ${files.length} Cloudflare Worker assets in dist/`);
