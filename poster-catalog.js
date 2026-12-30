const posterCatalog = (() => {
    const entries = [
        {
            id: 'tt2560140',
            names: ['Attack on Titan', 'Атака титанов', 'Вторжение титанов', 'Shingeki no Kyojin'],
            year: '2013',
            genres: 'Action,Adventure,Animation',
            url: 'https://m.media-amazon.com/images/M/MV5BZjliODY5MzQtMmViZC00MTZmLWFhMWMtMjMwM2I3OGY1MTRiXkEyXkFqcGc@._V1_.jpg'
        },
        {
            id: 'tt22248376',
            names: ["Frieren: Beyond Journey's End", 'Провожающая в последний путь Фрирен', 'Sôsô no Furîren'],
            year: '2023',
            genres: 'Adventure,Animation,Comedy',
            url: 'https://m.media-amazon.com/images/M/MV5BZTI4ZGMxN2UtODlkYS00MTBjLWE1YzctYzc3NDViMGI0ZmJmXkEyXkFqcGc@._V1_FMjpg_UX1000_.jpg'
        }
    ];
    const normalize = value => String(value || '').trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ');
    function find({ imdbUrl, name, year }) {
        if (imdbUrl) {
            const id = imdbUrl.match(/\/title\/(tt\d+)\b/i)?.[1];
            return entries.find(entry => entry.id === id);
        }
        const start = String(year || '').match(/\d{4}/)?.[0];
        return entries.find(entry => (!start || start === entry.year) &&
            entry.names.some(alias => normalize(alias) === normalize(name)));
    }
    let titlesPromise;
    let titleIndex;
    const requests = new Map();

    function loadTitles() {
        return titlesPromise ??= fetch('/imdb-animation-titles.json')
            .then(response => {
                if (!response.ok) throw new Error('IMDb index is unavailable.');
                return response.json();
            })
            .then(data => data.titles)
            .catch(() => {
                titlesPromise = null;
                return [];
            });
    }

    async function resolveId(item) {
        if (item.imdbUrl) return item.imdbUrl.match(/\/title\/(tt\d{7,12})\b/i)?.[1];
        if (!titleIndex) {
            const titles = await loadTitles();
            if (!titles.length) return;
            if (!titleIndex) {
                titleIndex = new Map();
                for (const [id, primary, original, year, , aliases = []] of titles) {
                    for (const name of [primary, original, ...aliases]) {
                        if (!name) continue;
                        const key = normalize(name);
                        const matches = titleIndex.get(key) || [];
                        if (!matches.some(match => match.id === id)) matches.push({ id, year });
                        titleIndex.set(key, matches);
                    }
                }
            }
        }
        const year = String(item.year || '').match(/\d{4}/)?.[0];
        const matches = (titleIndex.get(normalize(item.name)) || [])
            .filter(title => !year || title.year === year);
        if (matches.length === 1) return matches[0].id;
    }

    function loadImage(url) {
        return new Promise(resolve => {
            const image = new Image();
            image.referrerPolicy = 'no-referrer';
            const timer = setTimeout(() => finish(''), 3500);
            function finish(result) {
                clearTimeout(timer);
                image.onload = image.onerror = null;
                resolve(result);
            }
            image.onload = () => finish(image.naturalWidth ? url : '');
            image.onerror = () => finish('');
            image.src = url;
        });
    }

    async function fetchPoster(id) {
        const known = entries.find(entry => entry.id === id);
        const primary = known?.url || await fetch(`/api/imdb-poster/${id}`, {
            signal: AbortSignal.timeout(4000)
        }).then(response => response.ok ? response.json() : null)
          .then(data => data?.posterUrl)
          .catch(() => '');
        if (primary && await loadImage(primary)) return primary;
        return loadImage(`https://images.metahub.space/poster/medium/${id}/img`);
    }

    async function resolve(item) {
        if (item.posterUrl) return item.posterUrl;
        const id = find(item)?.id || await resolveId(item);
        if (!id) return '';
        if (!requests.has(id)) {
            const result = fetchPoster(id).catch(() => '').then(url => {
                if (!url) requests.delete(id);
                return url;
            });
            requests.set(id, result);
        }
        return requests.get(id);
    }
    return { find, loadTitles, resolve, byId: id => entries.find(entry => entry.id === id) };
})();

if (typeof module !== 'undefined') module.exports = posterCatalog;
