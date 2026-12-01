(function () {
  'use strict';

  const root = document.documentElement;
  const supported = new Set(['nocturne', 'signal']);
  const query = new URLSearchParams(location.search);

  function apply(skin) {
    if (!supported.has(skin) || root.dataset.skin === skin) return;
    root.dataset.skin = skin;
    const url = new URL(location.href);
    url.searchParams.set('skin', skin);
    history.replaceState(history.state, '', url);
  }

  root.dataset.skin = supported.has(query.get('skin')) ? query.get('skin') : 'nocturne';
  window.YorollPreviewSkin = { apply };
})();
