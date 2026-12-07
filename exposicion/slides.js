import { encodeQr } from '../src/ui/qr.js';

const deck = document.querySelector('.deck');
const slides = Array.from(deck.querySelectorAll('section.slide'));
const progress = document.querySelector('#progress');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const counter = document.querySelector('#counter');
const fullscreen = document.querySelector('#fullscreen');
const panel = document.querySelector('#panel');
const panelBody = document.querySelector('#panel-body');
const panelTitle = document.querySelector('#panel-title');
const questions = document.querySelector('#questions');
const video = document.querySelector('#descent');
const total = slides.reduce((sum, slide) => sum + Number(slide.dataset.seconds), 0);
const titleOf = (slide) => slide.querySelector('h1, h2').textContent;
const time = (seconds) => new Intl.NumberFormat('es', { minimumIntegerDigits: 2 }).format(Math.floor(seconds / 60)) + ':' + String(seconds % 60).padStart(2, '0');

let current = -1;
let trigger;
let demos;

function go(index, updateHistory = true, focus = false) {
  if (index < 0 || index >= slides.length || current === index) return;
  const slide = slides[index];
  deck.dataset.direction = index < current ? 'back' : 'forward';
  video.pause();
  slides.forEach((item, position) => {
    item.hidden = position !== index;
    item.classList.toggle('is-active', position === index);
  });
  current = index;
  deck.scrollTop = 0;
  previous.disabled = current === 0;
  next.disabled = current === slides.length - 1;
  progress.max = slides.length;
  progress.value = current + 1;
  counter.textContent = (current + 1) + ' / ' + slides.length;
  if (updateHistory) history.pushState(null, '', '#' + slide.id);
  if (focus) {
    const heading = slide.querySelector('h1, h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  if (slide.querySelector('[data-demo]')) {
    demos ??= import('./demos.js');
    demos.then(({ openDemo }) => openDemo(slides[current]));
  }
}

function button(label, dataKey, key) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.dataset[dataKey] = key;
  return node;
}

function openPanel(mode) {
  const slide = slides[current];
  if (!panel.open) trigger = document.activeElement;
  panelBody.replaceChildren();
  if (mode === 'preview') {
    panelTitle.textContent = 'El descenso';
    const clip = video.cloneNode(true);
    clip.removeAttribute('id');
    panelBody.append(clip);
  } else if (mode === 'notes') {
    panelTitle.textContent = 'Guion';
    const heading = document.createElement('h3');
    heading.textContent = titleOf(slide) + ' · ' + time(Number(slide.dataset.seconds));
    panelBody.append(heading, slide.querySelector('.notes').content.cloneNode(true));
    const links = document.createElement('div');
    links.className = 'demo-tools';
    links.append(button('Guion completo', 'panel', 'all'), button('Preguntas', 'panel', 'questions'));
    panelBody.append(links);
  } else if (mode === 'questions') {
    panelTitle.textContent = 'Preguntas';
    panelBody.append(questions.content.cloneNode(true));
  } else if (mode === 'all') {
    panelTitle.textContent = 'Guion completo';
    for (const item of slides) {
      const part = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = titleOf(item) + ' · ' + time(Number(item.dataset.seconds));
      part.open = item === slide;
      part.append(summary, item.querySelector('.notes').content.cloneNode(true));
      panelBody.append(part);
    }
  } else {
    panelTitle.textContent = 'Índice';
    const duration = document.createElement('p');
    duration.textContent = time(total) + ' de exposición + ' + time(Number(questions.dataset.seconds)) + ' de preguntas';
    const list = document.createElement('ol');
    list.className = 'panel-links';
    let elapsed = 0;
    for (const item of slides) {
      const row = document.createElement('li');
      const link = button(titleOf(item), 'go', item.id);
      const timestamp = document.createElement('span');
      timestamp.className = 'panel-time';
      timestamp.textContent = time(elapsed);
      if (item === slide) link.setAttribute('aria-current', 'step');
      elapsed += Number(item.dataset.seconds);
      link.append(timestamp);
      row.append(link);
      list.append(row);
    }
    panelBody.append(duration, list);
  }
  if (!panel.open) panel.showModal();
  else panel.querySelector('form button').focus();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

function syncHash() {
  const id = location.hash.slice(1);
  const index = id ? slides.findIndex((slide) => slide.id === id) : 0;
  if (index >= 0 || current === -1) go(Math.max(index, 0), false);
}

function renderGameLink() {
  const link = document.querySelector('#game-link');
  const url = new URL(link.href);
  link.querySelector('span').textContent = url.host + url.pathname;
  const { size, modules } = encodeQr(url.href);
  const margin = 4;
  const canvas = link.querySelector('canvas');
  canvas.width = canvas.height = size + margin * 2;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#151a28';
  modules.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) context.fillRect(x + margin, y + margin, 1, 1);
  }));
}

function compare() {
  const range = document.querySelector('#compare-range');
  document.querySelector('#comparison').style.setProperty('--split', range.value + '%');
}

document.documentElement.classList.add('js');
fullscreen.hidden = !document.fullscreenEnabled;
syncHash();
renderGameLink();
compare();
document.querySelector('#compare-range').addEventListener('input', compare);
window.addEventListener('hashchange', syncHash);
previous.addEventListener('click', () => go(current - 1, true, true));
next.addEventListener('click', () => go(current + 1, true, true));
fullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  fullscreen.setAttribute('aria-pressed', Boolean(document.fullscreenElement));
});
document.addEventListener('click', (event) => {
  const control = event.target.closest('[data-panel], [data-go]');
  if (!control) return;
  if (control.dataset.panel) openPanel(control.dataset.panel);
  else {
    panel.close();
    go(slides.findIndex((slide) => slide.id === control.dataset.go), true, true);
  }
});
panel.addEventListener('close', () => {
  panelBody.querySelector('video')?.pause();
  if (trigger?.isConnected && !trigger.closest('[hidden]')) trigger.focus();
});
document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || panel.open) return;
  if (event.target.closest?.('input, select, textarea, video, summary, [contenteditable]')) return;
  const actions = {
    ArrowRight: () => go(current + 1, true, true),
    PageDown: () => go(current + 1, true, true),
    ArrowLeft: () => go(current - 1, true, true),
    PageUp: () => go(current - 1, true, true),
    Home: () => go(0, true, true),
    End: () => go(slides.length - 1, true, true),
    g: () => openPanel('notes'),
    p: () => openPanel('questions'),
    f: toggleFullscreen,
  };
  if (actions[event.key]) {
    event.preventDefault();
    actions[event.key]();
  }
});
