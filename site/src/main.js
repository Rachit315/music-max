import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import qrcode from 'qrcode-generator';

import { finishes } from './songs.js';
import { createWorld } from './world.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const compactQuery = matchMedia('(max-width: 820px), (max-aspect-ratio: 1/1)');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Getting the app ---------- */

const APK = import.meta.env.VITE_APK_URL || './MusicMax.apk';
const android = /android/i.test(navigator.userAgent);
const handheld = android || /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /mac/i.test(navigator.platform));
const dialog = $('#get');

async function openDialog(event) {
  event.preventDefault();
  dialog.showModal();
  if (handheld || $('#qr').firstChild) return;
  let url = location.origin + location.pathname;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    // A phone cannot open this computer's "localhost", so use its address on the Wi-Fi.
    const lan = await fetch('./lan.json').then((r) => r.json()).catch(() => null);
    if (lan?.url) url = lan.url;
    $('#get-note').textContent = 'Your phone needs to be on the same Wi-Fi as this computer.';
  }
  const code = qrcode(0, 'M');
  code.addData(url);
  code.make();
  $('#qr').innerHTML = code.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  $('#qr svg').setAttribute('aria-label', `QR code for ${url}`);
}

$$('a[href="./MusicMax.apk"]').forEach((link) => { link.href = APK; });
for (const link of $$('[data-get]')) {
  if (android) {
    link.setAttribute('download', 'MusicMax.apk');
    continue;
  }
  link.addEventListener('click', openDialog);
}
if (!android) {
  $$('[data-label]').forEach((label) => { label.textContent = handheld ? 'Made for Android' : 'Get it on your phone'; });
  $$('[data-short]').forEach((label) => { label.textContent = 'Get the app'; });
  if (!handheld) $('[data-step]').textContent = 'Scan the code with your Android phone and tap Download.';
}
if (handheld) {
  $('#get-title').textContent = 'Music Max is for Android';
  $('#get-text').textContent = 'Open this page on an Android phone to download it.';
  $('.card .plain').remove();
}
$('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

/* ---------- Disc finishes ---------- */

const metals = ['#8e8c90, #f4f2f4, #77757a, #f4f2f4, #8e8c90', '#ff8d8d, #ffe28a, #8df0c0, #8dbaff, #d59bff, #ff8d8d', '#0d4a7c, #6fd2ff, #0d4a7c, #2fb4f2, #0d4a7c', '#8a5a10, #ffe49a, #a8741c, #ffd873, #8a5a10', '#7a0b14, #ff7a6c, #7a0b14, #ff4636, #7a0b14', '#38208c, #c7b2ff, #38208c, #a98bff, #38208c'];
const swatches = finishes.map((finish, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('role', 'radio');
  button.setAttribute('aria-label', finish.name);
  button.title = finish.name;
  button.style.setProperty('--metal', `conic-gradient(${metals[index]})`);
  $('#finishes').append(button);
  return button;
});
function markFinish(index) {
  swatches.forEach((button, i) => {
    button.setAttribute('aria-checked', i === index);
    button.tabIndex = i === index ? 0 : -1;
  });
}
markFinish(finishes.length - 2);

/* ---------- The 3D page ---------- */

const sounds = {};
function sound(name) {
  sounds[name] ??= new Audio(`./sounds/${name}.mp3`);
  sounds[name].volume = 0.5;
  sounds[name].currentTime = 0;
  sounds[name].play().catch(() => {});
}

// Where the phone is when each section is in view. x and y are fractions of the screen from its
// centre, h is the phone's height as a fraction of the screen's. Each change of design happens while
// the phone's back is turned.
const TURN = still ? 0 : Math.PI * 2;
const wide = {
  top: { x: 0, y: -0.03, h: 0.83, rx: 0.05, ry: -0.3, rz: 0.055, design: 0, glow: 0.42, arc: 1, tiles: 0, disc: 0, tape: 0 },
  album: { x: 0.235, y: -0.01, h: 0.84, rx: 0.06, ry: -0.42, rz: 0.05, design: 0, glow: 1, arc: 0, tiles: 1, disc: 0, tape: 0 },
  disc: { x: -0.24, y: -0.01, h: 0.84, rx: 0.06, ry: TURN + 0.4, rz: -0.05, design: 1, glow: 0, arc: 0, tiles: 0, disc: 1, tape: 0 },
  tape: { x: 0.245, y: 0, h: 0.84, rx: 0.06, ry: TURN * 2 - 0.4, rz: 0.05, design: 2, glow: 0, arc: 0, tiles: 0, disc: 0, tape: 1 },
  controls: { x: 0, y: -0.25, h: 0.86, rx: 0, ry: TURN * 3, rz: 0, design: 3, glow: 0, arc: 0, tiles: 0, disc: 0, tape: 0 },
  setup: { x: 0.25, y: 0, h: 0.92, rx: 0.34, ry: TURN * 3 - 0.55, rz: 0.3, design: 3, glow: 0, arc: 0, tiles: 0, disc: 0, tape: 0 },
  footer: { x: 0.1, y: -0.66, h: 0.9, rx: 0.5, ry: TURN * 3 - 0.2, rz: 0.1, design: 3, glow: 0, arc: 0, tiles: 0, disc: 0, tape: 0 },
};
const upright = { x: 0, y: 0.13, h: 0.57 };
const tall = {
  top: { ...wide.top, y: -0.29, h: 0.74, ry: -0.28, rz: 0.05 },
  album: { ...wide.album, ...upright, ry: -0.3 },
  disc: { ...wide.disc, ...upright, x: -0.08, ry: TURN + 0.32 },
  tape: { ...wide.tape, ...upright, x: 0.08, ry: TURN * 2 - 0.32 },
  controls: { ...wide.controls, x: 0.1, y: 1.13, h: 0.57, ry: TURN * 2 - 0.1, design: 2 },
};

function reveal() {
  // Headlines rise line by line, once.
  for (const title of $$('.scene h2, .setup h2, .footer-line')) {
    SplitText.create(title, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'line',
      autoSplit: true,
      onSplit: (split) =>
        gsap.from(split.lines, {
          yPercent: 110,
          duration: 0.9,
          ease: 'expo.out',
          stagger: 0.07,
          // This one waits for the phone to pass.
          scrollTrigger: title.closest('.controls') && !compactQuery.matches ? { trigger: '#controls', start: 'top 22%', once: true } : { trigger: title, start: 'top 88%', once: true },
        }),
    });
  }
  for (const group of $$('.copy')) {
    gsap.from([...group.children].slice(1), { y: 22, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07, delay: 0.1, scrollTrigger: { trigger: group, start: 'top 80%', once: true } });
  }
  for (const item of $$('.paper li')) {
    gsap.from(item, { y: 22, autoAlpha: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: item, start: 'top 90%', once: true } });
  }
}

