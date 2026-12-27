const questions = [
    [
        'Твой идеальный выходной?',
        [
            'Уйти в лес без телефона',
            'Устроить день с друзьями',
            'Доделать то, что давно планировал',
            'Остаться дома с любимой книгой'
        ]
    ],
    [
        'Что для тебя важнее в команде?',
        [
            'Верность друг другу',
            'Свобода действий',
            'Чёткий план',
            'Возможность вдохновлять'
        ]
    ],
    [
        'Выбери суперсилу',
        [
            'Понимать животных',
            'Управлять стихией',
            'Останавливать время',
            'Телепортироваться'
        ]
    ],
    [
        'Как ты решаешь сложные задачи?',
        [
            'Спрашиваю совет',
            'Доверяю интуиции',
            'Разбираю всё по шагам',
            'Сначала отдыхаю'
        ]
    ],
    [
        'Что звучит как твой девиз?',
        [
            '«Смелость — быть собой»',
            '«Вместе всё возможно»',
            '«Знание — это сила»',
            '«Мечтай громче»'
        ]
    ]
];
const results = [
    {
        name: 'Кики',
        text: 'Ты умеешь находить магию в обычном дне и всегда готов прийти на помощь.',
        portrait: '🧹',
        color: 'kiki'
    },
    {
        name: 'Наруто',
        text: 'Твоя сила — в искренности, энергии и умении объединять людей.',
        portrait: '🍥',
        color: 'naruto'
    },
    {
        name: 'Леви',
        text: 'Спокойный стратег с отличным вкусом и внутренним стержнем.',
        portrait: '⚔',
        color: 'levi'
    },
    {
        name: 'Сейлор Мун',
        text: 'Ты светишь так ярко, что рядом с тобой хочется верить в чудеса.',
        portrait: '🌙',
        color: 'sailor'
    }
];
const recipeData = {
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
const activeUser = JSON.parse(localStorage.getItem('kitsune-user-cache') || 'null');
const scopedKey = key => `${key}-${activeUser?.id || 'guest'}`;
const getSaved = key => JSON.parse(localStorage.getItem(scopedKey(key)) || '[]');
const save = (key, value) => localStorage.setItem(scopedKey(key), JSON.stringify(value));
let step = 0, scores = [
    0,
    0,
    0,
    0
];
const question = document.querySelector('#question'), answers = document.querySelector('#answers');
function renderQuiz() {
    document.querySelector('#questionNumber').textContent = `Вопрос ${step + 1} из ${questions.length}`;
    document.querySelector('#progressBar').style.width = `${(step + 1) / questions.length * 100}%`;
    question.textContent = questions[step][0];
    answers.innerHTML = '';
    questions[step][1].forEach((answer, index) => {
        const button = document.createElement('button');
        button.className = 'answer';
        button.textContent = answer;
        button.onclick = () => choose(index);
        answers.append(button);
    });
}
function choose(index) {
    scores[index]++;
    step++;
    if (step < questions.length)
        renderQuiz();
    else
        showResult();
}
function showResult() {
    const result = results[scores.indexOf(Math.max(...scores))];
    const history = getSaved('kitsune-test-history');
    history.unshift({
        ...result,
        date: new Date().toLocaleDateString('ru-RU')
    });
    save('kitsune-test-history', history.slice(0, 6));
    renderProfile();
    document.querySelector('#quizCard').innerHTML = `<div class="quiz-top"><span>Твой результат</span><div class="progress"><i style="width:100%"></i></div></div><div class="result-profile"><div class="result-avatar ${result.color}"><span>${result.portrait}</span></div><div><h2>Ты — ${result.name} ✦</h2><p class="intro">${result.text}</p></div></div><button class="add" id="again">Пройти ещё раз</button>`;
    document.querySelector('#again').onclick = () => location.reload();
}
renderQuiz();
document.querySelectorAll('.switch-button').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.switch-button,.kitchen-panel').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector(`#${button.dataset.panel}`).classList.add('active');
}));
document.querySelectorAll('.favorite').forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const title = button.closest('.recipe').querySelector('h3').textContent;
    const saved = getSaved('kitsune-favorites');
    const isFavorite = button.classList.toggle('saved');
    button.textContent = isFavorite ? '♥' : '♡';
    button.setAttribute('aria-pressed', String(isFavorite));
    save('kitsune-favorites', isFavorite ? [
        ...new Set([
            ...saved,
            title
        ])
    ] : saved.filter(item => item !== title));
    renderProfile();
}));
function renderProfile() {
    const tests = getSaved('kitsune-test-history'), favorites = getSaved('kitsune-favorites');
    const testBox = document.querySelector('#testHistory'), favoriteBox = document.querySelector('#favoriteHistory');
    if (!testBox || !favoriteBox)
        return;
    testBox.innerHTML = tests.length ? tests.map(item => `<div class="history-row"><span class="history-avatar ${item.color}">${item.portrait}</span><div><b>${item.name}</b><small>${item.date}</small></div></div>`).join('') : '<p class="empty-state">Пройди тест — и здесь появится твой персонаж.</p>';
    favoriteBox.innerHTML = favorites.length ? favorites.map(item => `<div class="history-row"><span class="recipe-emoji">${recipeData[item].emoji}</span><div><b>${item}</b><small>⏱ ${recipeData[item].time}</small></div></div>`).join('') : '<p class="empty-state">Нажми на сердечко у рецепта, чтобы сохранить его здесь.</p>';
    document.querySelectorAll('.favorite').forEach(button => {
        const title = button.closest('.recipe').querySelector('h3').textContent;
        const saved = favorites.includes(title);
        button.classList.toggle('saved', saved);
        button.textContent = saved ? '♥' : '♡';
    });
}
renderProfile();
const headerNote = document.querySelector('.header-note');
if (headerNote) {
    headerNote.outerHTML = `<a class="header-note auth-link" href="${activeUser ? 'profile.html' : 'auth.html'}">${activeUser?.name || 'Войти'}</a>`;
}
document.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => {
    document.querySelector('nav .active').classList.remove('active');
    link.classList.add('active');
}));
