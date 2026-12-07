for (const board of document.querySelectorAll('[data-routes]')) {
  const slide = board.closest('.slide');
  const buttons = [...slide.querySelectorAll('[data-route]')];
  const descriptions = [...board.querySelectorAll('[data-route-copy]')];

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const route = button.dataset.route;
      board.dataset.active = route;
      for (const control of buttons) control.setAttribute('aria-pressed', control === button);
      for (const description of descriptions) description.hidden = description.dataset.routeCopy !== route;
    });
  }
}
