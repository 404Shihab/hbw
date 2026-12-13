(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = ['#ff7eb6', '#ffd1e6', '#5bb8ff', '#cfe8ff', '#1f4fa8', '#ff4f9a'];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* ---------- Confetti ---------- */
  const canvas = $('#confetti');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, parts = [], raf = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function burst(x, y, count = 100) {
    const n = reduceMotion ? 20 : count;
    for (let i = 0; i < n; i++) {
      parts.push({
        x, y,
        vx: rand(-6, 6), vy: rand(-13, -3),
        s: rand(6, 11), r: rand(0, 6.28), vr: rand(-0.3, 0.3),
        c: pick(COLORS), round: Math.random() < 0.3, life: 1
      });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    parts = parts.filter((p) => p.life > 0 && p.y < H + 30);
    for (const p of parts) {
      p.vy += 0.24; p.vx *= 0.99;
      p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 0.006;
      ctx.save();
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 6.28); ctx.fill(); }
      else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, W, H);
  }

  const center = (el) => {
    const b = el.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  };

  /* ---------- Balloons and petals ---------- */
  const balloonWrap = $('#balloons');
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('div');
    b.className = 'balloon';
    b.style.setProperty('--x', rand(2, 88).toFixed(1) + '%');
    b.style.setProperty('--s', rand(46, 74).toFixed(0) + 'px');
    b.style.setProperty('--c', COLORS[i % COLORS.length]);
    b.style.setProperty('--d', rand(11, 18).toFixed(1) + 's');
    b.style.setProperty('--dl', (-rand(0, 12)).toFixed(1) + 's');
    b.addEventListener('click', () => {
      const [x, y] = center(b);
      burst(x, y, 40);
      b.classList.add('pop');
      setTimeout(() => b.classList.remove('pop'), 3500);
    });
    balloonWrap.appendChild(b);
  }
  // Balloons sit under the text, so let taps reach them
  balloonWrap.style.pointerEvents = 'none';
  $$('.balloon').forEach((b) => (b.style.pointerEvents = 'auto'));

  if (!reduceMotion) {
    const petals = $('#petals');
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('i');
      p.className = 'petal';
      p.style.left = rand(0, 100) + '%';
      p.style.animationDuration = rand(9, 16) + 's';
      p.style.animationDelay = -rand(0, 14) + 's';
      petals.appendChild(p);
    }
  }

  /* ---------- Music ---------- */
  // Option A: put your own file at assets/music.mp3 and it will be used.
  // Option B: if that file is missing, a soft music-box melody is generated in the browser.
  const musicBtn = $('#musicBtn');
  let musicOn = false, fileAudio = null, fileFailed = false;
  let ac = null, loopTimer = 0;

  const F = { G2: 98, F2: 87.31, C3: 130.81, E3: 164.81, G3: 196, B2: 123.47, D3: 146.83, F3: 174.61, A3: 220,
    G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
  const MELODY = [
    ['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
    ['G4', .75], ['G4', .25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
    ['G4', .75], ['G4', .25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 1],
    ['F5', .75], ['F5', .25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 2]
  ];
  const CHORDS = [['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'], ['G2', 'B2', 'D3'], ['C3', 'E3', 'G3'],
    ['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'], ['F2', 'A3', 'C3'], ['C3', 'E3', 'G3']];
  const BEAT = 0.8;

  function synthLoop() {
    if (!ac) return;
    const t0 = ac.currentTime + 0.1;
    let t = t0;
    for (const [note, beats] of MELODY) {
      const dur = beats * BEAT;
      [[1, 'triangle', 0.16], [2, 'sine', 0.04]].forEach(([mult, type, vol]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = F[note] * mult;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.7);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur * 1.8);
      });
      t += dur;
    }
    CHORDS.forEach((chord, i) => {
      const s = t0 + i * 3 * BEAT;
      chord.forEach((n) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = F[n];
        g.gain.setValueAtTime(0.0001, s);
        g.gain.linearRampToValueAtTime(0.05, s + 0.5);
        g.gain.linearRampToValueAtTime(0.0001, s + 3 * BEAT + 0.4);
        o.connect(g); g.connect(master); o.start(s); o.stop(s + 3 * BEAT + 0.5);
      });
    });
    loopTimer = setTimeout(synthLoop, (t - ac.currentTime + 1.5) * 1000);
  }

  let master = null;
  function startSynth() {
    if (ac) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = 0.55;
    const delay = ac.createDelay(1), fb = ac.createGain(), tone = ac.createBiquadFilter();
    delay.delayTime.value = 0.36; fb.gain.value = 0.38;
    tone.type = 'lowpass'; tone.frequency.value = 2600;
    master.connect(ac.destination);
    master.connect(delay); delay.connect(tone); tone.connect(fb); fb.connect(delay); tone.connect(ac.destination);
    if (ac.state === 'suspended') ac.resume();
    synthLoop();
  }
  function stopSynth() {
    clearTimeout(loopTimer);
    if (ac) { ac.close(); ac = null; master = null; }
  }

  function startMusic() {
    musicOn = true;
    updateMusicBtn();
    if (!fileFailed) {
      fileAudio = fileAudio || new Audio('assets/music.mp3');
      fileAudio.loop = true;
      fileAudio.volume = 0.5;
      const fallback = () => { fileFailed = true; if (musicOn) startSynth(); };
      fileAudio.addEventListener('error', fallback, { once: true });
      const p = fileAudio.play();
      if (p && p.catch) p.catch(fallback);
    } else {
      startSynth();
    }
  }
  function stopMusic() {
    musicOn = false;
    updateMusicBtn();
    if (fileAudio) fileAudio.pause();
    stopSynth();
  }
  function updateMusicBtn() {
    musicBtn.classList.toggle('off', !musicOn);
    musicBtn.setAttribute('aria-pressed', String(musicOn));
  }
  musicBtn.classList.add('off');
  musicBtn.addEventListener('click', () => (musicOn ? stopMusic() : startMusic()));

  /* ---------- Intro ---------- */
  $('#openBtn').addEventListener('click', () => {
    startMusic();
    $('#intro').classList.add('gone');
    document.body.classList.remove('locked');
    document.body.classList.add('opened');
    setTimeout(() => burst(window.innerWidth / 2, window.innerHeight * 0.45, 140), 500);
  });

  /* ---------- Bouquet and heart ---------- */
  const bouquet = $('#bouquet');
  bouquet.addEventListener('click', () => {
    const [x, y] = center(bouquet);
    burst(x, y - 40, 120);
    const hint = bouquet.parentElement.querySelector('.hint');
    hint.textContent = '💐 These flowers are for you!';
  });
  $('#bigHeart').addEventListener('click', (e) => {
    const [x, y] = center(e.currentTarget);
    burst(x, y, 160);
  });

  /* ---------- Cake ---------- */
  const cake = $('#cakeSvg'), cakeHint = $('#cakeHint');
  cake.addEventListener('click', () => {
    const out = cake.classList.toggle('out');
    if (out) {
      const [x, y] = center(cake);
      burst(x, y - 40, 150);
      cakeHint.textContent = '🎉 Your wish is on its way! Tap to relight';
    } else {
      cakeHint.textContent = '👆 Tap the candles to blow them out';
    }
  });

  /* ---------- Typewriter message ---------- */
  const typed = $('#typed'), readBtn = $('#readBtn'), readHint = $('#readHint');
  const split = 'Segmenter' in Intl
    ? (s) => Array.from(new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(s), (x) => x.segment)
    : (s) => Array.from(s);
  const fullText = $$('#msgSource p').map((p) => p.textContent.trim()).join('\n\n');
  let typing = false, typeTimer = 0;

  function finishTyping() {
    clearTimeout(typeTimer);
    typing = false;
    typed.textContent = fullText;
    typed.classList.remove('typing');
    readBtn.textContent = 'Read again 💙';
    readBtn.style.display = '';
    readHint.classList.remove('show');
  }
  function startTyping() {
    const chars = split(fullText);
    let i = 0;
    typing = true;
    typed.textContent = '';
    typed.classList.add('typing');
    readBtn.style.display = 'none';
    readHint.classList.add('show');
    const step = () => {
      if (!typing) return;
      i += 1;
      typed.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) return finishTyping();
      typeTimer = setTimeout(step, 42);
    };
    step();
  }
  readBtn.addEventListener('click', startTyping);
  $('#note').addEventListener('click', () => { if (typing) finishTyping(); });

  /* ---------- Flip cards ---------- */
  $$('.flip').forEach((c) => c.addEventListener('click', () => c.classList.toggle('on')));

  /* ---------- Photos: show a placeholder if a file is missing ---------- */
  $$('.ph img').forEach((img) => {
    const mark = () => img.parentElement.classList.add('missing');
    img.addEventListener('error', mark);
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) img.addEventListener('load', () => {});
  });

  /* ---------- Scroll reveal ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.2 });
    $$('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 2) * 0.12 + 's'; io.observe(el); });
  } else {
    $$('.reveal').forEach((el) => el.classList.add('in'));
  }
})();