function direct(world) {
  const { pose, page } = world;
  const compact = compactQuery.matches;
  const poses = compact ? tall : wide;
  const vh = innerHeight;
  const topOf = (id) => $(`#${id}`).getBoundingClientRect().top + scrollY;
  const end = ScrollTrigger.maxScroll(window);
  const story = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { start: 0, end, scrub: still ? true : 0.7 } });
  Object.assign(pose, poses.top);
  // What came out of the phone goes back in before it turns, and the next thing waits until it has.
  const move = (to, at, length, ease = 'power2.inOut') => {
    const { tiles, disc, tape, ...rest } = to;
    story.to(pose, { ...rest, duration: length, ease }, at);
    for (const [name, value] of Object.entries({ tiles, disc, tape })) {
      story.to(pose, { [name]: value, duration: length * (value ? 0.42 : 0.3), ease: value ? 'power2.out' : 'power2.in' }, at + length * (value ? 0.58 : 0));
    }
  };
  for (const id of ['album', 'disc', 'tape']) move(poses[id], topOf(id) - vh * 0.95, vh * 0.95);
  const paper = topOf('controls');
  if (compact) {
    // Upright, the phone leaves with the page so the lists have the screen to themselves.
    move(poses.controls, paper - vh, vh, 'none');
  } else {
    move(poses.controls, paper - vh * 0.95, vh * 0.95);
    move(poses.setup, topOf('setup') - vh * 0.75, vh * 0.9);
    const footer = topOf('footer');
    move(poses.footer, footer - vh * 0.7, Math.min(vh * 1.05, end - footer + vh * 0.7), 'power1.in');
  }
  story.set({}, {}, end);

  // Each caption is gone before the phone crosses over it.
  const fades = $$('.copy').map((copy) =>
    gsap.fromTo(copy, { opacity: 1 }, {
      opacity: 0,
      ease: 'none',
      immediateRender: false,
      scrollTrigger: { trigger: copy.closest('.scene'), start: 'bottom 98%', end: 'bottom 62%', scrub: true },
    })
  );

  // The paper and the hill stay glued to the page, so they follow the scroll itself, unsmoothed.
  const footer = $('#footer');
  let footerTop = topOf('footer');
  let footerTall = footer.offsetHeight;
  let paperTop = paper;
  const nav = $('.nav');
  let before = scrollY;
  const follow = () => {
    // The bar steps aside on the way down and returns on the way up.
    if (Math.abs(scrollY - before) > 6 || scrollY < 80) {
      nav.classList.toggle('away', scrollY > before && scrollY > 80);
      before = scrollY;
    }
    page.paper = paperTop - scrollY;
    page.floor = footerTop + footerTall - scrollY;
    page.tall = footerTall;
    page.hill = gsap.utils.clamp(0, 1, (scrollY + vh - footerTop) / (footerTall * 0.92));
    nav.classList.toggle('on-paper', page.paper < 40);
  };
  follow();
  addEventListener('scroll', follow, { passive: true });
  return () => {
    story.scrollTrigger.kill();
    story.kill();
    for (const fade of fades) { fade.scrollTrigger.kill(); fade.kill(); }
    removeEventListener('scroll', follow);
  };
}

