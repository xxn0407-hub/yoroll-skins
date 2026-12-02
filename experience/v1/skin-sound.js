(function () {
  'use strict';

  const sampleRate = 24000;

  // Relative strength and decay of each partial give the two palettes different resonances.
  const palettes = {
    minsu: {
      fundamental: 196,
      partials: [[1, 1, 1.35], [2, .31, 4.6], [3, .1, 8.4], [4.05, .035, 11]],
      texture: .005,
    },
    meinv: {
      fundamental: 246.94,
      partials: [[1, 1, 1.05], [2, .16, 2.7], [2.73, .12, 5.8], [4, .07, 9]],
      texture: .002,
    },
    zh: {
      fundamental: 164.81,
      partials: [[1, 1, .86], [1.51, .21, 2.9], [2.42, .13, 5.6], [3.31, .04, 8.7]],
      texture: .0018,
    },
  };

  // Duration, attack, level and pitches in semitones. Notes in a cue resonate together.
  const cues = {
    hover: [.47, .04, .14, [0]],
    locked: [.52, .045, .12, [-12]],
    click: [.31, .023, .24, [5]],
    back: [.58, .045, .16, [-7]],
    select: [.55, .035, .19, [2]],
    chapter: [1.64, .105, .25, [0, 12]],
    transition: [1.02, .16, .20, [-2, 5]],
    open: [.86, .08, .23, [3, 10]],
    confirm: [.82, .04, .26, [5, 12]],
    success: [3.7, .21, .43, [0, 7, 12, 16]],
    death: [2.35, .10, .30, [-19, -12], true],
    gameover: [2.9, .19, .31, [-17, -10, -5]],
    'game-start': [1.24, .11, .21, [-2, 5]],
    'game-focus': [.42, .042, .13, [0]],
    'game-tap': [.24, .017, .21, [7]],
    'game-hold': [.76, .14, .16, [0]],
    'game-release': [.55, .04, .20, [2]],
    'game-swipe': [.58, .09, .20, [3, 10]],
    'game-trace': [.59, .09, .16, [-2]],
    'game-reveal': [1.22, .10, .27, [5, 12]],
    'game-item': [.8, .05, .23, [7, 12]],
    'game-combine': [1.34, .08, .27, [0, 7, 12]],
    'game-place': [.29, .024, .20, [-2]],
    'game-turn': [.43, .035, .20, [2]],
    'game-invalid': [.60, .07, .14, [-12]],
    'game-rhythm-hit': [.34, .02, .23, [7]],
    'game-rhythm-miss': [.39, .055, .16, [-7]],
    'game-success': [2.1, .12, .31, [0, 7, 16]],
    'game-failure': [1.42, .12, .21, [-12, -5]],
    opening: [10, .45, .51, [-12, 0, 7, 16]],
    'image-audio': [12, .45, .22, [-12, -5, 7]],
  };

  const decoded = new WeakMap();
  const mediaUrls = new Map();
  const currentSkin = () => document.documentElement.dataset.skin || 'nocturne';

  function render(skin, name) {
    const palette = palettes[skin];
    const cue = cues[name];
    if (!palette || !cue) return null;

    const [seconds, attack, level, notes, fracture] = cue;
    const samples = new Float32Array(Math.round(seconds * sampleRate));
    const waves = notes.flatMap((note, index) => {
      const frequency = palette.fundamental * 2 ** (note / 12);
      return palette.partials.map(([ratio, strength, decay]) => {
        const step = 2 * Math.PI * frequency * ratio / sampleRate;
        return {
          stepSin: Math.sin(step),
          stepCos: Math.cos(step),
          sine: 0,
          cosine: 1,
          level: strength * (index === 0 ? .68 : .32 / (notes.length - 1)),
          damping: Math.exp(-decay / (samples.length - 1)),
        };
      });
    });

    let seed = 1717;
    let filteredNoise = 0;
    for (let index = 0; index < samples.length; index++) {
      const time = index / sampleRate;
      const progress = index / (samples.length - 1);
      let tone = 0;
      for (const wave of waves) {
        tone += wave.sine * wave.level;
        const sine = wave.sine * wave.stepCos + wave.cosine * wave.stepSin;
        wave.cosine = wave.cosine * wave.stepCos - wave.sine * wave.stepSin;
        wave.sine = sine;
        wave.level *= wave.damping;
      }

      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      filteredNoise += .19 * (seed / 2147483648 - 1 - filteredNoise);
      const onset = time >= attack ? 1 : Math.sin(time / attack * Math.PI / 2) ** 2;
      const tail = (1 - progress) ** 2 * (1 - .3 * progress);
      const tear = fracture ? .09 * Math.max(
        0, 1 - Math.abs(time - .14) / .028, 1 - Math.abs(time - .241) / .02, 1 - Math.abs(time - .326) / .035,
      ) : 0;
      samples[index] = (tone * level + filteredNoise * (palette.texture + tear)) * onset * tail;
    }
    return samples;
  }

  function hasCue(name, skin = currentSkin()) {
    return Object.hasOwn(palettes, skin) && Object.hasOwn(cues, name);
  }

  function buffer(context, name) {
    const skin = currentSkin();
    if (!hasCue(name, skin)) return null;
    if (!decoded.has(context)) decoded.set(context, new Map());
    const bank = decoded.get(context);
    const key = skin + ':' + name;
    if (bank.has(key)) return bank.get(key);

    const samples = render(skin, name);
    const sound = context.createBuffer(1, samples.length, sampleRate);
    sound.copyToChannel(samples, 0);
    bank.set(key, sound);
    return sound;
  }

  // The image-only playtest scene uses its audio as a seekable, 12-second timeline.
  function imageAudio() {
    const skin = currentSkin();
    if (!hasCue('image-audio', skin)) return null;
    if (mediaUrls.has(skin)) return mediaUrls.get(skin);

    const samples = render(skin, 'image-audio');
    const bytes = new ArrayBuffer(44 + samples.length * 2);
    const wave = new DataView(bytes);
    function tag(offset, text) {
      for (let i = 0; i < text.length; i++) wave.setUint8(offset + i, text.charCodeAt(i));
    }
    tag(0, 'RIFF');
    wave.setUint32(4, bytes.byteLength - 8, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    wave.setUint32(16, 16, true);
    wave.setUint16(20, 1, true);
    wave.setUint16(22, 1, true);
    wave.setUint32(24, sampleRate, true);
    wave.setUint32(28, sampleRate * 2, true);
    wave.setUint16(32, 2, true);
    wave.setUint16(34, 16, true);
    tag(36, 'data');
    wave.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) wave.setInt16(44 + i * 2, Math.round(samples[i] * 32767), true);

    const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
    mediaUrls.set(skin, url);
    return url;
  }

  window.YorollSkinSound = Object.freeze({ hasCue, buffer, imageAudio });
})();
