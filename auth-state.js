fetch('/api/auth/session').then(response => response.json()).then(({ user }) => {
    if (user)
        localStorage.setItem('kitsune-user-cache', JSON.stringify(user));
    else
        localStorage.removeItem('kitsune-user-cache');
    document.querySelectorAll('[data-auth-link]').forEach(link => {
        link.href = user ? 'profile.html' : 'auth.html';
        link.textContent = user ? user.name || 'Профиль' : 'Войти';
    });
}).catch(() => { });
