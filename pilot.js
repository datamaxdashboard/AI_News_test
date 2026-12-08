document.addEventListener('DOMContentLoaded', () => {
  const search = document.querySelector('#story-search');
  const rows = [...document.querySelectorAll('.story-row')];
  const groups = [...document.querySelectorAll('.rubric-section')];
  const count = document.querySelector('#search-count');
  const empty = document.querySelector('#search-empty');
  const word = number => number % 10 === 1 && number % 100 !== 11 ? 'материал' :
    [2, 3, 4].includes(number % 10) && ![12, 13, 14].includes(number % 100) ? 'материала' : 'материалов';

  if (search) {
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase('ru');
      let shown = 0;
      for (const row of rows) {
        const visible = !query || row.dataset.search.includes(query);
        row.hidden = !visible;
        if (visible) shown += 1;
      }
      for (const group of groups) group.hidden = !group.querySelector('.story-row:not([hidden])');
      count.textContent = `${shown} ${word(shown)}`;
      empty.hidden = shown > 0;
    });
  }

  const top = document.querySelector('.back-to-top');
  if (top) {
    const updateTop = () => { top.dataset.visible = String(window.scrollY > Math.max(600, window.innerHeight)); };
    window.addEventListener('scroll', updateTop, { passive: true });
    updateTop();
    top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  for (const image of document.querySelectorAll('img[data-remote-image]')) {
    const figure = image.closest('figure');
    const showFallback = () => { if (figure) figure.dataset.loadFailed = 'true'; };
    image.addEventListener('error', showFallback, { once: true });
    if (image.complete && image.naturalWidth === 0) showFallback();
  }
});
