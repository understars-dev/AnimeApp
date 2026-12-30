import posterCatalog from './poster-catalog.js';

export async function lookupPoster(id) {
    if (!/^tt\d{7,12}$/.test(id)) return '';
    const known = posterCatalog.byId(id);
    if (known) return known.url;
    try {
        const response = await fetch(`https://api.imdbapi.dev/titles/${id}`, {
            signal: AbortSignal.timeout(3500),
            redirect: 'error',
            headers: { Accept: 'application/json' }
        });
        if (response.ok) {
            const title = await response.json();
            const url = title.primaryImage?.url;
            if ((!title.id || title.id === id) && typeof url === 'string' &&
                url.length <= 1000 && url.startsWith('https://m.media-amazon.com/images/')) {
                return url;
            }
        }
    } catch {
        // Poster availability must not prevent saving the title.
    }
    return '';
}
