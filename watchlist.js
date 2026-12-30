const form = document.querySelector('#ratingForm'), rows = document.querySelector('#ratingRows'), pageError = document.querySelector('#ratingPageError'), formError = document.querySelector('#ratingError'), fileInput = document.querySelector('#ratingImport'), searchInput = document.querySelector('#ratingSearch'), genreFilter = document.querySelector('#ratingGenreFilter'), scoreFilter = document.querySelector('#ratingScoreFilter'), sortSelect = document.querySelector('#ratingSort'), filterSummary = document.querySelector('#ratingFilterSummary');
let ratings = [], editingId = null, shareUrl = '';
const isWatchlist = document.body.dataset.page === 'watchlist';
const ratingApi = isWatchlist ? '/api/watchlist' : '/api/anime-ratings';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));
const columnLabels = {
    rank: 'Место',
    title: 'Аниме',
    poster: 'Постер',
    genre: 'Жанр',
    score: 'Оценка',
    year: 'Год',
    imdb: 'IMDb',
    views: 'Просмотры',
    comment: 'Комментарий',
    actions: 'Действия'
}, columnDefaults = Object.fromEntries(Object.keys(columnLabels).map(key => [
    key,
    true
]));
if (isWatchlist) {
    columnLabels.score = 'Приоритет';
    columnLabels.comment = 'Заметка';
    columnDefaults.views = false;
}
let accountId = 'guest';
try {
    accountId = JSON.parse(localStorage.getItem('kitsune-user-cache') || 'null')?.id || 'guest';
}
catch { }
const columnStorageKey = `kitsune-${isWatchlist ? 'watchlist' : 'rating'}-columns-${accountId}`;
let visibleColumns = {
    ...columnDefaults
};
try {
    visibleColumns = {
        ...columnDefaults,
        ...JSON.parse(localStorage.getItem(columnStorageKey) || '{}')
    };
}
catch { }
const columnMenu = document.querySelector('#ratingColumnMenu'), columnToggle = document.querySelector('#ratingColumnsToggle');
const filterBar = document.querySelector('#ratingFilterBar'), filtersToggle = document.querySelector('#ratingFiltersToggle');
filtersToggle.addEventListener('click', () => {
    filterBar.hidden = !filterBar.hidden;
    filtersToggle.setAttribute('aria-expanded', String(!filterBar.hidden));
});
const viewWrap = document.querySelector('#ratingTableWrap'), viewToggle = document.querySelector('#ratingViewToggle'), viewMenu = document.querySelector('#ratingViewMenu'), viewStorageKey = `kitsune-${isWatchlist ? 'watchlist' : 'rating'}-view-${accountId}`, viewNames = {
    detailed: 'Подробный',
    grid: 'Сетка',
    compact: 'Компактный'
};
let ratingView = localStorage.getItem(viewStorageKey) || 'detailed';
if (!viewNames[ratingView])
    ratingView = 'detailed';
