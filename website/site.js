const menu = document.querySelector('#menu');
const sections = document.querySelector('#sections');
const narrow = matchMedia('(max-width: 800px)');

function showMenu(open) {
  menu.hidden = !narrow.matches;
  menu.setAttribute('aria-expanded', String(open));
  sections.hidden = narrow.matches && !open;
}
showMenu(false);
narrow.addEventListener('change', () => showMenu(false));
menu.addEventListener('click', () => showMenu(sections.hidden));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden && !sections.hidden) {
    showMenu(false);
    menu.focus();
  }
});

// Keep directory links usable when opening a local copy without a server.
if (location.protocol === 'file:') {
  for (const link of document.links) {
    const url = new URL(link.href);
    if (url.protocol === 'file:' && url.pathname.endsWith('/')) {
      url.pathname += 'index.html';
      link.href = url.href;
    }
  }
}