function rideTheHill(world) {
  // The letters sit on the hill: each one rises as the peak passes under it.
  const word = $('.wordmark');
  const split = SplitText.create(word, { type: 'chars', aria: 'none' });
  split.chars[5].style.marginLeft = '0.2em';
  let centres = [];
  const measure = () => {
    centres = split.chars.map((char) => (char.offsetLeft + char.offsetWidth / 2 + word.offsetLeft) / innerWidth);
  };
  measure();
  addEventListener('resize', measure);
  const heights = split.chars.map(() => 0);
  world.on('frame', (dt) => {
    if (world.page.hill < 0.2 || still) return;
    const hill = world.peak();
    const size = word.offsetHeight;
    split.chars.forEach((char, i) => {
      const x = centres[i] - hill.uPeak.value;
      const wave = hill.uRipple.value.y * 5 * Math.sin(Math.abs(x) * 26 - hill.uRipple.value.x * 9) * Math.exp(-Math.abs(x) * 2.6);
      const lift = (hill.uLift.value * 0.9 * Math.exp(-(x * x) / 0.03) + wave) * size;
      heights[i] += (lift - heights[i]) * (1 - Math.exp(-dt * 12));
      char.style.transform = `translate3d(0, ${(-heights[i]).toFixed(1)}px, 0)`;
    });
  });
}

