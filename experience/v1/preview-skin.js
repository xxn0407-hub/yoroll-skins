(function () {
  'use strict';

  const root = document.documentElement;
  const supported = new Set(['nocturne', 'minsu', 'meinv', 'zh']);
  const query = new URLSearchParams(location.search);

  function href(path) {
    const url = new URL(window.YorollLayout.withPreview(path), location.href);
    url.searchParams.set('skin', root.dataset.skin);
    return url.href;
  }

  function syncLinks() {
    for (const link of document.querySelectorAll('a[data-preview-link]')) {
      link.href = href(link.href);
    }
  }

  function apply(skin) {
    if (!supported.has(skin) || root.dataset.skin === skin) return;
    root.dataset.skin = skin;
    history.replaceState(history.state, '', href(location.href));
    syncLinks();
    document.dispatchEvent(new CustomEvent('yoroll:skin-change', { detail: { skin } }));
  }

  root.dataset.skin = supported.has(query.get('skin')) ? query.get('skin') : 'nocturne';
  document.addEventListener('DOMContentLoaded', syncLinks, { once: true });
  window.YorollPreviewSkin = { apply, href };
})();
