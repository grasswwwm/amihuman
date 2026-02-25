const FOLDER = 'uncanny valley/';
const TOTAL  = 32;

let imgs          = [];
let loaded        = 0;
let ready         = false;
let layerCount    = 1;
let currentLayers = []; // {img, alpha, dx, dy} — used for canvas export

/* ── Image loading ── */

function loadAll() {
  for (let i = 1; i <= TOTAL; i++) {
    const im = new Image();
    im.onload = im.onerror = () => {
      loaded++;
      if (loaded === TOTAL) onReady();
    };
    im.src = `${FOLDER}${i}.png`;
    imgs.push(im);
  }
}

function onReady() {
  ready = true;
  const valid = imgs.filter(im => im.complete && im.naturalWidth > 0);
  const loadingEl = document.getElementById('loading-msg');

  if (valid.length === 0) {
    loadingEl.textContent = 'DATASET UNAVAILABLE.';
    return;
  }

  loadingEl.style.display = 'none';
  build(layerCount);
}

/* ── Composite generation ── */

function pick(n) {
  const valid = imgs.filter(im => im.complete && im.naturalWidth > 0);
  return [...valid]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(n, valid.length));
}

function build(n) {
  layerCount    = n;
  currentLayers = [];
  const stack   = document.getElementById('layers');
  stack.innerHTML = '';

  pick(n).forEach((imgRef, i) => {
    const el = new Image();
    el.src = imgRef.src;

    const alpha = i === 0
      ? 0.72 + Math.random() * 0.22
      : 0.18 + Math.random() * 0.38;
    el.style.opacity = alpha;

    const spread = i === 0 ? 3 : 7;
    const dx = (Math.random() - 0.5) * spread;
    const dy = (Math.random() - 0.5) * (spread * 0.6);
    el.style.transform = `translate(${dx}px, ${dy}px)`;

    stack.appendChild(el);
    currentLayers.push({ img: imgRef, alpha, dx, dy });
  });

  document.getElementById('fx-scan').style.top =
    (18 + Math.random() * 64) + '%';
}

/* ── Save as PNG ── */
// Requires the page to be served via a local server (not file://)
// so images share the same origin and canvas pixel access is allowed.

function saveImage() {
  const btn = document.getElementById('btn-save');
  btn.textContent = 'SAVING…';
  btn.disabled    = true;

  try {
    const container = document.getElementById('composite');
    const w = container.offsetWidth;
    const h = container.offsetHeight;

    const canvas = document.createElement('canvas');
    canvas.width  = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    for (const layer of currentLayers) {
      const img = layer.img;
      const iw  = img.naturalWidth;
      const ih  = img.naturalHeight;
      if (!iw || !ih) continue;

      // Replicate object-fit: contain; object-position: center center
      const scale = Math.min(w / iw, h / ih);
      const sw = iw * scale;
      const sh = ih * scale;
      const sx = (w - sw) / 2 + layer.dx;
      const sy = (h - sh) / 2 + layer.dy;

      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.drawImage(img, sx, sy, sw, sh);
      ctx.restore();
    }

    // Convert to grayscale
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = gray;
    }
    ctx.putImageData(imageData, 0, 0);

    const link    = document.createElement('a');
    link.download = 'human?.png';
    link.href     = canvas.toDataURL('image/png');
    link.click();

    btn.textContent = 'DOWNLOADED';
    setTimeout(() => { btn.textContent = 'DOWNLOAD'; btn.disabled = false; }, 1800);
  } catch (e) {
    console.error('Save failed:', e);
    btn.textContent = 'ERROR';
    setTimeout(() => { btn.textContent = 'DOWNLOAD'; btn.disabled = false; }, 2000);
  }
}

/* ── Init ── */

document.addEventListener('DOMContentLoaded', () => {
  loadAll();

  const slider = document.getElementById('slider');
  slider.addEventListener('input', () => {
    const v = +slider.value;
    if (ready) {
      build(v);
      document.querySelectorAll('#choices input').forEach(cb => { cb.checked = false; });
    }
  });

  const boxes = document.querySelectorAll('#choices input[type="checkbox"]');
  boxes.forEach(cb => {
    cb.addEventListener('change', () => {
      if (!cb.checked) return;
      boxes.forEach(other => { if (other !== cb) other.checked = false; });
      setTimeout(() => {
        build(layerCount);
        boxes.forEach(other => { other.checked = false; });
      }, 1200);
    });
  });
});
