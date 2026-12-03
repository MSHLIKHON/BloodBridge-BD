(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    function enhance() {
        if (reduced.matches) return;
        app.querySelectorAll('.card:not([data-motion-ready])').forEach((card, i) => {
            card.dataset.motionReady = '1';
            card.style.setProperty('--reveal-delay', Math.min(i * 35, 175) + 'ms');
            card.classList.add('reveal-card');
        });
    }
    let scheduled = false;
    new MutationObserver(() => { if (scheduled) return; scheduled = true; requestAnimationFrame(() => {scheduled = false; enhance();}); }).observe(app, { childList: true, subtree: true });
    app.addEventListener('pointermove', event => {
        if (reduced.matches || !fine.matches || app.classList.contains('mobile-mode')) return;
        const card = event.target.closest('.donor-profile'); if (!card) return;
        const box = card.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width - .5) * 3;
        const y = ((event.clientY - box.top) / box.height - .5) * -3;
        card.style.transform = `perspective(1100px) rotateX(${y}deg) rotateY(${x}deg) translateY(-3px)`;
    });
    app.addEventListener('pointerout', event => { const card=event.target.closest('.donor-profile'); if(card && !card.contains(event.relatedTarget)) card.style.transform=''; });
    reduced.addEventListener('change',()=>{app.querySelectorAll('.donor-profile').forEach(card=>card.style.transform='');});
    enhance();
})();
