const activeUser = JSON.parse(localStorage.getItem('kitsune-user-cache') || 'null');
const favoriteKey = `kitsune-favorites-${activeUser?.id || 'guest'}`;
const getFavorites = () => JSON.parse(localStorage.getItem(favoriteKey) || '[]');
const switcher = document.querySelector('.kitchen-switch');
const animeButton = document.createElement('button');
animeButton.className = 'switch-button';
animeButton.dataset.panel = 'anime-dishes-panel';
animeButton.textContent = 'Блюда из аниме';
switcher.append(animeButton);
const animePanel = document.createElement('div');
animePanel.className = 'kitchen-panel';
animePanel.id = 'anime-dishes-panel';
animePanel.innerHTML = `<div class="recipe-grid"><a href="recipe.html?anime=kiki" class="recipe recipe-one"><div class="recipe-picture"><span>🥧</span><b>キキ</b><button class="favorite">♡</button></div><div class="recipe-text"><p>ВЕДЬМИНА СЛУЖБА ДОСТАВКИ</p><h3>Пирог Кики</h3><div><span>⏱ 1 ч 20 мин</span><span>рыба · картофель · тесто</span></div></div></a><a href="recipe.html?anime=howl" class="recipe recipe-two"><div class="recipe-picture"><span>🍳</span><b>ハウル</b><button class="favorite">♡</button></div><div class="recipe-text"><p>ХОДЯЧИЙ ЗАМОК</p><h3>Завтрак Хаула</h3><div><span>⏱ 15 мин</span><span>бекон · яйца · хлеб</span></div></div></a><a href="recipe.html?anime=ghibli" class="recipe recipe-three"><div class="recipe-picture"><span>🍜</span><b>ジブリ</b><button class="favorite">♡</button></div><div class="recipe-text"><p>РЫБКА ПОНЬО</p><h3>Рамен Соскэ</h3><div><span>⏱ 25 мин</span><span>рамен · яйцо · ветчина</span></div></div></a></div>`;
document.querySelector('.kitchen-page').append(animePanel);
const sortControl = document.createElement('label');
sortControl.className = 'recipe-sort';
sortControl.innerHTML = '<span>Сортировать:</span><select aria-label="Сортировать рецепты"><option value="likes">По количеству лайков</option><option value="name">По названию</option><option value="time">По времени</option></select>';
switcher.after(sortControl);
const sortSelect = sortControl.querySelector('select');
function recipeMinutes(card) {
    const text = card.querySelector('.recipe-text div span')?.textContent || '';
    const hours = Number(text.match(/(\d+)\s*ч/i)?.[1] || 0);
    const minutes = Number(text.match(/(\d+)\s*мин/i)?.[1] || 0);
    return hours * 60 + minutes;
}
function sortRecipes() {
    const panel = document.querySelector('.kitchen-panel.active');
    const grid = panel?.querySelector('.recipe-grid');
    if (!grid)
        return;
    const cards = [
        ...grid.querySelectorAll('.recipe')
    ];
    cards.sort((a, b) => {
        if (sortSelect.value === 'name')
            return a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent, 'ru');
        if (sortSelect.value === 'time')
            return recipeMinutes(a) - recipeMinutes(b);
        return Number(b.dataset.likes || 0) - Number(a.dataset.likes || 0) || a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent, 'ru');
    });
    cards.forEach(card => grid.append(card));
}
sortSelect.addEventListener('change', sortRecipes);
document.querySelectorAll('.switch-button').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.switch-button,.kitchen-panel').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector(`#${button.dataset.panel}`).classList.add('active');
    sortControl.hidden = button.dataset.panel === 'bento-panel';
    sortRecipes();
}));
sortControl.hidden = true;
function syncFavorites() {
    document.querySelectorAll('.favorite').forEach(button => {
        const title = button.closest('.recipe').querySelector('h3').textContent;
        const saved = getFavorites().includes(title);
        button.classList.toggle('saved', saved);
        button.textContent = saved ? '♥' : '♡';
    });
}
document.querySelectorAll('.favorite').forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const title = button.closest('.recipe').querySelector('h3').textContent;
    const current = getFavorites();
    const saved = current.includes(title);
    localStorage.setItem(favoriteKey, JSON.stringify(saved ? current.filter(item => item !== title) : [
        ...current,
        title
    ]));
    syncFavorites();
}));
syncFavorites();
const likesApi = '/api/likes';
document.querySelectorAll('.recipe').forEach(card => {
    const recipe = card.querySelector('h3').textContent;
    const button = document.createElement('button');
    button.className = 'like-button';
    button.type = 'button';
    button.innerHTML = '♡ <span>0</span>';
    card.querySelector('.recipe-text').append(button);
    const showLikes = (data) => {
        card.dataset.likes = data.count;
        button.classList.toggle('liked', data.liked);
        button.innerHTML = `${data.liked ? '♥' : '♡'} <span>${data.count}</span>`;
        sortRecipes();
    };
    const load = async () => {
        try {
            const data = await fetch(`${likesApi}?recipe=${encodeURIComponent(recipe)}`).then(r => r.json());
            showLikes(data);
        }
        catch {
            button.title = 'Запусти приложение через npm start, чтобы увидеть общие лайки.';
        }
    };
    button.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!activeUser) {
            location.href = 'auth.html';
            return;
        }
        try {
            const data = await fetch(likesApi, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    recipe
                })
            }).then(r => r.json());
            if (data.error) {
                location.href = 'auth.html';
                return;
            }
            showLikes(data);
        }
        catch {
            button.title = 'Не удалось связаться с сервером';
        }
    });
    load();
});
const headerNote = document.querySelector('.header-note');
if (headerNote) {
    headerNote.outerHTML = `<a class="header-note auth-link" href="${activeUser ? 'profile.html' : 'auth.html'}">${activeUser?.name || 'Войти'}</a>`;
}
