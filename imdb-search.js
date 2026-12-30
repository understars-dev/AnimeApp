const titleInput = document.querySelector('#ratingForm [name="name"]');
const titleSuggestions = document.querySelector('#animeCatalog');
const genreInput = document.querySelector('#ratingForm [name="genre"]');
const yearInput = document.querySelector('#ratingForm [name="year"]');
const imdbInput = document.querySelector('#ratingForm [name="imdbUrl"]');
const posterInput = titleInput.form.elements.posterUrl;
const posterStatus = document.createElement('small');
posterStatus.setAttribute('role', 'status');
posterInput.after(posterStatus);
let posterRequest;
let automaticPoster = '';
let automaticLink = '';
let formVersion = 0;

async function waitForPoster() {
    const version = formVersion;
    if (!imdbInput.value && !posterInput.value) fillTitle();
    while (posterRequest && version === formVersion) {
        const request = posterRequest;
        await request.promise;
        if (request === posterRequest) break;
    }
    return version === formVersion && !titleInput.form.hidden;
}

function cancelPoster() {
    posterRequest?.controller.abort();
    posterRequest = null;
    posterStatus.textContent = '';
}

function updatePoster() {
    const id = imdbInput.value.trim().match(/^https:\/\/(?:www\.)?imdb\.com\/title\/(tt\d{7,12})\/?(?:\?.*)?$/i)?.[1];
    if (posterRequest?.id === id && id) return posterRequest.promise;
    cancelPoster();
    if (!id || posterInput.value.trim()) return;

    const controller = new AbortController();
    const request = { id, controller };
    posterRequest = request;
    const english = document.documentElement.lang === 'en';
    const known = posterCatalog.byId(id);
    if (known) {
        posterInput.value = automaticPoster = known.url;
        posterStatus.textContent = english ? 'Poster added' : 'Постер добавлен';
        posterRequest = null;
        return;
    }
    posterStatus.textContent = english ? 'Looking for a poster…' : 'Ищу постер…';
    const timeout = setTimeout(() => controller.abort(), 5000);
    request.promise = fetch(`/api/imdb-poster/${id}`, { signal: controller.signal })
        .then(response => response.ok ? response.json() : null)
        .catch(() => null)
        .then(data => {
            if (posterRequest !== request || posterInput.value.trim()) return;
            if (data?.posterUrl) {
                posterInput.value = automaticPoster = data.posterUrl;
                posterStatus.textContent = english ? 'Poster added' : 'Постер добавлен';
            } else {
                posterStatus.textContent = english
                    ? 'Poster unavailable. Paste a link or save without one.'
                    : 'Постер не найден. Вставьте ссылку или сохраните без него.';
            }
        })
        .finally(() => clearTimeout(timeout));
    return request.promise;
}

function clearAutomaticPoster() {
    cancelPoster();
    if (posterInput.value === automaticPoster) posterInput.value = '';
    automaticPoster = '';
}

posterInput.addEventListener('input', () => {
    cancelPoster();
    automaticPoster = '';
});
imdbInput.addEventListener('input', () => {
    automaticLink = '';
    clearAutomaticPoster();
    updatePoster();
});
titleInput.form.addEventListener('reset', () => {
    formVersion++;
    cancelPoster();
    automaticPoster = automaticLink = '';
    queueMicrotask(() => {
        if (titleInput.form.hidden) return;
        if (imdbInput.value) updatePoster();
        else if (!posterInput.value && titleInput.value) fillTitle();
    });
});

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
    return imdbTitles.find(([id, primaryTitle, originalTitle, year, genres, russianTitles = []]) =>
        normalized(primaryTitle) === query ||
        (originalTitle && normalized(originalTitle) === query) ||
        russianTitles.some(title => normalized(title) === query)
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

    const prefixMatches = [];
    const containsMatches = [];
    for (const title of imdbTitles) {
        const [id, primaryTitle, originalTitle, year, genres, russianTitles = []] = title;
        let matchedName = '';
        let matchAt = -1;
        for (const candidate of [primaryTitle, originalTitle, ...russianTitles]) {
            if (!candidate) continue;
            const candidateIndex = normalized(candidate).indexOf(search);
            if (candidateIndex >= 0 && (matchAt < 0 || candidateIndex < matchAt)) {
                matchedName = candidate;
                matchAt = candidateIndex;
                if (matchAt === 0) break;
            }
        }
        if (matchAt < 0) continue;

        const match = {
            id,
            name: matchedName,
            primaryTitle,
            year,
            genres
        };
        const destination = matchAt === 0 ? prefixMatches : containsMatches;
        if (destination.length < 20) destination.push(match);
    }

    const matches = [...prefixMatches, ...containsMatches].slice(0, 20);
    titleSuggestions.innerHTML = matches
        .map(({ id, name, primaryTitle, year, genres }) => {
            const titleDetails = name === primaryTitle ? '' : primaryTitle;
            const details = [year, titleDetails, genres?.replaceAll(',', ', ')].filter(Boolean).join(' · ');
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
    if (automaticLink && imdbInput.value === automaticLink) {
        imdbInput.value = automaticLink = '';
        clearAutomaticPoster();
    }
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
        const version = formVersion;
        const value = titleInput.value;
        if (posterCatalog.find({ name: value, year: yearInput.value })) fillTitle();
        await loadImdbTitles();
        if (version !== formVersion || value !== titleInput.value) return;
        renderTitleSuggestions(titleInput.value);
        if (!imdbInput.value && document.activeElement !== titleInput) fillTitle();
    }, 120);
});

function fillTitle() {
    if (!titleInput.value.trim()) return;
    const known = posterCatalog.find({ name: titleInput.value, year: yearInput.value });
    const title = known
        ? [known.id, known.names[0], '', known.year, known.genres, known.names.slice(1)]
        : findExactTitle(titleInput.value);
    if (!title) return;
    const start = yearInput.value.match(/\d{4}/)?.[0];
    if (start && title[3] && start !== title[3]) return;

    const [id, primaryTitle, originalTitle, year, genres, russianTitles = []] = title;
    const selectedRussianTitle = russianTitles.find(name => normalized(name) === normalized(titleInput.value));
    titleInput.value = selectedRussianTitle || primaryTitle;
    if (!genreInput.value && genres) genreInput.value = genres.replaceAll(',', ', ');
    if (!yearInput.value && year) yearInput.value = year;
    if (!imdbInput.value) imdbInput.value = automaticLink = `https://www.imdb.com/title/${id}/`;
    updatePoster();
}

titleInput.addEventListener('change', fillTitle);

fetch('/api/anime')
    .then(response => response.ok ? response.json() : null)
    .then(data => {
        catalogNames = data?.anime?.map(item => item.name) || [];
        if (document.activeElement !== titleInput && titleInput.value.length < 2) {
            renderTitleSuggestions(titleInput.value);
        }
    })
    .catch(() => {});
