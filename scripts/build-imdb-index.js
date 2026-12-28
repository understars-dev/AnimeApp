const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const projectRoot = path.resolve(__dirname, '..');
const sourcePath = path.join(projectRoot, 'IMDB', 'title.basics.tsv');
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

    titles.sort((left, right) => left[1].localeCompare(right[1], 'en'));
    fs.writeFileSync(outputPath, JSON.stringify({ source: 'IMDb title.basics.tsv', titles }));
    console.log(`Created IMDb search index with ${titles.length.toLocaleString()} titles.`);
}

buildIndex().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