function setRatingView(view) {
    if (!viewNames[view])
        return;
    ratingView = view;
    viewWrap.dataset.view = view;
    viewToggle.textContent = `Вид: ${viewNames[view].toLocaleLowerCase('ru')}`;
    viewMenu.hidden = true;
    viewToggle.setAttribute('aria-expanded', 'false');
    localStorage.setItem(viewStorageKey, view);
}
viewToggle.addEventListener('click', () => {
    viewMenu.hidden = !viewMenu.hidden;
    viewToggle.setAttribute('aria-expanded', String(!viewMenu.hidden));
});
viewMenu.querySelectorAll('[data-rating-view]').forEach(button => button.addEventListener('click', () => {
    setRatingView(button.dataset.ratingView);
    updateFloatingRatingHead();
}));
setRatingView(ratingView);
const sharedToken = new URLSearchParams(location.search).get('share');
let sharedView = Boolean(sharedToken);
const sourceRatingTable = viewWrap.querySelector('.rating-table'), sourceRatingHead = sourceRatingTable.querySelector('thead'), floatingRatingHead = document.createElement('div'), floatingRatingTable = document.createElement('table');
floatingRatingHead.className = 'rating-floating-header';
floatingRatingTable.className = 'rating-table';
floatingRatingHead.append(floatingRatingTable);
document.body.append(floatingRatingHead);
function syncFloatingRatingHead() {
    const clone = sourceRatingHead.cloneNode(true), sourceCells = sourceRatingHead.querySelectorAll('th'), cloneCells = clone.querySelectorAll('th');
    cloneCells.forEach((cell, index) => {
        const width = sourceCells[index].getBoundingClientRect().width;
        cell.style.width = `${width}px`;
        cell.style.minWidth = `${width}px`;
    });
    floatingRatingTable.replaceChildren(clone);
    floatingRatingTable.style.width = `${sourceRatingTable.getBoundingClientRect().width}px`;
    floatingRatingTable.style.minWidth = '0';
    floatingRatingTable.style.tableLayout = 'fixed';
    floatingRatingTable.style.transform = `translateX(${-viewWrap.scrollLeft}px)`;
}
function updateFloatingRatingHead() {
    const wrapRect = viewWrap.getBoundingClientRect(), tableRect = sourceRatingTable.getBoundingClientRect(), headRect = sourceRatingHead.getBoundingClientRect(), topbar = document.querySelector('.topbar'), stickyTop = topbar?.getBoundingClientRect().bottom || 0, shouldShow = ratingView !== 'grid' && headRect.height > 0 && headRect.top < stickyTop && tableRect.bottom > stickyTop + headRect.height;
    if (!shouldShow) {
        floatingRatingHead.classList.remove('is-visible');
        return;
    }
    floatingRatingHead.style.top = `${stickyTop}px`;
    floatingRatingHead.style.left = `${wrapRect.left}px`;
    floatingRatingHead.style.width = `${wrapRect.width}px`;
    floatingRatingHead.style.height = `${headRect.height}px`;
    syncFloatingRatingHead();
    floatingRatingHead.classList.add('is-visible');
}
window.addEventListener('scroll', updateFloatingRatingHead, {
    passive: true
});
window.addEventListener('resize', updateFloatingRatingHead);
viewWrap.addEventListener('scroll', updateFloatingRatingHead, {
    passive: true
});
if (window.ResizeObserver)
    new ResizeObserver(updateFloatingRatingHead).observe(viewWrap);
