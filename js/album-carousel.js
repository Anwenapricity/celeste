const albumReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('.album-card').forEach(card => {
    const template = card.querySelector('.album-photos');
    if (!template) return;

    const photos = [...template.content.querySelectorAll('img')];
    const link = card.querySelector('.album-entry');
    const stack = card.querySelector('.album-stack');
    const frame = card.querySelector('.album-frame');
    const announcement = card.querySelector('.album-announcement');
    const previews = new Map();
    const easing = getComputedStyle(card).getPropertyValue('--portfolio-ease').trim();
    let cover = frame.querySelector('.album-layer-cover');
    let underlay;
    let turn;
    let displayed = 0;
    let requested = 0;
    let revision = 0;
    let drag;
    let suppressClick = false;

    const wrap = index => (index + photos.length) % photos.length;

    function layer(index, name) {
        const image = photos[wrap(index)].cloneNode(false);
        image.className = `album-layer album-layer-${name}`;
        if (name !== 'cover') image.removeAttribute('srcset');
        return image;
    }

    function prepare(index) {
        if (previews.has(index)) return previews.get(index);
        const image = document.importNode(layer(index, 'cover'), false);
        image.loading = 'eager';
        const preview = { image, ready: false };
        preview.loaded = image.decode().then(() => {
            preview.ready = true;
            return true;
        }, () => {
            if (previews.get(index) === preview) previews.delete(index);
            return false;
        });
        previews.set(index, preview);
        return preview;
    }

    function warmNeighbors() {
        prepare(wrap(displayed - 1));
        prepare(wrap(displayed + 1));
    }

    function finishTurn() {
        if (!turn) return;
        turn.outgoing.remove();
        turn.leaving.cancel();
        turn.entering.cancel();
        turn = null;
    }

    function resetDrag() {
        frame.classList.remove('is-dragging');
        cover.style.translate = '';
        underlay?.classList.add('is-tucked');
    }

    async function move(direction, animate = false) {
        const request = ++revision;
        const index = wrap(requested + direction);
        requested = index;
        const preview = prepare(index);
        const ready = preview.ready || await preview.loaded;
        if (request !== revision) return;

        if (!ready) {
            requested = displayed;
            announcement.textContent = '照片暂时无法加载';
            resetDrag();
            return;
        }

        finishTurn();
        const outgoing = cover;
        const next = preview.image;
        const start = outgoing.style.translate || '0px';
        const arrival = next.style.translate || `${direction * 12}px`;
        const slide = animate && !albumReducedMotion.matches && next !== outgoing;
        const layers = [layer(index + 1, 'middle')];
        if (photos.length > 2) layers.unshift(layer(index + 2, 'rear'));

        next.className = 'album-layer album-layer-cover';
        outgoing.style.translate = '';
        next.style.translate = '';
        frame.classList.remove('is-dragging');
        underlay = null;
        if (slide) {
            outgoing.className = 'album-layer album-layer-outgoing';
            frame.replaceChildren(...layers, next, outgoing);
            const distance = -direction * Math.min(190, frame.clientWidth * .43);
            const options = { duration: 240, easing, fill: 'forwards' };
            const leaving = outgoing.animate([
                { translate: start, opacity: 1 },
                { translate: `${distance}px`, opacity: 0 }
            ], options);
            const entering = next.animate([{ translate: arrival }, { translate: '0px' }], options);
            turn = { outgoing, leaving, entering };
            leaving.onfinish = finishTurn;
        } else {
            frame.replaceChildren(...layers, next);
        }
        cover = next;
        displayed = index;
        announcement.textContent = `第 ${index + 1} 张，共 ${photos.length} 张照片`;
        previews.delete(index);
        previews.forEach((_, key) => {
            if (key !== wrap(index - 1) && key !== wrap(index + 1)) previews.delete(key);
        });
        if (animate) warmNeighbors();
    }

    link.addEventListener('keydown', event => {
        if (drag || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
    });

    stack.addEventListener('pointerenter', () => {
        if (!albumReducedMotion.matches) warmNeighbors();
    });
    link.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        suppressClick = false;
        if (!stack.contains(event.target) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        finishTurn();
        ++revision;
        requested = displayed;
        resetDrag();
        if (!albumReducedMotion.matches) warmNeighbors();
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null };
        stack.setPointerCapture(event.pointerId);
    });

    stack.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        const x = event.clientX - drag.x;
        const y = event.clientY - drag.y;
        if (!drag.axis && Math.max(Math.abs(x), Math.abs(y)) >= 8) {
            drag.axis = Math.abs(x) > Math.abs(y) ? 'horizontal' : 'vertical';
            suppressClick = true;
        }
        if (drag.axis !== 'horizontal') return;
        frame.classList.add('is-dragging');
        if (albumReducedMotion.matches) return;
        const travel = Math.min(132, frame.clientWidth * .32);
        const offset = x / (1 + Math.abs(x) / travel);
        cover.style.translate = `${offset}px`;
        const direction = x < 0 ? 1 : -1;
        const peek = prepare(wrap(displayed + direction));
        if (!peek.ready) return;
        if (underlay !== peek.image) {
            underlay?.remove();
            underlay = peek.image;
            underlay.className = 'album-layer album-layer-incoming';
            cover.before(underlay);
        }
        underlay.classList.remove('is-tucked');
        underlay.style.translate = `${direction * Math.min(12, Math.abs(offset) * .16)}px`;
    });

    function finishDrag(event) {
        if (drag?.id !== event.pointerId) return;
        const distance = event.clientX - drag.x;
        const horizontal = drag.axis === 'horizontal';
        drag = null;
        if (event.type === 'pointerup' && horizontal && Math.abs(distance) >= Math.min(64, stack.clientWidth * .16)) {
            move(distance < 0 ? 1 : -1, true);
        } else {
            resetDrag();
        }
    }
    stack.addEventListener('pointerup', finishDrag);
    stack.addEventListener('pointercancel', finishDrag);
    stack.addEventListener('lostpointercapture', finishDrag);
    link.addEventListener('click', event => {
        if (suppressClick && event.detail > 0) event.preventDefault();
    });

    card.classList.add('is-carousel');
    link.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
});
