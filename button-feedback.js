(() => {
    const selector = 'button, .rating-secondary-button, .rating-upload-button, .rating-imdb-button, [role="button"]';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const presses = new WeakMap();
    const held = new Map();

    function release(id) {
        const press = held.get(id);
        if (!press) return;
        held.delete(id);
        const { button, animation, frames } = press;
        animation.finished.then(() => {
            if (presses.get(button) !== animation) return;
            animation.cancel();
            presses.set(button, button.animate(frames, { duration: 216, easing: 'ease-out' }));
        }, () => {}); // A new press can cancel the previous one.
    }

    function showPress(event, id) {
        const button = event.target.closest?.(selector);
        if (!button || button.matches(':disabled, [aria-disabled="true"]')) return;
        const rect = button.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        presses.get(button)?.cancel();
        const rest = reducedMotion.matches ? { filter: 'brightness(1)' } : { scale: '1', filter: 'brightness(1)' };
        const down = reducedMotion.matches ? { filter: 'brightness(.78)' } : { scale: '.91', filter: 'brightness(.84)' };
        const frames = reducedMotion.matches
            ? [down, rest]
            : [down, { scale: '1.035', filter: 'brightness(1.05)' }, rest];
        const animation = button.animate([rest, down], { duration: 84, easing: 'ease-out', fill: 'forwards' });
        presses.set(button, animation);
        held.set(id, { button, animation, frames });
        if (reducedMotion.matches) return;

        // Keep feedback visible even when the action replaces the button immediately.
        const wave = document.createElement('span');
        wave.className = 'button-press-wave';
        wave.setAttribute('aria-hidden', 'true');
        const keyboard = event.type !== 'pointerdown';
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
        if (event.isPrimary && event.button === 0) showPress(event, event.pointerId);
    }, true);
    for (const type of ['pointerup', 'pointercancel']) {
        window.addEventListener(type, event => release(event.pointerId), true);
    }
    window.addEventListener('blur', () => {
        for (const id of held.keys()) release(id);
    });
    document.addEventListener('keydown', event => {
        if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) showPress(event, event.key);
    }, true);
    window.addEventListener('keyup', event => {
        // Space generates a click immediately after keyup.
        const press = held.get(event.key);
        if (press) setTimeout(() => {
            if (held.get(event.key) === press) release(event.key);
        }, 0);
    }, true);
    document.addEventListener('click', event => {
        if (event.detail === 0 && !held.has('Enter') && !held.has(' ')) {
            showPress(event, 'click');
            release('click');
        }
    }, true);
})();
