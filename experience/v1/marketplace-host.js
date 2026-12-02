(function () {
  'use strict';

  const query = new URLSearchParams(location.search);
  if (window.parent === window || query.get('host') !== 'skins') return;

  const namespace = 'yoroll-skins-v1';
  const frame = document.getElementById('game-frame');
  const screen = document.getElementById('screen');
  const isSuite = frame.classList.contains('suite-frame');
  let lastState = '';

  function report(type, scene) {
    window.parent.postMessage({ namespace, type, scene }, location.origin);
  }

  function reportState(force = false) {
    const scene = isSuite ? 'playtests' : frame.dataset.page;
    if (!scene || screen.getAttribute('aria-busy') === 'true') return;
    if (isSuite && screen.querySelector('.suite-loading')) {
      if (screen.textContent.includes('暂时无法加载')) report('error');
      return;
    }
    if (force || scene !== lastState) report('state', scene);
    lastState = scene;
  }

  const observer = new MutationObserver(() => reportState());
  observer.observe(screen, { childList: true, attributes: true, attributeFilter: ['aria-busy'] });
  observer.observe(frame, { attributes: true, attributeFilter: ['data-page'] });

  // Cross between the original story and gameplay surfaces through the marketplace route.
  if (isSuite) {
    document.body.classList.add('capture');
    document.addEventListener('click', event => {
      if (!event.target.closest('[data-suite="home"]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      report('open-home');
    }, true);
  }

  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.namespace !== namespace) return;
    if (data.type === 'hello') {
      reportState(true);
    } else if (data.type === 'set-skin') {
      window.YorollPreviewSkin.apply(data.skin);
    } else if (data.type === 'navigate' && !isSuite && typeof data.scene === 'string' && Object.hasOwn(renders, data.scene)) {
      go(data.scene, { replace: true }).then(() => reportState(true), () => report('error'));
    } else if (data.type === 'replay') {
      if (!isSuite) {
        replay();
      } else {
        const replayButton = screen.querySelector('.suite-player [data-suite="replay"]');
        if (replayButton) replayButton.click();
        else location.reload();
      }
    }
  });

  reportState();
})();
