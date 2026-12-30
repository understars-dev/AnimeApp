const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const projectRoot = path.resolve(__dirname, '..');
const sourcePath = path.join(projectRoot, 'IMDB', 'title.basics.tsv');
const alternateTitlesPath = path.join(projectRoot, 'IMDB', 'title.akas.tsv');
const outputPath = path.join(projectRoot, 'imdb-animation-titles.json');
const includedTypes = new Set([
    'movie',
    'short',
    'tvMiniSeries',
    'tvMovie',
    'tvSeries',
    'tvSpecial'
]);

async function buildIndex() {
    if (!fs.existsSync(sourcePath)) {
        throw new Error(`IMDb dataset not found: ${sourcePath}`);
    }

    const input = readline.createInterface({
        input: fs.createReadStream(sourcePath, { encoding: 'utf8' }),
        crlfDelay: Infinity
    });
    const titles = [];
    let isHeader = true;

    for await (const line of input) {
        if (isHeader) {
            isHeader = false;
            continue;
        }

        const [id, titleType, primaryTitle, originalTitle, isAdult, startYear, , , genres] = line.split('\t');
        if (isAdult === '1' || !includedTypes.has(titleType) || !genres.split(',').includes('Animation')) {
            continue;
        }

        titles.push([
            id,
            primaryTitle,
            originalTitle === '\\N' ? '' : originalTitle,
            startYear === '\\N' ? '' : startYear,
            genres === '\\N' ? '' : genres
        ]);
    }

    const titlesById = new Map(titles.map(title => [title[0], title]));
    let aliasHeader = true;

    if (fs.existsSync(alternateTitlesPath)) {
        const aliases = readline.createInterface({
            input: fs.createReadStream(alternateTitlesPath, { encoding: 'utf8' }),
            crlfDelay: Infinity
        });

        for await (const line of aliases) {
            if (aliasHeader) {
                aliasHeader = false;
                continue;
            }

            const [id, , title, region, language] = line.split('\t');
            const match = titlesById.get(id);
            const isRussian = language === 'ru' || (region === 'RU' && language === '\\N');
            if (!match || !isRussian || !/[А-Яа-яЁё]/.test(title)) continue;

            if (!match[5]) match[5] = [];
            if (!match[5].some(alias => alias.toLocaleLowerCase('ru') === title.toLocaleLowerCase('ru'))) {
                match[5].push(title);
            }
        }
    }

    titles.sort((left, right) => left[1].localeCompare(right[1], 'en'));
    fs.writeFileSync(outputPath, JSON.stringify({ source: 'IMDb title.basics.tsv', titles }));
    const russianAliases = titles.reduce((count, title) => count + (title[5]?.length || 0), 0);
    console.log(`Created IMDb search index with ${titles.length.toLocaleString()} titles and ${russianAliases.toLocaleString()} Russian titles.`);
}

buildIndex().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
