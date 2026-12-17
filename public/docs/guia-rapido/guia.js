// Crops each screenshot and places its markers on the real elements, from img/<lang>/coords.js (window.COORDS,
// element boxes in 1366x768 image pixels). Markup:
//   <div class="shot" data-img="emprestar" data-crop="x,y,w,h">
//     <i class="mk" data-k="registrar" data-at="left">5</i>   at: left (default), right, top, center
//     <i class="ring" data-k="registrar"></i>
(() => {
  const lang = document.documentElement.lang.toLowerCase().startsWith('pt') ? 'pt' : 'en';
  const coords = window.COORDS || {};

  function montar(box) {
    const [cx, cy, cw, ch] = box.dataset.crop.split(',').map(Number);
    const s = box.clientWidth / cw;
    box.style.height = `${ch * s}px`;
    let img = box.querySelector('img');
    if (!img) {
      // The image is clipped by its own wrapper so markers may hang past the shot's edge.
      const clip = document.createElement('div');
      clip.className = 'clip';
      img = new Image();
      img.alt = box.dataset.alt || '';
      img.src = `img/${lang}/${box.dataset.img}.png`;
      clip.append(img);
      box.prepend(clip);
    }
    Object.assign(img.style, { width: `${1366 * s}px`, left: `${-cx * s}px`, top: `${-cy * s}px` });
    const caixa = (el) => (coords[box.dataset.img] || {})[el.dataset.k];
    box.querySelectorAll('.mk').forEach((m) => {
      const r = caixa(m);
      if (!r) { m.hidden = true; return; }
      const [x, y, w, h] = r;
      const at = m.dataset.at || 'left';
      // Beside the element, not on it, so the marker never hides its text; at most half past the crop's edge.
      const fora = 17;
      let left = ((at === 'right' ? x + w : at === 'left' ? x : x + w / 2) - cx) * s;
      let top = ((at === 'top' ? y : y + h / 2) - cy) * s;
      if (at === 'left') left -= fora;
      if (at === 'right') left += fora;
      if (at === 'top') top -= fora;
      const lim = (v, max) => Math.min(Math.max(v, 0), max);
      Object.assign(m.style, { left: `${lim(left, box.clientWidth)}px`, top: `${lim(top, ch * s)}px` });
    });
    box.querySelectorAll('.ring').forEach((el) => {
      const r = caixa(el);
      if (!r) { el.hidden = true; return; }
      const [x, y, w, h] = r;
      Object.assign(el.style, { left: `${(x - cx) * s - 4}px`, top: `${(y - cy) * s - 4}px`, width: `${w * s + 8}px`, height: `${h * s + 8}px` });
    });
  }

  // Phones show each matrix row as a block: every cell repeats its role header (CSS ::before).
  document.querySelectorAll('.matrix').forEach((t) => {
    const papeis = [...t.tHead.rows[0].cells].map((c) => c.textContent);
    [...t.tBodies[0].rows].forEach((r) => [...r.cells].forEach((c, i) => { c.dataset.l = papeis[i]; }));
  });

  const tudo = () => document.querySelectorAll('.shot').forEach(montar);
  tudo();
  addEventListener('resize', tudo);
  matchMedia('print').addEventListener('change', tudo);

  // Without the icon font (e.g. opened from another host) the ligature names would show as words.
  document.fonts.load('16px "Material Symbols Outlined"', 'home')
    .then((faces) => { if (!faces.length) document.documentElement.classList.add('sem-icones'); })
    .catch(() => document.documentElement.classList.add('sem-icones'));
})();
