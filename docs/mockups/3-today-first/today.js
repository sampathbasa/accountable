// Icon rail for mockup 3.
(function () {
  const nav = document.getElementById('rail');
  const current = nav.dataset.current;
  const items = [['dashboard', 'Dashboard'], ['pipeline', 'Pipeline'], ['deals', 'Deals'], ['contacts', 'Contacts'], ['orgs', 'Orgs']];
  nav.innerHTML = `<span class="mark" title="Accountable">a</span>
    <ul>${items.map(([k, l]) => `<li class="${k === current ? 'current' : ''}">${icon(k, 20)}<span>${l}</span></li>`).join('')}</ul>`;
})();

function openStack() {
  return OPEN.map((k) => `<span style="flex:${stageTotals(k).value};background:${stage(k).color}"></span>`).join('');
}
