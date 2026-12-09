(() => {
    const hero = document.querySelector('.hero');
    const networkCanvas = hero.querySelector('.hero-network');
    const apertureCanvas = hero.querySelector('.hero-aperture');
    const context = networkCanvas.getContext('2d');
    const aperture = apertureCanvas.getContext('2d');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const turn = Math.PI * 2;
    const bladeCount = 8;
    const bladeStep = turn / bladeCount;

    // Keep the left edge sparse behind the opening lines of the introduction.
    const points = [
        [.045, .68], [.13, .38], [.17, .83], [.28, .55], [.34, .21], [.41, .78],
        [.53, .44], [.63, .12], [.65, .86], [.73, .56], [.84, .30], [.86, .74], [.97, .46],
    ];
    const links = [
        [0, 1], [0, 2], [1, 3], [2, 3], [2, 5], [3, 4], [3, 6], [4, 6],
        [5, 6], [5, 8], [6, 7], [6, 8], [7, 9], [8, 9], [9, 10], [9, 11], [10, 12], [11, 12],
    ];
    const signals = [
        { link: 3, period: 7200, delay: 1400 },
        { link: 6, period: 9400, delay: 4700 },
        { link: 9, period: 8100, delay: 3700 },
        { link: 12, period: 9800, delay: 6400 },
        { link: 16, period: 8700, delay: 1100 },
    ];

    let networkSize;
    let apertureSize;
    let apertureRadius;
    let nodes;
    let visible = false;
    let frame = 0;
    let previousTime;
    let elapsed = 0;

    function drawNetwork() {
        context.clearRect(0, 0, networkSize.width, networkSize.height);
        context.beginPath();
        for (const [from, to] of links) {
            context.moveTo(...nodes[from]);
            context.lineTo(...nodes[to]);
        }
        context.strokeStyle = '#b5afe03d';
        context.lineWidth = 1;
        context.stroke();

        context.beginPath();
        for (const [x, y] of nodes) {
            context.moveTo(x + 1.6, y);
            context.arc(x, y, 1.6, 0, turn);
        }
        context.fillStyle = '#cec7f18c';
        context.fill();

        if (reducedMotion.matches) return;

        for (const { link, period, delay } of signals) {
            const progress = ((elapsed + delay) % period) / (period * .64);
            if (progress >= 1) continue;

            const [from, to] = links[link];
            const [startX, startY] = nodes[from];
            const [endX, endY] = nodes[to];
            const x = startX + (endX - startX) * progress;
            const y = startY + (endY - startY) * progress;
            const strength = Math.sin(progress * Math.PI);
            const glow = context.createRadialGradient(x, y, 0, x, y, 9);
            glow.addColorStop(0, `rgb(231 221 255 / ${strength})`);
            glow.addColorStop(.28, `rgb(192 175 248 / ${strength * .45})`);
            glow.addColorStop(1, 'rgb(192 175 248 / 0)');
            context.fillStyle = glow;
            context.fillRect(x - 9, y - 9, 18, 18);
        }
    }

    function polarPoint(radius, angle) {
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    }

    function drawAperture() {
        const { width, height } = apertureSize;
        aperture.clearRect(-width / 2, -height / 2, width, height);

        // Shrink and rotate the inner polygon while the blade tips stay on the barrel.
        const closure = (1 - Math.cos(elapsed / 12000 * turn)) / 2;
        const opening = apertureRadius * (.72 - closure * .17);
        const sweep = .56 + closure * .22;
        aperture.strokeStyle = '#aeb3bf30';
        aperture.lineWidth = 1;

        for (let index = 0; index < bladeCount; index++) {
            const angle = index * bladeStep - .17;
            const innerStart = polarPoint(opening, angle - sweep + .007);
            const innerEnd = polarPoint(opening, angle - sweep + bladeStep - .007);

            aperture.beginPath();
            aperture.arc(0, 0, apertureRadius, angle + .01, angle + bladeStep - .01);
            aperture.lineTo(...innerEnd);
            aperture.lineTo(...innerStart);
            aperture.closePath();
            aperture.stroke();
        }
    }

    function fitCanvas(canvas, drawingContext) {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const pixelRatio = Math.min(devicePixelRatio, 2);
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        drawingContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        return { width, height };
    }

    function resize() {
        networkSize = fitCanvas(networkCanvas, context);
        nodes = points.map(([x, y]) => [x * networkSize.width, y * networkSize.height]);

        apertureSize = fitCanvas(apertureCanvas, aperture);
        apertureRadius = apertureSize.width / 2 - 1;
        aperture.translate(apertureSize.width / 2, apertureSize.height / 2);
        drawAperture();
        drawNetwork();
    }

    function animate(time) {
        if (previousTime !== undefined) elapsed += Math.min(time - previousTime, 50);
        previousTime = time;
        drawAperture();
        drawNetwork();
        frame = requestAnimationFrame(animate);
    }

    function updateMotion() {
        if (visible && !reducedMotion.matches) {
            if (!frame) frame = requestAnimationFrame(animate);
            return;
        }

        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = undefined;
        drawNetwork();
    }

    resize();
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(apertureCanvas);
    sizeObserver.observe(networkCanvas);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        updateMotion();
    }).observe(hero);
    reducedMotion.addEventListener('change', updateMotion);
})();