columnMenu.innerHTML = Object.entries(columnLabels).map(([key, label]) => `<label><input type="checkbox" data-column-choice="${key}" ${visibleColumns[key] ? 'checked' : ''}><span>${label}</span></label>`).join('');
function applyColumnVisibility() {
    document.querySelectorAll('[data-column]').forEach(cell => {
        cell.hidden = !visibleColumns[cell.dataset.column];
    });
    syncFloatingRatingHead();
}
columnMenu.querySelectorAll('[data-column-choice]').forEach(input => input.addEventListener('change', () => {
    visibleColumns[input.dataset.columnChoice] = input.checked;
    localStorage.setItem(columnStorageKey, JSON.stringify(visibleColumns));
    applyColumnVisibility();
}));
columnToggle.addEventListener('click', () => {
    const open = columnMenu.hidden;
    columnMenu.hidden = !open;
    columnToggle.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', event => {
    if (!columnMenu.hidden && !event.target.closest('.rating-column-picker')) {
        columnMenu.hidden = true;
        columnToggle.setAttribute('aria-expanded', 'false');
    }
    if (!viewMenu.hidden && !event.target.closest('.rating-view-picker')) {
        viewMenu.hidden = true;
        viewToggle.setAttribute('aria-expanded', 'false');
    }
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !columnMenu.hidden) {
        columnMenu.hidden = true;
        columnToggle.setAttribute('aria-expanded', 'false');
        columnToggle.focus();
    }
    if (event.key === 'Escape' && !viewMenu.hidden) {
        viewMenu.hidden = true;
        viewToggle.setAttribute('aria-expanded', 'false');
        viewToggle.focus();
    }
});
function visibleRatings() {
    const query = searchInput.value.trim().toLocaleLowerCase('ru'), genre = genreFilter.value, minScore = Number(scoreFilter.value) || 0, visible = ratings.filter(item => (!query || `${item.name} ${item.genre}`.toLocaleLowerCase('ru').includes(query)) && (!genre || item.genre === genre) && item.score >= minScore);
    switch (sortSelect.value) {
        case 'my-order':
            visible.sort((a, b) => a.position - b.position);
            break;
        case 'score-asc':
            visible.sort((a, b) => a.score - b.score || a.position - b.position);
            break;
        case 'name-asc':
            visible.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
            break;
        case 'name-desc':
            visible.sort((a, b) => b.name.localeCompare(a.name, 'ru'));
            break;
        case 'year-desc':
            visible.sort((a, b) => (Number(String(b.year).match(/\d{4}/)?.[0]) || 0) - (Number(String(a.year).match(/\d{4}/)?.[0]) || 0));
            break;
        case 'views-desc':
            visible.sort((a, b) => b.views - a.views);
            break;
        default: visible.sort((a, b) => b.score - a.score || a.position - b.position);
    }
    return visible;
}
const posterObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        posterObserver.unobserve(target);
        const row = target.closest('[data-rating-row]');
        const item = ratings.find(entry => entry.id === row?.dataset.ratingRow);
        if (!item) continue;
        posterCatalog.resolve({ ...item, posterUrl: '' }).then(url => {
            if (!target.isConnected) return;
            if (!url || url === target.querySelector('img')?.src) {
                target.textContent = '—';
                return;
            }
            if (!item.posterUrl) item.posterUrl = url;
            const image = new Image();
            image.referrerPolicy = 'no-referrer';
            image.className = 'rating-poster-thumb';
            image.alt = `Постер ${item.name}`;
            image.loading = 'lazy';
            image.src = url;
            target.replaceChildren(image);
            updateFloatingRatingHead();
        });
    }
}, { rootMargin: '350px 0px' });

