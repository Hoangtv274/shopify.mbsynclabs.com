(function() {
  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

  function initScrollbar(root) {
    const progressEl = root.querySelector('.scrollbar__progress');
    if (!progressEl) return;

    const targetId = progressEl.getAttribute('observes');
    if (!targetId) return;
    const target = document.getElementById(targetId);
    if (!target) return;

    const prevBtn = root.querySelector('button[is="prev-button"]');
    const nextBtn = root.querySelector('button[is="next-button"]');

    function getAxis() {
      const maxX = target.scrollWidth - target.clientWidth;
      return (Math.max(maxX, 0) > 0) ? 'x' : 'y';
    }
    function getMax() {
      return getAxis() === 'x' ? Math.max(target.scrollWidth - target.clientWidth, 0) : Math.max(target.scrollHeight - target.clientHeight, 0);
    }

    function setProgress() {
      const axis = getAxis();
      const max = getMax();
      const current = axis === 'x' ? target.scrollLeft : target.scrollTop;
      const p = max === 0 ? 1 : clamp(current / max, 0, 1);
      progressEl.style.setProperty('--scroll-progress', p);
      if (prevBtn) prevBtn.disabled = current <= 1;
      if (nextBtn) nextBtn.disabled = current >= max - 1;
    }

    function scrollByStep(dir) {
      const axis = getAxis();
      // Try to snap to card width if items are of equal width
      const firstItem = target.querySelector(':scope > *');
      const step = firstItem ? Math.round(firstItem.getBoundingClientRect().width * 0.98) : (axis === 'x' ? Math.round(target.clientWidth * 0.8) : Math.round(target.clientHeight * 0.8));
      const delta = dir * step;
      if (axis === 'x') target.scrollBy({ left: delta, behavior: 'smooth' });
      else target.scrollBy({ top: delta, behavior: 'smooth' });
    }

    // Snap to nearest item after user finishes scrolling (touch/drag/trackpad)
    let snapTimeout;
    function scheduleSnap() {
      clearTimeout(snapTimeout);
      snapTimeout = setTimeout(snapToNearest, 120);
    }
    function snapToNearest() {
      const axis = getAxis();
      const max = getMax();
      if (max === 0) return;
      const firstItem = target.querySelector(':scope > *');
      if (!firstItem) return;
      const itemRect = firstItem.getBoundingClientRect();
      const itemWidth = itemRect.width;
      const current = axis === 'x' ? target.scrollLeft : target.scrollTop;
      const index = Math.round(current / itemWidth);
      const dest = index * itemWidth;
      if (axis === 'x') target.scrollTo({ left: dest, behavior: 'smooth' });
      else target.scrollTo({ top: dest, behavior: 'smooth' });
    }

    // Touch / mouse drag support (for desktop dragging)
    let isDragging = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;
    const threshold = 10; // min px to treat as drag

    function onPointerDown(e) {
      isDragging = true;
      startX = (e.touches ? e.touches[0].clientX : e.clientX);
      startY = (e.touches ? e.touches[0].clientY : e.clientY);
      startLeft = target.scrollLeft;
      startTop = target.scrollTop;
    }
    function onPointerMove(e) {
      if (!isDragging) return;
      const x = (e.touches ? e.touches[0].clientX : e.clientX);
      const y = (e.touches ? e.touches[0].clientY : e.clientY);
      const dx = x - startX;
      const dy = y - startY;
      const axis = getAxis();
      if (axis === 'x' && Math.abs(dx) > threshold) {
        e.preventDefault();
        target.scrollLeft = startLeft - dx;
      } else if (axis === 'y' && Math.abs(dy) > threshold) {
        e.preventDefault();
        target.scrollTop = startTop - dy;
      }
      setProgress();
    }
    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
      scheduleSnap();
    }

    target.addEventListener('scroll', setProgress, { passive: true });
    window.addEventListener('resize', setProgress);

    if (prevBtn) prevBtn.addEventListener('click', () => scrollByStep(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => scrollByStep(1));

    // Touch
    target.addEventListener('touchstart', onPointerDown, { passive: true });
    target.addEventListener('touchmove', onPointerMove, { passive: false });
    target.addEventListener('touchend', onPointerUp);
    target.addEventListener('touchcancel', onPointerUp);

    // Mouse drag (desktop)
    target.addEventListener('mousedown', onPointerDown);
    document.addEventListener('mousemove', onPointerMove);
    document.addEventListener('mouseup', onPointerUp);

    requestAnimationFrame(setProgress);
  }

  document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.scrollbar').forEach(initScrollbar);
  });
})();
