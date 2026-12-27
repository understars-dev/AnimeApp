const recipes = {
    onigiri: {
        name: 'Онигири с лососем',
        jp: 'おにぎり',
        emoji: '🍙',
        tone: 'recipe-one',
        time: '30 минут',
        portions: '4 штуки',
        lead: 'Тёплые рисовые треугольники с солёной лососевой начинкой — удобный перекус и основа любого бэнто.',
        ingredients: [
            '250 г круглозёрного риса для суши',
            '300 мл воды',
            '120 г слабосолёного лосося',
            '2 листа нори',
            '1 ч. л. соли'
        ],
        steps: [
            'Промой рис в холодной воде, пока вода не станет почти прозрачной. Залей водой и оставь на 20 минут.',
            'Доведи рис до кипения под крышкой, затем вари 12 минут на слабом огне. Выключи и дай постоять ещё 10 минут.',
            'Удали у лосося кожу и кости, разомни вилкой. Смочи руки водой с солью.',
            'Возьми горсть ещё тёплого риса, сделай углубление, положи начинку и аккуратно сформируй треугольник. Оберни полоской нори.'
        ]
    },
    tamagoyaki: {
        name: 'Тамагояки',
        jp: 'たまご焼き',
        emoji: '🍳',
        tone: 'recipe-two',
        time: '15 минут',
        portions: '2 порции',
        lead: 'Нежный японский омлет с чуть сладковатым вкусом. Готовится слоями, поэтому получается особенно воздушным.',
        ingredients: [
            '4 яйца',
            '1 ст. л. соевого соуса',
            '1 ч. л. сахара',
            '1 ст. л. мирина или воды',
            '1 ч. л. растительного масла'
        ],
        steps: [
            'Взбей яйца с соевым соусом, сахаром и мирином до однородности, не насыщая смесь воздухом.',
            'Смажь небольшую сковороду маслом и налей тонкий слой яичной смеси.',
            'Когда омлет схватится, сверни его рулетом к краю сковороды. Снова смажь свободное место маслом.',
            'Налей следующую порцию смеси, слегка приподняв рулет, чтобы яйцо затекло под него. Повтори ещё 2–3 раза, затем нарежь.'
        ]
    },
    miso: {
        name: 'Мисо-суп с тофу',
        jp: '味噌汁',
        emoji: '🥣',
        tone: 'recipe-three',
        time: '20 минут',
        portions: '2 порции',
        lead: 'Простой и согревающий суп на основе мисо-пасты. Важно не кипятить его после добавления мисо — так вкус останется мягким.',
        ingredients: [
            '500 мл воды или бульона даси',
            '1,5 ст. л. светлой мисо-пасты',
            '150 г мягкого тофу',
            '1 ст. л. сушёных водорослей вакаме',
            '2 пера зелёного лука'
        ],
        steps: [
            'Замочи вакаме в холодной воде на 5 минут, затем отожми. Нарежь тофу небольшими кубиками.',
            'Нагрей воду или даси почти до кипения, добавь тофу и вакаме. Прогрей 2–3 минуты.',
            'Налей немного горячего бульона в миску и размешай в нём мисо-пасту без комков.',
            'Сними кастрюлю с огня, добавь разведённую пасту и перемешай. Разлей по мискам, посыпь зелёным луком.'
        ]
    }
};
const animeRecipes = {
    kiki: {
        name: 'Пирог Кики',
        jp: 'キキ',
        emoji: '🥧',
        tone: 'recipe-one',
        time: '1 ч 20 мин',
        portions: '4 порции',
        lead: 'Уютный домашний пирог, вдохновлённый сценой из «Ведьминой службы доставки».',
        ingredients: [
            '500 г картофеля',
            '150 г белой рыбы',
            '200 г готового слоёного теста',
            '1 небольшая луковица',
            '1 яйцо для смазывания'
        ],
        steps: [
            'Отвари картофель до мягкости и нарежь рыбу небольшими кусочками.',
            'Обжарь лук до прозрачности, добавь рыбу и прогрей 3–4 минуты.',
            'Выложи картофель и начинку в небольшую форму, накрой тестом и защипни края.',
            'Смажь тесто яйцом и выпекай 25–30 минут при 190 °C до золотистой корочки.'
        ]
    },
    howl: {
        name: 'Завтрак Хаула',
        jp: 'ハウル',
        emoji: '🍳',
        tone: 'recipe-two',
        time: '15 мин',
        portions: '2 порции',
        lead: 'Яркий сытный завтрак из «Ходячего замка»: хрустящий бекон, яйца и свежий хлеб.',
        ingredients: [
            '4 ломтика бекона',
            '4 яйца',
            '2 ломтика хлеба',
            '1 ч. л. сливочного масла',
            'соль и свежемолотый перец'
        ],
        steps: [
            'Разогрей тяжёлую сковороду на среднем огне и выложи бекон.',
            'Обжарь бекон до румяных краёв, затем переложи на тарелку.',
            'В оставшемся жире аккуратно разбей яйца и готовь до желаемой плотности желтка.',
            'Подавай сразу с беконом, хлебом и щепоткой перца.'
        ]
    },
    ghibli: {
        name: 'Рамен Соскэ',
        jp: 'ポニョ',
        emoji: '🍜',
        tone: 'recipe-three',
        time: '25 мин',
        portions: '2 порции',
        lead: 'Простая и согревающая версия лапши из «Рыбки Поньо» — идеальна для дождливого вечера.',
        ingredients: [
            '2 порции лапши рамен',
            '700 мл куриного бульона',
            '2 яйца',
            '4 ломтика ветчины',
            '2 пера зелёного лука'
        ],
        steps: [
            'Отвари яйца 6–7 минут, охлади и очисти.',
            'Нагрей бульон и добавь в него ветчину на 2 минуты.',
            'Свари лапшу согласно инструкции на упаковке и разложи по глубоким мискам.',
            'Залей горячим бульоном, добавь половинки яйца, ветчину и зелёный лук.'
        ]
    }
};
const params = new URLSearchParams(location.search);
const key = params.get('recipe');
const customId = params.get('user');
const animeKey = params.get('anime');
const activeUser = JSON.parse(localStorage.getItem('kitsune-user-cache') || 'null');
const scopedKey = key => `${key}-${activeUser?.id || 'guest'}`;
const recipe = animeRecipes[animeKey] || recipes[key] || recipes.onigiri;
let customRecipe = null;
const favoritesKey = scopedKey('kitsune-favorites');
const favorites = () => JSON.parse(localStorage.getItem(favoritesKey) || '[]');
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[char]));
const isSaved = favorites().includes(recipe.name);
function renderRecipe() {
    const current = customRecipe ? {
        ...customRecipe,
        jp: 'МОЙ',
        emoji: '🍱',
        tone: 'recipe-two',
        portions: 'авторский рецепт'
    } : recipe;
    const isSaved = favorites().includes(current.name);
    document.title = `${current.name} — Kitsune`;
    const heroVisual = customRecipe?.image ? `<img src="${escapeHtml(customRecipe.image)}" alt="${escapeHtml(current.name)}">` : `<b>${current.jp}</b><span>${current.emoji}</span>`;
    document.querySelector('#recipeDetail').innerHTML = `<section class="detail-hero ${current.tone}"><div><a class="crumb" href="kitchen.html">Японская кухня</a><p class="eyebrow">ПОДРОБНЫЙ РЕЦЕПТ</p><h1>${escapeHtml(current.name)}</h1><p class="detail-lead">${escapeHtml(current.description || current.lead)}</p><div class="detail-meta"><span>⏱ ${escapeHtml(current.time || 'Время не указано')}</span><span>◉ ${escapeHtml(current.portions)}</span></div><button class="save-recipe ${isSaved ? 'saved' : ''}" id="saveRecipe">${isSaved ? '♥ В избранном' : '♡ В избранное'}</button></div><div class="detail-emoji">${heroVisual}</div></section><section class="detail-content"><aside class="ingredients"><p class="eyebrow">ЧТО ПОНАДОБИТСЯ</p><h2>Ингредиенты</h2><ul>${current.ingredients.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></aside><article class="steps"><p class="eyebrow">ГОТОВИМ ШАГ ЗА ШАГОМ</p><h2>Приготовление</h2><ol>${current.steps.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ol></article></section>`;
    document.querySelector('#saveRecipe').addEventListener('click', event => {
        const saved = favorites(), exists = saved.includes(current.name);
        localStorage.setItem(favoritesKey, JSON.stringify(exists ? saved.filter(item => item !== current.name) : [
            ...saved,
            current.name
        ]));
        event.currentTarget.classList.toggle('saved', !exists);
        event.currentTarget.textContent = exists ? '♡ В избранное' : '♥ В избранном';
    });
    const likeButton = document.createElement('button');
    likeButton.className = 'detail-like';
    likeButton.innerHTML = '♡ <span>0</span>';
    document.querySelector('#saveRecipe').after(likeButton);
    loadLikes(current.name, likeButton);
}
async function loadLikes(recipeName, likeButton) {
    try {
        const data = await fetch(`/api/likes?recipe=${encodeURIComponent(recipeName)}`).then(response => response.json());
        likeButton.classList.toggle('liked', data.liked);
        likeButton.innerHTML = `${data.liked ? '♥' : '♡'} <span>${data.count}</span>`;
    }
    catch {
        likeButton.title = 'Запусти приложение через npm start, чтобы увидеть общие лайки.';
    }
    likeButton.addEventListener('click', async () => {
        if (!activeUser) {
            location.href = 'auth.html';
            return;
        }
        try {
            const data = await fetch('/api/likes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    recipe: recipeName
                })
            }).then(response => response.json());
            if (data.error) {
                location.href = 'auth.html';
                return;
            }
            likeButton.classList.toggle('liked', data.liked);
            likeButton.innerHTML = `${data.liked ? '♥' : '♡'} <span>${data.count}</span>`;
        }
        catch {
            likeButton.title = 'Не удалось связаться с сервером';
        }
    });
}
async function loadPage() {
    if (!customId) {
        renderRecipe();
        return;
    }
    try {
        const response = await fetch(`/api/recipes/${encodeURIComponent(customId)}`);
        if (!response.ok)
            throw new Error('Рецепт не найден или недоступен.');
        const data = await response.json();
        customRecipe = data.recipe;
        renderRecipe();
    }
    catch (error) {
        document.querySelector('#recipeDetail').innerHTML = `<section class="detail-hero recipe-two"><div><a class="crumb" href="profile.html">← В профиль</a><h1>${error.message}</h1><p class="detail-lead">Войдите в аккаунт, в котором был создан этот рецепт, и попробуйте ещё раз.</p></div></section>`;
    }
}
loadPage();
