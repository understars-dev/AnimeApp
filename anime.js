let titles = [];
const catalog = document.querySelector('#animeCatalog'), selectedGrid = document.querySelector('#selectedAnimeGrid'), searchInput = document.querySelector('#animeSearch'), count = document.querySelector('#selectedCount'), progress = document.querySelector('#selectionProgress'), error = document.querySelector('#animeError'), saveButton = document.querySelector('#saveAnime'), recommendButton = document.querySelector('#recommendAnime'), recommendationHint = document.querySelector('#recommendationHint'), recommendationError = document.querySelector('#recommendationError'), recommendationResults = document.querySelector('#recommendationResults'), similarUsersList = document.querySelector('#similarUsersList');
let selected = [], savedFavorites = [], coverById = {}, selectionLoaded = false;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));
function attachCovers(root = document) {
    root.querySelectorAll('[data-cover-id]').forEach(container => {
        const url = coverById[container.dataset.coverId];
        if (!url || container.querySelector('img'))
            return;
        const image = document.createElement('img');
        image.src = url;
        image.alt = '';
        image.loading = 'lazy';
        image.addEventListener('error', () => image.remove());
        container.append(image);
    });
}
async function loadCatalog() {
    try {
        const response = await fetch('/api/anime');
        if (!response.ok)
            throw new Error('Не удалось загрузить каталог аниме из базы.');
        const data = await response.json();
        titles = data.anime;
        render();
        load();
        loadCovers();
    }
    catch (exception) {
        error.textContent = exception.message || 'Не удалось загрузить каталог.';
    }
}
async function loadCovers() {
    try {
        const cacheKey = 'kitsune-anime-covers-v1', cached = JSON.parse(sessionStorage.getItem(cacheKey) || '{}');
        if (Object.keys(cached).length)
            coverById = cached;
        else {
            const fields = titles.map((title, index) => `a${index}: Media(search:${JSON.stringify(title.anilistName)}, type:ANIME){coverImage{large}}`).join('\n');
            const response = await fetch('https://graphql.anilist.co', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    query: `query{${fields}}`
                })
            });
            if (!response.ok)
                return;
            const result = await response.json();
            coverById = Object.fromEntries(titles.flatMap((title, index) => {
                const url = result.data?.[`a${index}`]?.coverImage?.large;
                return typeof url === 'string' && url.startsWith('https://s4.anilist.co/') ? [
                    [
                        title.id,
                        url
                    ]
                ] : [];
            }));
            sessionStorage.setItem(cacheKey, JSON.stringify(coverById));
        }
        render();
        attachCovers(recommendationResults);
    }
    catch { }
}
function updateRecommendationState() {
    const matchesSaved = selected.length === 9 && selected.length === savedFavorites.length && selected.every((id, index) => id === savedFavorites[index]);
    recommendButton.disabled = !matchesSaved;
    recommendationHint.textContent = matchesSaved ? 'Готово: попроси ИИ подобрать ещё девять тайтлов по твоим вкусам.' : 'Сохрани ровно девять выбранных аниме, чтобы получить персональные рекомендации.';
}
function render() {
    count.textContent = selected.length;
    progress.style.width = `${selected.length / 9 * 100}%`;
    selectedGrid.innerHTML = Array.from({
        length: 9
    }, (_, index) => {
        const title = titles.find(item => item.id === selected[index]);
        return title ? `<button class="anime-picked-card ${title.tone}" type="button" data-remove-anime="${title.id}" aria-label="Убрать ${title.name} из выбора"><span class="anime-picked-art" data-cover-id="${title.id}"><span>${title.emoji}</span></span><span class="anime-picked-copy"><b>${title.name}</b><small>${title.genre}</small></span><i>×</i></button>` : `<div class="anime-picked-empty" aria-label="Свободное место ${index + 1}"><span>${index + 1}</span><small>Выбери аниме</small></div>`;
    }).join('');
    selectedGrid.querySelectorAll('[data-remove-anime]').forEach(button => button.addEventListener('click', () => {
        selected = selected.filter(id => id !== button.dataset.removeAnime);
        error.textContent = '';
        recommendationError.textContent = '';
        recommendationResults.replaceChildren();
        render();
        updateRecommendationState();
    }));
    const query = searchInput.value.trim().toLocaleLowerCase('ru');
    const visibleTitles = query ? titles.filter(title => `${title.name} ${title.genre}`.toLocaleLowerCase('ru').includes(query)) : titles;
    catalog.innerHTML = visibleTitles.length ? visibleTitles.map(title => {
        const isSelected = selected.includes(title.id);
        return `<button type="button" class="anime-card ${title.tone} ${isSelected ? 'selected' : ''}" data-anime="${title.id}" aria-pressed="${isSelected}" ${selectionLoaded ? '' : 'disabled'}><span class="anime-card-art" data-cover-id="${title.id}"><span>${title.emoji}</span><i>${isSelected ? '✓' : '+'}</i></span><span class="anime-card-copy"><b>${title.name}</b><small>${title.genre}</small></span></button>`;
    }).join('') : '<p class="anime-search-empty">Не нашлось аниме по этому запросу.</p>';
    catalog.querySelectorAll('[data-anime]').forEach(button => button.addEventListener('click', () => {
        if (!selectionLoaded)
            return;
        const id = button.dataset.anime;
        if (selected.includes(id))
            selected = selected.filter(item => item !== id);
        else if (selected.length < 9)
            selected.push(id);
        else {
            error.textContent = 'Уже выбрано девять тайтлов. Сними выбор с одного, чтобы добавить другой.';
            return;
        }
        error.textContent = '';
        recommendationError.textContent = '';
        recommendationResults.replaceChildren();
        render();
        updateRecommendationState();
    }));
    attachCovers(selectedGrid);
    attachCovers(catalog);
}
async function load() {
    searchInput.disabled = true;
    searchInput.placeholder = 'Загружаем твою подборку…';
    try {
        const response = await fetch('/api/favorite-anime');
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error('Не удалось загрузить выбор.');
        const data = await response.json();
        selected = data.favorites;
        savedFavorites = [
            ...selected
        ];
    }
    catch (exception) {
        error.textContent = exception.message || 'Сервер недоступен.';
    }
    finally {
        selectionLoaded = true;
        searchInput.disabled = false;
        searchInput.placeholder = 'Например, Наруто или фэнтези';
        render();
        updateRecommendationState();
    }
}
function sharedAnimeLabel(count) {
    const lastTwo = count % 100, last = count % 10;
    if (lastTwo >= 11 && lastTwo <= 14)
        return 'общих аниме';
    if (last === 1)
        return 'общее аниме';
    if (last >= 2 && last <= 4)
        return 'общих аниме';
    return 'общих аниме';
}
async function loadSimilarUsers() {
    try {
        const response = await fetch('/api/favorite-anime/similar-users');
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        const data = await response.json();
        if (!response.ok)
            throw new Error(data.error || 'Не удалось найти похожие подборки.');
        similarUsersList.innerHTML = data.users.length ? data.users.map(user => `<article class="similar-user"><span class="similar-user-avatar" aria-hidden="true">${escapeHtml([
            ...user.name.trim()
        ][0]?.toLocaleUpperCase('ru') || '✦')}</span><div class="similar-user-copy"><b>${escapeHtml(user.name)}</b><span>${user.sharedCount} ${sharedAnimeLabel(user.sharedCount)}</span>${user.sharedAnime.length ? `<small>${user.sharedAnime.map(escapeHtml).join(' · ')}</small>` : ''}</div></article>`).join('') : '<p class="similar-users-empty">Пока нет пользователей с совпадениями. Сохрани любимые аниме и загляни сюда позже.</p>';
    }
    catch (exception) {
        similarUsersList.innerHTML = `<p class="similar-users-empty">${escapeHtml(exception.message || 'Не удалось загрузить похожие подборки.')}</p>`;
    }
}
saveButton.addEventListener('click', async () => {
    error.textContent = '';
    saveButton.disabled = true;
    saveButton.textContent = 'Сохраняем…';
    try {
        const response = await fetch('/api/favorite-anime', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                favorites: selected
            })
        });
        const data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось сохранить выбор.');
        selected = data.favorites;
        savedFavorites = [
            ...selected
        ];
        updateRecommendationState();
        saveButton.textContent = 'Сохранено ✓';
        window.setTimeout(() => {
            saveButton.textContent = 'Сохранить выбор ✦';
        }, 1800);
    }
    catch (exception) {
        error.textContent = exception.message || 'Не удалось сохранить выбор.';
        saveButton.textContent = 'Сохранить выбор ✦';
    }
    finally {
        saveButton.disabled = false;
    }
});
recommendButton.addEventListener('click', async () => {
    recommendationError.textContent = '';
    recommendButton.disabled = true;
    recommendButton.textContent = 'Ищем рекомендации…';
    recommendationResults.innerHTML = '<p class="recommendation-loading">Сверяем твои вкусы с бесплатной текстовой моделью. Это может занять несколько секунд.</p>';
    try {
        const response = await fetch('/api/favorite-anime/recommendations', {
            method: 'POST'
        });
        const data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось получить рекомендации.');
        const fallback = data.modelSelection === 'fallback', modelName = escapeHtml(data.modelName || 'Резервный подбор по жанрам'), modelId = escapeHtml(data.model || ''), reason = data.fallbackReason ? escapeHtml(data.fallbackReason) : '';
        const method = data.modelSelection === 'router' ? 'OpenRouter автоматически выбрал бесплатную модель' : data.modelSelection === 'intelligence' ? 'Модель выбрана по рейтингу интеллекта среди бесплатных текстовых моделей' : reason || 'Причина не указана сервером.';
        recommendationResults.innerHTML = `<p class="recommendation-model">${fallback ? 'Резервный подбор:' : 'Модель рекомендаций:'} <b>${modelName}</b>${modelId ? `<code>${modelId}</code>` : ''} · ${method}</p><div class="recommendation-grid">${data.recommendations.map((item, index) => {
            const title = titles.find(entry => entry.id === item.id);
            return `<article class="recommendation-card"><span class="recommendation-rank">${String(index + 1).padStart(2, '0')}</span><div class="recommendation-poster" data-cover-id="${escapeHtml(item.id)}"><span>${title?.emoji || '🎬'}</span></div><div class="recommendation-copy"><h3>${escapeHtml(title?.name || item.id)}</h3><small>${escapeHtml(title?.genre || '')}</small><p>${escapeHtml(item.reason)}</p></div></article>`;
        }).join('')}</div>`;
        attachCovers(recommendationResults);
    }
    catch (exception) {
        recommendationResults.replaceChildren();
        recommendationError.textContent = exception.message || 'Не удалось получить рекомендации.';
    }
    finally {
        recommendButton.disabled = false;
        recommendButton.textContent = 'Подобрать 9 аниме ✦';
        updateRecommendationState();
    }
});
updateRecommendationState();
searchInput.addEventListener('input', render);
document.querySelector('#buildFromRating').addEventListener('click', async () => {
    error.textContent = '';
    const button = document.querySelector('#buildFromRating');
    button.disabled = true;
    button.textContent = 'Собираем…';
    try {
        const response = await fetch('/api/favorite-anime/from-rating');
        const data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось прочитать личный рейтинг.');
        selected = data.favorites;
        recommendationError.textContent = '';
        recommendationResults.replaceChildren();
        render();
        updateRecommendationState();
        if (!data.total)
            error.textContent = 'Личный рейтинг пока пуст.';
        else if (data.missing.length)
            error.textContent = `Добавлено ${data.matched} из ${data.total}. Не нашлись в каталоге: ${data.missing.join(', ')}.`;
        else
            error.textContent = `Девятка собрана из топ-9 рейтинга (${data.matched} тайтлов). Нажми «Сохранить выбор».`;
    }
    catch (exception) {
        error.textContent = exception.message || 'Не удалось собрать девятку.';
    }
    finally {
        button.disabled = false;
        button.textContent = 'Собрать из топ-9 рейтинга';
    }
});
render();
loadCatalog();
loadSimilarUsers();
