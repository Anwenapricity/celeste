(() => {
    const albums = [...document.querySelectorAll('.gallery-album')].map(section => ({
        section,
        photos: [...section.querySelectorAll('.gallery-photo')]
    }));
    const filters = [...document.querySelectorAll('.gallery-filters a')];
    const toolbar = document.querySelector('.gallery-toolbar');
    const total = document.querySelector('.gallery-total');
    let visiblePhotos;
    function showAlbum() {
        const current = filters.find(link => link.hash === location.hash) || filters[0];
        const selected = current === filters[0] ? null : decodeURIComponent(current.hash.slice(1));
        visiblePhotos = [];
        albums.forEach(({ section, photos }) => {
            section.hidden = selected !== null && selected !== section.id;
            if (!section.hidden) visiblePhotos.push(...photos);
        });
        filters.forEach(link => {
            if (link === current) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        });
        total.textContent = `${visiblePhotos.length} 张照片`;
    }
    showAlbum();
    window.addEventListener('hashchange', () => {
        showAlbum();
        if (filters.some(link => link.hash === location.hash)) {
            toolbar.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
    });

    const nav = document.querySelector('nav');
    const updateNav = () => nav.classList.toggle('is-scrolled', window.scrollY > 60);
    window.addEventListener('scroll', updateNav, { passive: true });
    updateNav();
    const viewer = document.querySelector('#gallery-viewer');
    if (typeof viewer.showModal !== 'function') return;
    const renderer = createPhotoViewerRenderer(viewer);
    const toggle = viewer.querySelector('.gallery-ui-toggle');
    const prev = viewer.querySelector('.photo-prev');
    const next = viewer.querySelector('.photo-next');
    let index = 0;
    let opener;
    let queue = [];
    const quiet = enabled => {
        viewer.classList.toggle('is-quiet', enabled);
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.setAttribute('aria-label', enabled ? '显示看图信息' : '隐藏看图信息');
        toggle.textContent = enabled ? '显示信息 H' : '隐藏信息 H';
    };
    function showPhoto(nextIndex) {
        index = (nextIndex + queue.length) % queue.length;
        renderer.show(queue[index], index, queue.length);
    }
    document.querySelector('main').addEventListener('click', event => {
        const link = event.target.closest('.gallery-photo');
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        queue = visiblePhotos;
        prev.disabled = next.disabled = queue.length < 2;
        quiet(false);
        showPhoto(queue.indexOf(link));
        viewer.showModal();
        document.documentElement.classList.add('photo-viewing');
    });
    prev.addEventListener('click', () => showPhoto(index - 1));
    next.addEventListener('click', () => showPhoto(index + 1));
    viewer.querySelector('.photo-viewer-close').addEventListener('click', () => viewer.close());
    toggle.addEventListener('click', () => quiet(!viewer.classList.contains('is-quiet')));
    viewer.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            if (queue.length > 1) showPhoto(index + (event.key === 'ArrowRight' ? 1 : -1));
        } else if (event.key.toLowerCase() === 'h') {
            event.preventDefault();
            quiet(!viewer.classList.contains('is-quiet'));
        }
    });
    viewer.addEventListener('close', () => {
        renderer.reset();
        quiet(false);
        document.documentElement.classList.remove('photo-viewing');
        opener?.focus({ preventScroll: true });
    });
})();
