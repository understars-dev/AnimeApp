const fromPlans = document.body.dataset.page === 'watchlist';

function addViewingStatuses() {
    const items = new Map(ratings.map(item => [item.id, item]));
    for (const row of rows.querySelectorAll('[data-rating-row]')) {
        const status = document.createElement('select');
        status.className = 'viewing-status';
        status.dataset.column = 'status';
        status.hidden = !visibleColumns.status;
        status.setAttribute('aria-label', 'Статус просмотра');
        status.add(new Option('Посмотреть позже', 'planned'));
        status.add(new Option('Просмотрено', 'watched'));
        const current = fromPlans ? 'planned' : 'watched';
        status.value = current;
        status.disabled = sharedView;
        status.addEventListener('change', () => {
            status.value = current;
            openMoveDialog(items.get(row.dataset.ratingRow));
        });
        row.querySelector('.rating-title-cell').append(status);
    }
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
    const path = fromPlans ? 'watchlist' : 'anime-ratings';
    const action = fromPlans ? 'move-to-rating' : 'move-to-watchlist';
    const url = new URL(`/api/${path}/${encodeURIComponent(item.id)}/${action}`, location.href);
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

