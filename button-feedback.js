(() => {
    const selector = 'button, .rating-secondary-button, .rating-upload-button, .rating-imdb-button, [role="button"]';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const presses = new WeakMap();

    function showPress(event) {
        const button = event.target.closest?.(selector);
        if (!button || button.matches(':disabled, [aria-disabled="true"]')) return;
        const rect = button.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        presses.get(button)?.cancel();
        const frames = reducedMotion.matches
            ? [{ filter: 'brightness(.78)' }, { filter: 'brightness(1)' }]
            : [
                { scale: '1', filter: 'brightness(1)' },
                { scale: '.91', filter: 'brightness(.84)', offset: .28 },
                { scale: '1.035', filter: 'brightness(1.05)', offset: .7 },
                { scale: '1', filter: 'brightness(1)' }
            ];
        presses.set(button, button.animate(frames, { duration: 300, easing: 'ease-out' }));
        if (reducedMotion.matches) return;

        // Keep feedback visible even when the action replaces the button immediately.
        const wave = document.createElement('span');
        wave.className = 'button-press-wave';
        wave.setAttribute('aria-hidden', 'true');
        const keyboard = event.type === 'click';
        wave.style.left = (keyboard ? rect.left + rect.width / 2 : event.clientX) + 'px';
        wave.style.top = (keyboard ? rect.top + rect.height / 2 : event.clientY) + 'px';
        (button.closest('dialog[open]') || document.body).append(wave);
        const ripple = wave.animate([
            { transform: 'scale(.25)', opacity: 1 },
            { transform: 'scale(1.55)', opacity: 0 }
        ], { duration: 380, easing: 'ease-out' });
        ripple.onfinish = ripple.oncancel = () => wave.remove();
    }

    document.addEventListener('pointerdown', event => {
        if (event.isPrimary && event.button === 0) showPress(event);
    }, true);
    document.addEventListener('click', event => {
        if (event.detail === 0) showPress(event);
    }, true);
})();