function interact(world) {
  const { pointer, pose } = world;
  const plain = (event) => !event.target.closest('a, button, summary, dialog, .copy p, .paper p');
  let dragging = false;
  const overBar = (spot) => spot?.design === 0 && spot.x > 60 && spot.x < 336 && spot.y > 694 && spot.y < 728;

  function footerPointer(event) {
    const top = $('#footer').getBoundingClientRect().top;
    if (event.clientY < top) return;
    pointer.footer = event.clientX / innerWidth;
    pointer.lift = gsap.utils.clamp(0.25, 1, 1.15 - (event.clientY - top) / (innerHeight * 1.1));
  }

  addEventListener('pointermove', (event) => {
    footerPointer(event);
    if (event.pointerType !== 'mouse') return;
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = (event.clientY / innerHeight) * 2 - 1;
    const spot = plain(event) ? world.hit(event.clientX, event.clientY) : null;
    if (dragging && spot) world.seek((spot.x - 72) / 252);
    document.documentElement.style.cursor = spot && (spot.song !== undefined || spot.tape || action(spot) || overBar(spot)) ? 'pointer' : '';
  }, { passive: true });

  addEventListener('pointerdown', (event) => {
    footerPointer(event);
    if (!plain(event)) return;
    if (event.clientY > $('#footer').getBoundingClientRect().top) world.ripple();
    const spot = world.hit(event.clientX, event.clientY);
    if (!spot) return;
    if (spot.design === 0) world.screens.press(spot.x, spot.y, true);
    if (overBar(spot) && event.pointerType === 'mouse') {
      dragging = true;
      world.seek((spot.x - 72) / 252);
    }
  }, { passive: true });
  addEventListener('selectstart', (event) => { if (dragging) event.preventDefault(); });
  const release = () => {
    dragging = false;
    const press = world.screens.materials[0].uniforms.uPress.value;
    world.screens.press(press.x, press.y, false);
  };
  addEventListener('pointerup', release, { passive: true });
  addEventListener('pointercancel', release, { passive: true });

  /** The control under a point on the phone's screen. */
  function action(spot) {
    const row = [[694, 806, 96, 162, 236], [555, 622, 40, 147, 254], [690, 756, 161, 210, 270]][spot.design];
    if (!row || spot.y < row[0] || spot.y > row[1]) {
      if (spot.design === 1 && spot.y > 672 && spot.y < 791) return `queue${Math.min(Math.floor((spot.x - 26) / 72), 4)}`;
      return null;
    }
    const last = [310, 362, 325][spot.design];
    if (spot.x < row[2] || spot.x > last) return null;
    return spot.x < row[3] ? 'previous' : spot.x < row[4] ? 'toggle' : 'next';
  }

  addEventListener('click', (event) => {
    if (!plain(event)) return;
    const spot = world.hit(event.clientX, event.clientY);
    if (!spot) return;
    if (spot.song !== undefined) return world.play(spot.song, [201, 360]);
    if (spot.tape) { sound('change'); return world.next(); }
    if (overBar(spot)) return world.seek((spot.x - 72) / 252);
    const wanted = action(spot);
    if (!wanted) return;
    if (spot.design === 2) sound(wanted === 'toggle' ? 'key' : 'change');
    if (wanted === 'toggle') world.screens.toggle();
    else if (wanted.startsWith('queue')) { if (wanted !== 'queue0') world.play(world.screens.state.song + Number(wanted.at(-1))); }
    else world[wanted]([spot.x, spot.y]);
  });

  $('#next-song').addEventListener('click', () => world.next());
  $('#next-tape').addEventListener('click', () => { sound('change'); world.next(); });
  swatches.forEach((button, index) => {
    const choose = () => { world.screens.setFinish(index); markFinish(index); };
    button.addEventListener('click', choose);
    button.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = swatches[(index + step + swatches.length) % swatches.length];
      next.focus();
      next.click();
    });
  });
  const follow = () => markFinish(world.screens.finish());
  follow();
  world.on('song', follow);

  // Without a pointer the hill wanders on its own until it is touched.
  if (!matchMedia('(hover: hover)').matches && !still) {
    let touched = -99;
    addEventListener('pointerdown', () => { touched = performance.now() / 1000; }, { passive: true });
    world.on('frame', (dt, time) => {
      if (performance.now() / 1000 - touched < 3) return;
      pointer.footer = 0.5 + 0.38 * Math.sin(time * 0.5);
      pointer.lift = 0.7;
    });
  }
  return pose;
}

async function begin() {
  if (!still) {
    gsap.set('.hero h1 span, .hero-text, .hero-get', { autoAlpha: 0 });
  }
  const faces = ['500 20px "Neue Montreal"', '400 20px "Neue Montreal"', '20px Tanker', '20px Doto', '20px "Courier Prime"', '20px Audiowide'];
  const fonts = Promise.allSettled(faces.map((face) => document.fonts.load(face)));
  let world = null;
  try {
    await Promise.race([fonts, new Promise((done) => setTimeout(done, 2500))]);
    world = await createWorld($('#world'), { compact: compactQuery.matches, still });
    fonts.then(() => world.screens.redraw());
  } catch (error) {
    console.error(error);
    document.documentElement.classList.add('flat');
  }

  if (!still) {
    gsap.fromTo('.hero h1 span', { autoAlpha: 0, y: 44 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.12, delay: 0.15 });
    gsap.fromTo('.hero-text, .hero-get', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', delay: 0.45 });
    reveal();
  }
  if (!world) return;

  let undo = direct(world);
  let seenWidth = innerWidth;
  let timer = 0;
  addEventListener('resize', () => {
    // A phone's address bar changes only the height; that is not worth a new layout.
    if (innerWidth === seenWidth && compactQuery.matches) return;
    seenWidth = innerWidth;
    world.resize();
    clearTimeout(timer);
    timer = setTimeout(() => { undo(); undo = direct(world); ScrollTrigger.refresh(); }, 180);
  });
  // The page grows when the help opens.
  $('details').addEventListener('toggle', () => { undo(); undo = direct(world); ScrollTrigger.refresh(); });
  rideTheHill(world);
  interact(world);
  if (!still && scrollY < innerHeight * 0.5) {
    gsap.fromTo(world.pose, { rise: 1 }, { rise: 0, duration: 1.5, ease: 'expo.out' });
    gsap.delayedCall(0.75, () => world.entrance());
  }
  world.start();
  document.addEventListener('visibilitychange', () => (document.hidden ? world.stop() : world.start()));
  if (import.meta.env.DEV) window.world = world;
}

begin();
