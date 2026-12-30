const fs = require('node:fs');
const source = require('../IMDB/anime-offline-2026-27.json');
const { titles } = require('../imdb-animation-titles.json');
const { key } = require('../poster-catalog');
const entries = [];
const names = new Map();
for (const anime of source.data) {
    if (!anime.picture.startsWith('https://') || /raw\.githubusercontent|placeholder|questionmark/i.test(anime.picture)) continue;
    const year = anime.animeSeason.year || '';
    const aliases = [...new Set([anime.title, ...anime.synonyms].map(key).filter(Boolean))];
    const index = entries.push([anime.picture, year, aliases]) - 1;
    for (const alias of aliases) {
        const group = names.get(alias) || [];
        group.push(index);
        names.set(alias, group);
    }
}
const ids = {};
for (const [id, primary, original, year, , aliases = []] of titles) {
    if (!year) continue;
    const matches = new Set([primary, original, ...aliases].flatMap(name => names.get(key(name)) || [])
        .filter(index => String(entries[index][1]) === year));
    if (matches.size === 1) ids[id] = [...matches][0];
}
const catalog = {
    source: 'https://github.com/manami-project/anime-offline-database/releases/tag/2026-27',
    license: source.license, entries, ids
};
fs.writeFileSync('anime-posters.json', JSON.stringify(catalog));
console.log(entries.length, Object.keys(ids).length, entries[ids.tt32336365]?.[0]);
