// Only this page keeps the undo history. The server applies each deletion immediately.
const removedEntries = [];
const pendingDeletes = new Set();
let originalOrder = [];
const listEndpoint = document.body.dataset.page === 'watchlist' ? '/api/watchlist' : '/api/anime-ratings';

async function removeRating(id) {
    if (sharedView || pendingDeletes.has(id)) return;
    const item = ratings.find(entry => entry.id === id);
    if (!item) return;
    const row = rows.querySelector(`[data-rating-row="${CSS.escape(id)}"]`);
    const visualIndex = row.sectionRowIndex;
    pendingDeletes.add(id);
    row.inert = true;
    const animation = row.animate(
        [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-6px)' }],
        { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240,
          easing: 'ease-out', fill: 'forwards' }
    );
    try {
        const response = await fetch(`${listEndpoint}/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (response.status === 401) return location.replace('auth.html');
        if (!response.ok) throw new Error((await response.json()).error || 'Не удалось удалить запись.');
        await animation.finished;
        if (!removedEntries.length) originalOrder = ratings.map(entry => entry.id);
        if (!originalOrder.includes(id)) originalOrder.push(id);
        removedEntries.push({ item, visualIndex });
        ratings = ratings.filter(entry => entry.id !== id);
        if (editingId === id) closeForm();
        render();
    } catch (error) {
        animation.cancel();
        row.inert = false;
        pageError.textContent = error.message || 'Не удалось удалить запись.';
    } finally {
        pendingDeletes.delete(id);
    }
}

function showRemovedEntries() {
    if (!removedEntries.length) return;
    if (!ratings.length) rows.replaceChildren();
    const span = sourceRatingHead.querySelectorAll('th:not([hidden])').length || 1;
    for (const removed of removedEntries) {
        const row = rows.insertRow(Math.min(removed.visualIndex, rows.rows.length));
        row.className = 'removed-entry';
        const cell = row.insertCell();
        cell.colSpan = span;
        const label = document.createElement('span');
        label.textContent = 'Удалено';
        const title = document.createElement('b');
        title.textContent = removed.item.name;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'rating-secondary-button';
        button.textContent = 'Восстановить';
        button.disabled = Boolean(removed.busy);
        button.onclick = () => restoreEntry(removed, button);
        cell.append(label, ' ', title, ' ', button);
    }
}

async function restoreEntry(removed, button) {
    if (removed.busy) return;
    removed.busy = button.disabled = true;
    pageError.textContent = '';
    const slot = originalOrder.indexOf(removed.item.id);
    const missing = new Set(removedEntries.map(entry => entry.item.id));
    const position = Math.min(originalOrder.slice(0, slot).filter(id => !missing.has(id)).length + 1, ratings.length + 1);
    try {
        const response = await fetch(listEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...removed.item, position })
        });
        if (response.status === 401) return location.replace('auth.html');
        if (!response.ok) throw new Error((await response.json()).error || 'Не удалось восстановить запись.');
        const index = removedEntries.indexOf(removed);
        originalOrder[slot] = (await response.json()).rating.id;
        removedEntries.splice(index, 1);
        await load();
    } catch (error) {
        removed.busy = button.disabled = false;
        pageError.textContent = error.message || 'Не удалось восстановить запись.';
    }
}
