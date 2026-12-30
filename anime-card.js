const params = new URLSearchParams(location.search), id = params.get('id'), share = params.get('share'), watchlist = params.has('watchlist'), error = document.querySelector('#animeCardError'), card = document.querySelector('#animeDetailCard');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));
const backLink = document.querySelector('#ratingBackLink');
backLink.href = share ? `rating.html?share=${encodeURIComponent(share)}` : watchlist ? 'watchlist.html' : 'rating.html';
if (watchlist)
    backLink.textContent = '← К списку';
function render(rating) {
    if (!share && rating.privateComment) {
        const note = document.querySelector('#privateComment');
        note.textContent = rating.privateComment;
        note.parentElement.hidden = false;
    }
    document.querySelector('#animeStatus').textContent = watchlist && !share ? 'Посмотреть позже' : 'Просмотрено';
    document.title = `${rating.name} — Kitsune`;
    const imdbTitle = document.querySelector('#animeDetailName'), plainTitle = document.querySelector('#animeDetailNameText');
    plainTitle.textContent = rating.name;
    if (rating.imdbUrl) {
        imdbTitle.textContent = rating.name;
        imdbTitle.href = rating.imdbUrl;
        imdbTitle.hidden = false;
        plainTitle.hidden = true;
    }
    else {
        imdbTitle.hidden = true;
        plainTitle.hidden = false;
    }
    document.querySelector('#animeDetailScore').textContent = String(rating.score);
    document.querySelector('#animeDetailMeta').textContent = [
        rating.genre,
        rating.year
    ].filter(Boolean).join(' · ') || 'Жанр и год не указаны';
    document.querySelector('#animeDetailComment').textContent = rating.comment || 'Комментария пока нет.';
    const poster = document.querySelector('#animeDetailPoster');
    const posterUrl = rating.posterUrl || (watchlist ? '' : posterCatalog.find(rating)?.url);
    card.hidden = false;
    if (!posterUrl && !share) {
        poster.textContent = '…';
        posterCatalog.resolve(rating).then(url => showPoster(poster, rating, url));
    } else {
        showPoster(poster, rating, posterUrl);
    }
}
function showPoster(poster, rating, posterUrl) {
    if (posterUrl) {
        const image = document.createElement('img');
        image.referrerPolicy = 'no-referrer';
        image.src = posterUrl;
        image.alt = `Постер ${rating.name}`;
        image.addEventListener('error', async () => {
            if (!share && rating.posterUrl) {
                const replacement = await posterCatalog.resolve({ ...rating, posterUrl: '' });
                if (replacement && replacement !== posterUrl) {
                    showPoster(poster, { ...rating, posterUrl: '' }, replacement);
                    return;
                }
            }
            poster.textContent = 'Постер недоступен';
        });
        poster.replaceChildren(image);
    }
    else
        poster.textContent = 'Постера нет';
}
async function load() {
    try {
        const response = share ? await fetch(`/api/shared-ratings/${encodeURIComponent(share)}`) : await fetch(watchlist ? `/api/watchlist/${encodeURIComponent(id || '')}` : `/api/anime-ratings/${encodeURIComponent(id || '')}`);
        const data = await response.json();
        if (!response.ok)
            throw new Error(data.error || 'Не удалось открыть карточку.');
        const rating = share ? data.ratings.find(item => item.id === id) : data.rating;
        if (!rating)
            throw new Error('Аниме не найдено в списке.');
        if (watchlist)
            document.querySelector('.anime-card-page .eyebrow').textContent = 'ИЗ СПИСКА «ПОСМОТРЕТЬ ПОЗЖЕ»';
        render(rating);
    }
    catch (exception) {
        error.textContent = exception.message || 'Не удалось открыть карточку.';
    }
}
load();
