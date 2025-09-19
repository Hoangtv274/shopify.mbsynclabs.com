(function() {
  function init(section) {
    const openBtn = section.querySelector('[data-ingredient-open]');
    const modal = section.querySelector('[data-ingredient-modal]');
    const closers = section.querySelectorAll('[data-ingredient-close]');

    if (!openBtn || !modal) return;

    const open = () => {
      modal.setAttribute('aria-hidden', 'false');
      document.documentElement.classList.add('scroll-lock');
    };

    const close = () => {
      modal.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('scroll-lock');
    };

    openBtn.addEventListener('click', open);
    closers.forEach((el) => el.addEventListener('click', close));

    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.ingredient-stack').forEach(init);
  });
})();
