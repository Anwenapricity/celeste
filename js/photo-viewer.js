function createPhotoViewerRenderer(viewer) {
    let image = viewer.querySelector('.photo-viewer-image');
    const title = viewer.querySelector('.photo-viewer-bottom h3');
    const caption = viewer.querySelector('.photo-viewer-caption');
    const count = viewer.querySelector('.photo-viewer-count');
    const status = viewer.querySelector('.photo-viewer-status');
    let revision = 0;

    async function show(link, index, total) {
        const request = ++revision;
        const thumbnail = link.querySelector('img');
        let needsDetails = true;
        let displayed = false;

        function updateDetails() {
            title.textContent = link.dataset.title;
            caption.textContent = link.dataset.caption;
            title.hidden = !link.dataset.title;
            caption.hidden = !link.dataset.caption;
            count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
            needsDetails = false;
        }

        if (image.hidden) updateDetails();
        status.textContent = image.hidden ? '载入影像…' : '正在切换影像…';
        status.hidden = false;

        // Insert only decoded images, so the previous frame stays visible during a switch.
        for (const source of [thumbnail.currentSrc || thumbnail.src, link.href]) {
            const next = new Image();
            next.className = 'photo-viewer-image';
            next.alt = thumbnail.alt;
            next.src = source;
            const decoded = await next.decode().then(() => true, () => false);
            if (request !== revision) return;
            if (!decoded) continue;

            image.replaceWith(next);
            image = next;
            if (needsDetails) updateDetails();
            status.hidden = true;
            displayed = true;
        }

        if (!displayed) status.textContent = '图片暂时无法加载，请切换后重试。';
    }

    function reset() {
        ++revision;
        image.hidden = true;
        status.hidden = true;
    }

    return { show, reset };
}
