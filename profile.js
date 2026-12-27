const activeUser = JSON.parse(localStorage.getItem('kitsune-user-cache') || 'null');
if (!activeUser)
    location.replace('auth.html');
fetch('/api/auth/session').then(response => response.json()).then(({ user }) => {
    if (!user) {
        localStorage.removeItem('kitsune-user-cache');
        location.replace('auth.html');
        return;
    }
    localStorage.setItem('kitsune-user-cache', JSON.stringify(user));
    showProfileName(user.name);
}).catch(() => location.replace('auth.html'));
function showProfileName(name) {
    const heading = document.querySelector('.profile-page .section-heading h2');
    if (heading && name)
        heading.textContent = `${name} — профиль`;
}
showProfileName(activeUser?.name);
const scopedKey = key => `${key}-${activeUser?.id || 'guest'}`;
const recipes = {
    'Онигири с лососем': {
        emoji: '🍙',
        time: '30 мин'
    },
    'Тамагояки': {
        emoji: '🍳',
        time: '15 мин'
    },
    'Мисо-суп с тофу': {
        emoji: '🥣',
        time: '20 мин'
    }
};
const animeRecipes = {
    'Пирог Кики': {
        emoji: '🥧',
        time: '1 ч 20 мин',
        key: 'kiki'
    },
    'Завтрак Хаула': {
        emoji: '🍳',
        time: '15 мин',
        key: 'howl'
    },
    'Рамен Соскэ': {
        emoji: '🍜',
        time: '25 мин',
        key: 'ghibli'
    }
};
const getSaved = key => JSON.parse(localStorage.getItem(scopedKey(key)) || '[]');
const tests = getSaved('kitsune-test-history'), favorites = getSaved('kitsune-favorites');
let savedUserRecipes = [];
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));
document.querySelector('#testHistory').innerHTML = tests.length ? tests.map(item => `<div class="history-row"><span class="history-avatar ${item.color}">${item.portrait}</span><div><b>${item.name}</b><small>${item.date}</small></div></div>`).join('') : '<p class="empty-state">Пройди тест — и здесь появится твой персонаж.</p>';
document.querySelector('#favoriteHistory').innerHTML = favorites.length ? favorites.map(item => {
    const custom = savedUserRecipes.find(recipe => recipe.name === item), anime = animeRecipes[item], data = recipes[item] || anime || {
        emoji: '🍱',
        time: custom?.time || 'Время не указано'
    }, url = custom ? `recipe.html?user=${custom.id}` : anime ? `recipe.html?anime=${anime.key}` : `recipe.html?recipe=${item === 'Онигири с лососем' ? 'onigiri' : item === 'Тамагояки' ? 'tamagoyaki' : 'miso'}`;
    return `<a class="history-row profile-recipe-link" href="${url}"><span class="recipe-emoji">${data.emoji}</span><div><b>${item}</b><small>⏱ ${data.time}</small></div></a>`;
}).join('') : '<p class="empty-state">Нажми на сердечко у рецепта, чтобы сохранить его здесь.</p>';
const userList = document.querySelector('#userRecipeList'), form = document.querySelector('#recipeForm'), error = document.querySelector('#formError');
function renderUserRecipes() {
    userList.innerHTML = savedUserRecipes.length ? savedUserRecipes.map(item => `<a class="user-recipe-card" href="recipe.html?user=${encodeURIComponent(item.id)}">${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">` : `<span class="user-recipe-placeholder">🍱</span>`}<div><p>МОЙ РЕЦЕПТ</p><h3>${escapeHtml(item.name)}</h3><span>⏱ ${escapeHtml(item.time || 'Время не указано')}</span></div></a>`).join('') : '<p class="empty-state">Здесь появятся твои собственные рецепты.</p>';
}
async function loadUserRecipes() {
    const response = await fetch('/api/recipes');
    if (!response.ok)
        throw new Error('Не удалось загрузить рецепты.');
    const data = await response.json();
    savedUserRecipes = data.recipes;
    renderUserRecipes();
    document.querySelector('#favoriteHistory').innerHTML = favorites.length ? favorites.map(item => {
        const custom = savedUserRecipes.find(recipe => recipe.name === item), anime = animeRecipes[item], data = recipes[item] || anime || {
            emoji: '🍱',
            time: custom?.time || 'Время не указано'
        }, url = custom ? `recipe.html?user=${encodeURIComponent(custom.id)}` : anime ? `recipe.html?anime=${anime.key}` : `recipe.html?recipe=${item === 'Онигири с лососем' ? 'onigiri' : item === 'Тамагояки' ? 'tamagoyaki' : 'miso'}`;
        return `<a class="history-row profile-recipe-link" href="${url}"><span class="recipe-emoji">${data.emoji}</span><div><b>${escapeHtml(item)}</b><small>⏱ ${escapeHtml(data.time)}</small></div></a>`;
    }).join('') : '<p class="empty-state">Нажми на сердечко у рецепта, чтобы сохранить его здесь.</p>';
}
document.querySelector('#openRecipeForm').addEventListener('click', () => {
    form.hidden = false;
    form.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
});
document.querySelector('#closeRecipeForm').addEventListener('click', () => {
    form.hidden = true;
    error.textContent = '';
});
form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.textContent = '';
    const data = new FormData(form), file = document.querySelector('#recipeImage').files[0];
    if (file && file.size > 600 * 1024) {
        error.textContent = 'Фото должно быть не больше 600 КБ.';
        return;
    }
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
        const image = file ? await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Не удалось прочитать фото.'));
            reader.readAsDataURL(file);
        }) : '';
        const response = await fetch('/api/recipes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: data.get('name').trim(),
                time: data.get('time').trim(),
                description: data.get('description').trim(),
                ingredients: data.get('ingredients').split('\n').map(x => x.trim()).filter(Boolean),
                steps: data.get('steps').split('\n').map(x => x.trim()).filter(Boolean),
                image
            })
        });
        const result = await response.json();
        if (!response.ok)
            throw new Error(result.error || 'Не удалось сохранить рецепт.');
        savedUserRecipes.unshift(result.recipe);
        form.reset();
        form.hidden = true;
        renderUserRecipes();
    }
    catch (exception) {
        error.textContent = exception.message || 'Не удалось сохранить рецепт.';
    }
    finally {
        submit.disabled = false;
    }
});
loadUserRecipes().catch(exception => {
    renderUserRecipes();
    error.textContent = exception.message;
});
const headerNote = document.querySelector('.header-note');
if (headerNote) {
    headerNote.outerHTML = '<div class="profile-account"><button class="logout-button" id="logoutButton">Выйти</button></div>';
    showProfileName(activeUser?.name);
    document.querySelector('#logoutButton').addEventListener('click', async () => {
        await fetch('/api/auth/logout', {
            method: 'POST'
        });
        localStorage.removeItem('kitsune-user-cache');
        location.href = 'index.html';
    });
}
