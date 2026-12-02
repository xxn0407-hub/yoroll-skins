(function () {
  'use strict';

  const ease = 'cubic-bezier(.16,1,.3,1)';
  const ink = 'cubic-bezier(.2,.62,.24,1)';
  const silk = 'cubic-bezier(.22,.68,.29,1)';
  const fromLeft = 'inset(0 100% 0 0)';
  const fromCenter = 'inset(0 48% 0 48%)';

  const skins = {
    minsu: {
      chapter: { x: 0, y: 11, duration: 720, easing: ink },
      dialog: { easing: ink, surface: 310, enter: 720, spread: '8%' },
      notice: { x: 16, scale: 1, clip: fromLeft, duration: 550, easing: ink },
      choice: [{ filter: 'brightness(.92)' }, { filter: 'brightness(1.23) saturate(1.2)' }],
      entry: {
        menu: { x: -14, y: 0, step: 72, easing: ink },
        'chapter-card': { x: -24, y: 0, delay: 180, step: 56, duration: 630, clip: fromLeft, easing: ink },
        'chapter-copy': { x: 10, y: 0, delay: 300, duration: 620 },
        node: { y: 4, duration: 720, clip: fromLeft, easing: ink },
        setting: { x: -9, y: 0, duration: 560, easing: ink },
        save: { x: -14, y: 0, duration: 690, easing: ink },
        affinity: { y: 10, duration: 720, clip: fromLeft, easing: ink },
        pause: { x: -12, y: 0, duration: 560, easing: ink },
        'choice-title': { y: 4, delay: 150 },
        choice: { x: -10, y: 0, clip: fromLeft, step: 88, easing: ink },
        qte: { y: 0, scale: .86, blur: 1, duration: 500, easing: ink },
        'result-title': { x: -8, y: 0, clip: fromLeft, duration: 950, easing: ink },
        'failure-title': { x: -8, y: 0, clip: fromLeft, duration: 870, easing: ink },
        'gameover-title': { x: -8, y: 0, clip: fromLeft, duration: 1000, easing: ink },
        suite: { x: -10, y: 0, clip: fromLeft, duration: 560, easing: ink },
      },
    },
    meinv: {
      chapter: { x: 0, y: -16, duration: 560, easing: ease },
      dialog: { easing: ease, surface: 245, enter: 580, spread: '4%' },
      notice: { x: 14, y: -4, scale: .96, duration: 460, easing: ease },
      choice: [
        { filter: 'brightness(.96)', scale: '.98' },
        { filter: 'brightness(1.36) drop-shadow(0 0 5px #f6a9d569)', scale: '1.013', offset: .55 },
        { filter: 'brightness(1.14)', scale: '1' },
      ],
      entry: {
        menu: { x: -16, y: 0, step: 52, blur: 2, duration: 450 },
        'home-start': { x: 24, y: 0, scale: .93, delay: 190, duration: 720 },
        'chapter-card': { y: 28, scale: .955, blur: 2, delay: 120, step: 72, duration: 610 },
        node: { y: 14, scale: .96, blur: 1, duration: 580 },
        setting: { y: 8, blur: 1, duration: 480 },
        save: { y: 14, scale: .97, duration: 630 },
        affinity: { y: 18, scale: .97, blur: 1, duration: 610 },
        pause: { y: 8, blur: 1, duration: 520 },
        'choice-title': { y: 8, blur: 2 },
        choice: { y: 14, scale: .96, blur: 1, step: 48, duration: 530 },
        qte: { y: 0, scale: .78, duration: 470, blur: 0 },
        'result-title': { x: 18, y: 0, blur: 2, duration: 720 },
        'failure-title': { x: 15, y: 0, blur: 2, duration: 690 },
        'gameover-title': { x: 16, y: 0, blur: 2, duration: 900 },
        suite: { y: 12, scale: .985, blur: 1, duration: 530 },
      },
    },
    zh: {
      chapter: { x: 13, y: 0, duration: 680, easing: silk },
      dialog: { easing: silk, surface: 255, enter: 590, spread: '15%' },
      notice: { x: 0, y: -12, scale: .97, duration: 560, easing: silk },
      choice: [
        { filter: 'brightness(1.06)', scale: '1' },
        { filter: 'brightness(1.25)', scale: '.978', offset: .47 },
        { filter: 'brightness(1.16)', scale: '1' },
      ],
      entry: {
        menu: { x: 0, y: -12, step: 75, easing: silk },
        'chapter-card': { x: -13, y: 0, delay: 160, step: 47, duration: 590, easing: silk },
        'chapter-copy': { y: 6, delay: 200, duration: 630, easing: silk },
        node: { y: 0, duration: 650, clip: fromCenter, easing: silk },
        setting: { y: -10, duration: 560, easing: silk },
        save: { y: -15, scale: .985, duration: 650, easing: silk },
        affinity: { y: -12, duration: 700, easing: silk },
        pause: { y: -12, duration: 580, easing: silk },
        'choice-title': { y: 0, clip: fromCenter, easing: silk },
        choice: { y: -12, scale: .98, step: 85, easing: silk },
        qte: { y: 0, scale: .88, blur: 0, duration: 590, easing: silk },
        'result-title': { y: -9, scale: 1.07, duration: 720, easing: silk },
        'failure-title': { y: 0, clip: fromCenter, duration: 1000, easing: silk },
        'gameover-title': { y: -18, scale: .97, duration: 910, easing: silk },
        suite: { y: -9, scale: .985, duration: 620, easing: silk },
      },
    },
  };

  const current = () => skins[document.documentElement.dataset.skin];
  const chapter = () => current()?.chapter ?? { x: 14, y: 0, duration: 620, easing: ease };
  const dialog = () => current()?.dialog ?? { easing: ease, surface: 280, enter: 700, spread: '4%' };
  const choice = () => current()?.choice ?? [{ background: '#e3e9d80d' }, { background: '#e3e9d826' }];

  function entry(group, index = 0, defaults = {}) {
    const { delay = 0, step = 0, ...pose } = { ...defaults, ...current()?.entry[group] };
    return { x: 0, y: 18, scale: 1, duration: 620, easing: ease, ...pose, delay: delay + index * step };
  }

  function frames(pose, unit = value => value) {
    const { x = 0, y = 0, scale = 1, blur = 0, clip } = pose;
    return [
      { opacity: 0, transform: `translate3d(${unit(x)}px,${unit(y)}px,0) scale(${scale})`, filter: `blur(${unit(blur)}px)`,
        ...(clip ? { clipPath: clip } : {}) },
      { opacity: 1, transform: 'none', filter: 'none', ...(clip ? { clipPath: 'inset(0)' } : {}) },
    ];
  }

  function notice() {
    return current()?.notice ?? { x: 12, y: 0, scale: 1, duration: 440, easing: ease };
  }

  function applyDialog(panel) {
    const visual = dialog();
    panel.style.setProperty('--dialog-reveal-duration', `${visual.enter}ms`);
    panel.style.setProperty('--dialog-reveal-ease', visual.easing);
    panel.style.setProperty('--dialog-reveal-spread', visual.spread);
  }

  window.YorollSkinMotion = Object.freeze({ chapter, dialog, choice, entry, frames, notice, applyDialog });
})();