function render() {
    posterObserver.disconnect();
    document.querySelector('#ratingCount').textContent = ratings.length;
    document.querySelector('#ratingAverage').textContent = ratings.length ? (ratings.reduce((sum, item) => sum + item.score, 0) / ratings.length).toFixed(1) : '—';
    const genres = [
        ...new Set(ratings.map(item => item.genre).filter(Boolean))
    ].sort((a, b) => a.localeCompare(b, 'ru')), selectedGenre = genreFilter.value;
    genreFilter.innerHTML = '<option value="">Все жанры</option>' + genres.map(genre => `<option value="${escapeHtml(genre)}">${escapeHtml(genre)}</option>`).join('');
    genreFilter.value = genres.includes(selectedGenre) ? selectedGenre : '';
    const visible = visibleRatings(), canDrag = sortSelect.value === 'my-order' && !searchInput.value.trim() && !genreFilter.value && !scoreFilter.value;
    filterSummary.textContent = ratings.length ? `Показано ${visible.length} из ${ratings.length}` : '';
    rows.innerHTML = visible.length ? visible.map((item, index) => {
        const comment = String(item.comment || '');
        const posterUrl = item.posterUrl;
        return `<tr class="rating-draggable-row" draggable="${canDrag && !sharedView}" data-rating-row="${escapeHtml(item.id)}"><td data-column="rank" class="rating-rank"><span class="rating-drag-handle" aria-label="Перетащить">⠿</span>${index + 1}</td><td data-column="poster">${posterUrl ? `<img class="rating-poster-thumb" src="${escapeHtml(posterUrl)}" alt="Постер ${escapeHtml(item.name)}" loading="lazy">` : '—'}</td><td data-column="title" class="rating-title-cell"><b><a class="rating-title-link" href="anime-card.html?id=${encodeURIComponent(item.id)}${isWatchlist ? '&watchlist=1' : sharedView ? `&share=${encodeURIComponent(sharedToken)}` : ''}">${escapeHtml(item.name)}</a></b><small class="rating-title-meta"><span data-column="genre">${escapeHtml(item.genre || '—')}</span><span data-column="year">${escapeHtml(item.year || '—')}</span></small></td><td data-column="score"><span class="rating-score">${item.score}</span></td><td data-column="views">${item.views}</td><td data-column="comment" class="rating-comment-cell">${comment.length > 140 ? `<details class="rating-comment"><summary>Показать комментарий</summary><div>${escapeHtml(comment)}</div></details>` : escapeHtml(comment || '—')}</td><td data-column="actions" class="rating-row-actions">${item.imdbUrl ? `<a class="rating-imdb-button" data-column="imdb" href="${escapeHtml(item.imdbUrl)}" target="_blank" rel="noopener noreferrer">IMDb ↗</a>` : ''}<button type="button" data-edit-rating="${escapeHtml(item.id)}">Изменить</button><button type="button" data-delete-rating="${escapeHtml(item.id)}">Удалить</button></td></tr>`;
    }).join('') : `<tr><td colspan="7" class="rating-empty">${ratings.length ? 'Ничего не найдено. Измени фильтры или поиск.' : isWatchlist ? 'Список пока пуст. Добавь аниме, которое хочешь посмотреть позже.' : 'Здесь пока пусто. Добавь первое аниме или загрузи таблицу XLSX.'}</td></tr>`;
    applyColumnVisibility();
    if (!sharedView) {
        rows.querySelectorAll('td[data-column="poster"]').forEach(cell => {
            const image = cell.querySelector('img');
            if (!image) posterObserver.observe(cell);
            else {
                image.addEventListener('error', () => posterObserver.observe(cell), { once: true });
                if (image.complete && !image.naturalWidth) posterObserver.observe(cell);
            }
        });
    }
    rows.querySelectorAll('[data-edit-rating]').forEach(button => {
        const id = button.dataset.editRating;
        button.addEventListener('click', () => openForm(ratings.find(item => item.id === id)));
        if (sharedView) return;
        const move = document.createElement('button');
        move.type = 'button';
        move.dataset.moveRating = id;
        move.textContent = 'В рейтинг';
        move.addEventListener('click', () => openMoveDialog(ratings.find(item => item.id === id)));
        button.before(move);
    });
    rows.querySelectorAll('[data-delete-rating]').forEach(button => button.addEventListener('click', () => removeRating(button.dataset.deleteRating)));
    updateFloatingRatingHead();
}
const moveDialog = document.querySelector('#moveDialog');
const moveForm = document.querySelector('#moveForm');
const moveError = document.querySelector('#moveError');
const moveSubmit = moveForm.querySelector('[type=submit]');
const moveCancel = document.querySelector('#moveCancel');
let transferUrl;
let transferId;
let transferring = false;

moveCancel.addEventListener('click', () => moveDialog.close());
moveDialog.addEventListener('cancel', event => {
    if (transferring) event.preventDefault();
});

async function openMoveDialog(item) {
    if (!item || sharedView || transferring) return;
    document.querySelector('#moveSuccess').hidden = true;
    transferId = item.id;
    const url = new URL(`/api/watchlist/${encodeURIComponent(item.id)}/move-to-rating`, location.href);
    transferUrl = url;
    moveForm.reset();
    moveError.textContent = '';
    document.querySelector('#moveTitle').textContent = item.name;
    moveSubmit.disabled = moveForm.elements.position.disabled = true;
    moveDialog.showModal();
    try {
        const response = await fetch(url);
        if (transferUrl !== url || !moveDialog.open) return;
        if (response.status === 401) return location.replace('auth.html');
        const { next } = await response.json();
        if (transferUrl !== url || !moveDialog.open) return;
        if (!response.ok || !Number.isInteger(next)) throw new Error();
        const field = moveForm.elements.position;
        field.max = field.value = String(next);
        field.disabled = moveSubmit.disabled = false;
    } catch {
        if (transferUrl === url) moveError.textContent = 'Не удалось загрузить количество записей.';
    }
}

moveForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (transferring || moveSubmit.disabled) return;
    transferring = moveSubmit.disabled = moveCancel.disabled = true;
    moveError.textContent = '';
    try {
        const source = ratings.find(item => item.id === transferId);
        const response = await fetch(transferUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                score: Number(moveForm.elements.score.value),
                position: moveForm.elements.position.valueAsNumber,
                posterUrl: source?.posterUrl || ''
            })
        });
        if (response.status === 401) return location.replace('auth.html');
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.id) {
            moveError.textContent = result?.error || 'Не удалось перенести аниме.';
            return;
        }
        moveDialog.close();
        if (editingId === transferId) closeForm();
        document.querySelector('#moveSuccess').hidden = false;
        ratings = ratings.filter(item => item.id !== transferId);
        render();
        await load();
    } catch {
        moveError.textContent = 'Не удалось перенести аниме.';
    } finally {
        transferring = moveSubmit.disabled = moveCancel.disabled = false;
    }
});

function refreshFilteredView() {
    render();
}
let draggedRatingId = '';
let dragScrollFrame = 0, dragPointerY = 0;
function autoScrollWhileDragging() {
    if (!draggedRatingId)
        return;
    const edge = 90, topSpeed = dragPointerY < edge ? -Math.ceil((edge - dragPointerY) / 5) : 0, bottomSpeed = innerHeight - dragPointerY < edge ? Math.ceil((edge - (innerHeight - dragPointerY)) / 5) : 0;
    if (topSpeed || bottomSpeed)
        window.scrollBy(0, topSpeed || bottomSpeed);
    dragScrollFrame = requestAnimationFrame(autoScrollWhileDragging);
}
document.addEventListener('dragover', event => {
    if (draggedRatingId)
        dragPointerY = event.clientY;
});
rows.addEventListener('dragstart', event => {
    const row = event.target.closest('[data-rating-row]');
    if (!row || !row.draggable || event.target.closest('button,a,summary')) {
        event.preventDefault();
        return;
    }
    draggedRatingId = row.dataset.ratingRow;
    dragPointerY = event.clientY;
    row.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', draggedRatingId);
    cancelAnimationFrame(dragScrollFrame);
    dragScrollFrame = requestAnimationFrame(autoScrollWhileDragging);
});
rows.addEventListener('dragover', event => {
    if (!draggedRatingId)
        return;
    dragPointerY = event.clientY;
    const row = event.target.closest('[data-rating-row]');
    if (!row)
        return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    rows.querySelectorAll('.is-drop-target').forEach(item => item.classList.remove('is-drop-target'));
    if (row.dataset.ratingRow !== draggedRatingId)
        row.classList.add('is-drop-target');
});
rows.addEventListener('drop', async (event) => {
    if (!draggedRatingId)
        return;
    const target = event.target.closest('[data-rating-row]');
    if (!target || target.dataset.ratingRow === draggedRatingId)
        return;
    event.preventDefault();
    const ordered = [
        ...ratings
    ].sort((a, b) => a.position - b.position), from = ordered.findIndex(item => item.id === draggedRatingId), to = ordered.findIndex(item => item.id === target.dataset.ratingRow), after = event.clientY > target.getBoundingClientRect().top + target.offsetHeight / 2;
    const [moved] = ordered.splice(from, 1);
    ordered.splice(to + (after ? 1 : 0) - (from < to + (after ? 1 : 0) ? 1 : 0), 0, moved);
    ratings = ordered.map((item, index) => ({
        ...item,
        position: index + 1
    }));
    render();
    try {
        const response = await fetch(`${ratingApi}/order`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                ids: ratings.map(item => item.id)
            })
        }), data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось сохранить порядок.');
        filterSummary.textContent = `Порядок сохранён · ${ratings.length} записей`;
    }
    catch (exception) {
        pageError.textContent = exception.message || 'Не удалось сохранить порядок.';
        await load();
    }
});
rows.addEventListener('dragend', () => {
    draggedRatingId = '';
    cancelAnimationFrame(dragScrollFrame);
    rows.querySelectorAll('.is-dragging,.is-drop-target').forEach(item => item.classList.remove('is-dragging', 'is-drop-target'));
});
async function load() {
    try {
        const response = await fetch(sharedView ? `/api/shared-ratings/${encodeURIComponent(sharedToken)}` : ratingApi);
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        const data = await response.json();
        if (!response.ok)
            throw new Error(data.error || (isWatchlist ? 'Не удалось загрузить список.' : 'Не удалось загрузить рейтинг.'));
        ratings = data.ratings;
        if (sharedView) {
            document.body.classList.add('rating-readonly');
            document.querySelector('.rating-actions').hidden = true;
            document.querySelector('.rating-page .section-heading h1').textContent = `Рейтинг: ${data.name}`;
        }
        render();
    }
    catch (exception) {
        pageError.textContent = exception.message || 'Сервер недоступен.';
        rows.innerHTML = '<tr><td colspan="7" class="rating-empty">Не удалось загрузить список.</td></tr>';
    }
}
function showShareToken(token) {
    shareUrl = token ? new URL(`rating.html?share=${encodeURIComponent(token)}`, location.href).href : '';
    document.querySelector('#ratingShareCopy').hidden = !shareUrl;
    document.querySelector('#ratingShareRevoke').hidden = !shareUrl;
}
async function loadShareState() {
    try {
        const response = await fetch('/api/anime-ratings/share');
        if (!response.ok)
            return;
        const data = await response.json();
        if (data.token)
            showShareToken(data.token);
    }
    catch { }
}
document.querySelector('#ratingShareCopy')?.addEventListener('click', async () => {
    if (!shareUrl)
        return;
    try {
        await navigator.clipboard.writeText(shareUrl);
    }
    catch {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.select();
        document.execCommand('copy');
        input.remove();
    }
    const button = document.querySelector('#ratingShareCopy');
    button.textContent = 'Скопировано ✓';
    setTimeout(() => button.textContent = 'Копировать ссылку', 1600);
});
document.querySelector('#ratingShareRevoke')?.addEventListener('click', async () => {
    if (!confirm('Отозвать ссылку? Все старые копии перестанут открываться.'))
        return;
    try {
        const response = await fetch('/api/anime-ratings/share', {
            method: 'DELETE'
        }), data = await response.json();
        if (!response.ok)
            throw new Error(data.error || 'Не удалось отозвать ссылку.');
        showShareToken(null);
    }
    catch (exception) {
        pageError.textContent = exception.message || 'Не удалось отозвать ссылку.';
    }
});
function openForm(item) {
    editingId = item?.id || null;
    form.reset();
    form.elements.score.value = '10';
    form.elements.views.value = '1';
    formError.textContent = '';
    document.querySelector('#ratingFormTitle').textContent = editingId ? (isWatchlist ? 'Изменить запись' : 'Изменить оценку') : (isWatchlist ? 'Добавить в список' : 'Новое аниме');
    const lastPosition = ratings.length + (item ? 0 : 1);
    form.elements.position.max = String(lastPosition);
    form.elements.position.value = String(item ? ratings.indexOf(item) + 1 : lastPosition);
    if (item)
        for (const key of [
            'name',
            'genre',
            'score',
            'year',
            'views',
            'comment',
            'posterUrl'
        ])
            form.elements[key].value = item[key] ?? '';
    if (item)
        form.elements.imdbUrl.value = item.imdbUrl || '';
    form.hidden = false;
    form.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
}
function closeForm() {
    form.hidden = true;
    form.reset();
    editingId = null;
    formError.textContent = '';
}
function formData() {
    return {
        position: Number(form.elements.position.value),
        name: form.elements.name.value.trim(),
        genre: form.elements.genre.value.trim(),
        score: Number(form.elements.score.value),
        year: form.elements.year.value.trim(),
        imdbUrl: form.elements.imdbUrl.value.trim(),
        posterUrl: form.elements.posterUrl.value.trim(),
        views: Number(form.elements.views.value),
        comment: form.elements.comment.value.trim()
    };
}
function validateForm() {
    const invalidField = [...form.elements].find(field =>
        field.willValidate && !field.closest('[hidden]') && !field.checkValidity()
    );
    if (!invalidField) return true;

    const label = invalidField.closest('label')?.firstChild?.textContent?.trim() || 'поле';
    formError.textContent = invalidField.validity.valueMissing
        ? `Заполни обязательное поле «${label}».`
        : `Проверь значение поля «${label}».`;
    invalidField.focus();
    invalidField.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
}
document.querySelector('#ratingAdd').addEventListener('click', () => openForm());
document.querySelector('#ratingClose').addEventListener('click', closeForm);
document.querySelector('#ratingCancel').addEventListener('click', closeForm);
searchInput.addEventListener('input', refreshFilteredView);
genreFilter.addEventListener('change', refreshFilteredView);
scoreFilter.addEventListener('change', refreshFilteredView);
sortSelect.addEventListener('change', refreshFilteredView);
form.noValidate = true;
form.addEventListener('input', () => {
    formError.textContent = '';
});
form.addEventListener('submit', async (event) => {
    event.preventDefault();
    formError.textContent = '';
    if (!validateForm()) return;
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
        if (typeof waitForPoster === 'function' && !await waitForPoster()) return;
        const requestedPosition = Number(form.elements.position.value), response = await fetch(editingId ? `${ratingApi}/${encodeURIComponent(editingId)}` : ratingApi, {
            method: editingId ? 'PUT' : 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData())
        }), data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось сохранить запись.');
        if (editingId && requestedPosition !== ratings.findIndex(item => item.id === editingId) + 1) {
            const ordered = [
                ...ratings
            ].sort((a, b) => a.position - b.position), from = ordered.findIndex(item => item.id === editingId), [moved] = ordered.splice(from, 1);
            ordered.splice(Math.max(0, Math.min(ordered.length, requestedPosition - 1)), 0, moved);
            const orderResponse = await fetch(`${ratingApi}/order`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    ids: ordered.map(item => item.id)
                })
            }), orderData = await orderResponse.json();
            if (orderResponse.status === 401) {
                location.replace('auth.html');
                return;
            }
            if (!orderResponse.ok)
                throw new Error(orderData.error || 'Данные сохранены, но позицию изменить не удалось.');
        }
        closeForm();
        await load();
    }
    catch (exception) {
        formError.textContent = exception.message || 'Не удалось сохранить запись.';
    }
    finally {
        submit.disabled = false;
    }
});
async function removeRating(id) {
    if (!window.confirm('Удалить эту запись из рейтинга?'))
        return;
    try {
        const response = await fetch(`${ratingApi}/${encodeURIComponent(id)}`, {
            method: 'DELETE'
        });
        const data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось удалить запись.');
        ratings = ratings.filter(item => item.id !== id);
        render();
    }
    catch (exception) {
        pageError.textContent = exception.message || 'Не удалось удалить запись.';
    }
}
async function exportXlsx() {
    if (!window.XLSX) {
        pageError.textContent = 'Не загрузилась библиотека XLSX. Проверь подключение к интернету и попробуй снова.';
        return;
    }
    const records = ratings.map((item, index) => [
        index + 1,
        item.posterUrl,
        item.name,
        item.genre,
        item.score,
        item.year,
        item.imdbUrl,
        item.views,
        item.comment
    ]);
    const sheet = XLSX.utils.aoa_to_sheet([
        [
            '№',
            'Poster',
            'Anime',
            'Genre',
            'Score',
            'Year',
            'IMDB',
            'Views',
            'Comment'
        ],
        ...records
    ]);
    sheet['!cols'] = [
        {
            wch: 6
        },
        {
            wch: 36
        },
        {
            wch: 42
        },
        {
            wch: 24
        },
        {
            wch: 10
        },
        {
            wch: 18
        },
        {
            wch: 34
        },
        {
            wch: 12
        },
        {
            wch: 70
        }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, isWatchlist ? 'Watch later' : 'Anime');
    XLSX.writeFile(workbook, isWatchlist ? 'watchlist.xlsx' : 'my-anime-rating.xlsx');
}
document.querySelector('#ratingExport').addEventListener('click', exportXlsx);
function cellValue(sheet, row, col) {
    const cell = sheet[XLSX.utils.encode_cell({
        r: row,
        c: col
    })];
    return cell?.l?.Target || cell?.v || '';
}
async function importXlsx(file) {
    if (!window.XLSX)
        throw new Error('Не загрузилась библиотека XLSX. Проверь подключение к интернету.');
    const workbook = XLSX.read(await file.arrayBuffer());
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet)
        throw new Error('В файле нет листа с рейтингом.');
    const grid = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: false
    });
    if (grid.length < 2)
        throw new Error('В таблице нет строк с аниме.');
    const header = grid[0].map(value => String(value).trim().toLocaleLowerCase('ru')), column = names => header.findIndex(value => names.includes(value));
    const columns = {
        name: column([
            'anime',
            'аниме',
            'название'
        ]),
        poster: column([
            'poster',
            'poster url',
            'постер',
            'ссылка на постер'
        ]),
        genre: column([
            'genre',
            'жанр'
        ]),
        score: column([
            'score',
            'оценка'
        ]),
        year: column([
            'year',
            'год'
        ]),
        imdb: column([
            'imdb',
            'imdb ссылка'
        ]),
        views: column([
            'views',
            'просмотры'
        ]),
        comment: column([
            'comment',
            'комментарий'
        ])
    };
    if (columns.name < 0 || columns.score < 0)
        throw new Error('Не нашёл обязательные колонки Anime и Score.');
    const imported = [];
    for (let row = 1; row < grid.length; row++) {
        const get = key => columns[key] < 0 ? '' : cellValue(sheet, row, columns[key]), name = String(get('name')).trim(), score = Number(String(get('score')).replace(',', '.'));
        if (!name || !Number.isInteger(score) || score < 1 || score > 10)
            continue;
        const viewsRaw = Number(String(get('views') || 1).replace(',', '.')), rawImdb = String(get('imdb') || '').trim(), rawPoster = String(get('poster') || '').trim();
        imported.push({
            name,
            genre: String(get('genre')).trim(),
            score,
            year: String(get('year')).trim(),
            imdbUrl: /^https:\/\/(?:www\.)?imdb\.com\/title\/tt\d+\/?(?:\?.*)?$/.test(rawImdb) ? rawImdb : '',
            posterUrl: /^https:\/\//i.test(rawPoster) ? rawPoster : '',
            views: Number.isInteger(viewsRaw) && viewsRaw > 0 ? viewsRaw : 1,
            comment: String(get('comment')).trim()
        });
    }
    if (!imported.length)
        throw new Error('Не нашлось строк с названием и оценкой от 1 до 10.');
    if (imported.length > 2000)
        throw new Error('За один раз можно загрузить не больше 2000 строк.');
    const button = document.querySelector('.rating-upload-button');
    button.textContent = `Загружаем ${imported.length}…`;
    button.classList.add('is-loading');
    try {
        const response = await fetch(`${ratingApi}/import`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                ratings: imported
            })
        });
        const data = await response.json();
        if (response.status === 401) {
            location.replace('auth.html');
            return;
        }
        if (!response.ok)
            throw new Error(data.error || 'Не удалось загрузить таблицу.');
        await load();
        pageError.textContent = `Загружено строк: ${data.imported}. Совпадающие названия обновлены.`;
    }
    finally {
        button.textContent = 'Загрузить XLSX';
        button.classList.remove('is-loading');
    }
}
fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file)
        return;
    pageError.textContent = '';
    try {
        await importXlsx(file);
    }
    catch (exception) {
        pageError.textContent = exception.message || 'Не удалось прочитать XLSX.';
    }
});
load();
if (!sharedView && !isWatchlist)
    loadShareState();
