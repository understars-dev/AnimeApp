let mode = 'login';
const form = document.querySelector('#authForm'), error = document.querySelector('#authError'), submit = form.querySelector('[type=submit]'), usernameField = form.querySelector('[name=username]'), passwordField = form.querySelector('[name=password]');
document.querySelector('.auth-note').textContent = 'Аккаунт и сессия защищены сервером.';
document.querySelectorAll('[data-auth-mode]').forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.authMode;
    document.querySelectorAll('[data-auth-mode]').forEach(item => item.classList.toggle('active', item === button));
    usernameField.placeholder = mode === 'register' ? 'Придумай имя аккаунта' : 'Имя аккаунта';
    if (mode === 'register')
        usernameField.maxLength = 30;
    else
        usernameField.removeAttribute('maxlength');
    passwordField.minLength = mode === 'register' ? 8 : 1;
    passwordField.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    passwordField.placeholder = mode === 'register' ? 'Минимум 8 символов' : 'Пароль';
    submit.textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт';
    error.textContent = '';
}));
form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.textContent = '';
    const data = Object.fromEntries(new FormData(form));
    data.username = data.username.trim();
    submit.disabled = true;
    try {
        const response = await fetch(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        const text = await response.text();
        let result;
        try {
            result = JSON.parse(text);
        }
        catch {
            throw new Error(`API вернул не JSON (HTTP ${response.status}). Проверьте запуск сервера.`);
        }
        if (!response.ok) {
            error.textContent = result.error || `Ошибка API: HTTP ${response.status}.`;
            return;
        }
        localStorage.setItem('kitsune-user-cache', JSON.stringify(result.user));
        location.replace('rating.html');
    }
    catch (exception) {
        error.textContent = exception.message || 'Не удалось связаться с API. Проверьте запуск и логи сервера.';
    }
    finally {
        submit.disabled = false;
    }
});
