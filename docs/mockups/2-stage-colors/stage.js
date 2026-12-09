// Sidebar for mockup 2.
(function () {
  const nav = document.getElementById('sidebar');
  const current = nav.dataset.current;
  const items = [['dashboard', 'Dashboard'], ['pipeline', 'Pipeline'], ['deals', 'Deals'], ['contacts', 'Contacts'], ['orgs', 'Organizations']];
  nav.innerHTML = `
    <div class="brand"><span class="mark"></span><span class="word">Accountable</span></div>
    <p class="tagline">Every customer, every deal.</p>
    <ul>${items.map(([k, l]) => `<li class="${k === current ? 'current' : ''}">${icon(k)}<span>${l}</span></li>`).join('')}</ul>`;
})();
