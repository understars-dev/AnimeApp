const titleInput = document.querySelector('#ratingForm [name="name"]');
const titleSuggestions = document.querySelector('#animeCatalog');
const genreInput = document.querySelector('#ratingForm [name="genre"]');
const yearInput = document.querySelector('#ratingForm [name="year"]');
const imdbInput = document.querySelector('#ratingForm [name="imdbUrl"]');

let imdbTitles = [];
let imdbLoadPromise;
let catalogNames = [];
let searchTimer;

async function loadImdbTitles() {
    if (!imdbLoadPromise) {
        imdbLoadPromise = fetch('/imdb-animation-titles.json')
            .then(response => {
                if (!response.ok) throw new Error('IMDb index is unavailable.');
                return response.json();
            })
            .then(data => {
                imdbTitles = data.titles || [];
                return imdbTitles;
            })
            .catch(() => []);
    }

    return imdbLoadPromise;
}

function normalized(value) {
    return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

function findExactTitle(value) {
    const query = normalized(value);
    return imdbTitles.find(([id, primaryTitle, originalTitle]) =>
        normalized(primaryTitle) === query || (originalTitle && normalized(originalTitle) === query)
    );
}

function renderTitleSuggestions(query) {
    const search = normalized(query);
    if (search.length < 2) {
        titleSuggestions.innerHTML = catalogNames
            .slice(0, 12)
            .map(name => `<option value="${escapeSuggestion(name)}"></option>`)
            .join('');
        return;
    }

    const matches = [];
    for (const title of imdbTitles) {
        const [id, primaryTitle, originalTitle, year, genres] = title;
        const primary = normalized(primaryTitle);
        const original = normalized(originalTitle || '');
        const matchAt = primary.indexOf(search);
        const originalMatchAt = original ? original.indexOf(search) : -1;
        if (matchAt < 0 && originalMatchAt < 0) continue;

        matches.push({
            id,
            name: primaryTitle,
            year,
            genres,
            matchAt: matchAt < 0 ? originalMatchAt + 1 : matchAt
        });
    }

    matches.sort((left, right) => left.matchAt - right.matchAt || left.name.localeCompare(right.name));
    titleSuggestions.innerHTML = matches
        .slice(0, 20)
        .map(({ id, name, year, genres }) => {
            const details = [year, genres?.replaceAll(',', ', ')].filter(Boolean).join(' · ');
            return `<option value="${escapeSuggestion(name)}" label="${escapeSuggestion(details || id)}"></option>`;
        })
        .join('');
}

function escapeSuggestion(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[character]));
}

titleInput.addEventListener('focus', async () => {
    await loadImdbTitles();
    renderTitleSuggestions(titleInput.value);
});

titleInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
        await loadImdbTitles();
        renderTitleSuggestions(titleInput.value);
    }, 120);
});

titleInput.addEventListener('change', async () => {
    await loadImdbTitles();
    const title = findExactTitle(titleInput.value);
    if (!title) return;

    const [id, primaryTitle, originalTitle, year, genres] = title;
    titleInput.value = primaryTitle;
    if (!genreInput.value && genres) genreInput.value = genres.replaceAll(',', ', ');
    if (!yearInput.value && year) yearInput.value = year;
    if (!imdbInput.value) imdbInput.value = `https://www.imdb.com/title/${id}/`;
});

fetch('/api/anime')
    .then(response => response.ok ? response.json() : null)
    .then(data => {
        catalogNames = data?.anime?.map(item => item.name) || [];
        if (document.activeElement !== titleInput && titleInput.value.length < 2) {
            renderTitleSuggestions(titleInput.value);
        }
    })
    .catch(() => {});
