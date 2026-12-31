// The cover: a still map image with a real trip drawn over it by the app's own drawing code.
(function () {
  'use strict';
  const { toMerc, toLngLat, buildTimeline } = Engine;
  // How landing/map.webp was rendered.
  const IMAGE = { ...toMerc(95, 15), zoom: 5, w: 2640, h: 2000 };
  const NW = toMerc(97.34, 20.47), SE = toMerc(105.64, 5.61);
  const trip = [
    { name: '', color: '#b80f64', stops: [
      { name: 'Bangkok', lng: 100.4935, lat: 13.7525, mode: 'car' },
      { name: 'Ayutthaya', lng: 100.5689, lat: 14.3532, mode: 'train' },
      { name: 'Sukhothai', lng: 99.823, lat: 17.0078, mode: 'car' },
      { name: 'Chiang Mai', lng: 98.9859, lat: 18.7883, mode: 'car' },
      { name: 'Pai', lng: 98.4405, lat: 19.3583, mode: 'car' }] },
    { name: '', color: '#00717a', stops: [
      { name: 'Phuket', lng: 98.3923, lat: 7.8804, mode: 'plane' },
      { name: 'Ko Phi Phi', lng: 98.7784, lat: 7.7407, mode: 'boat' },
      { name: 'Krabi', lng: 98.9063, lat: 8.0863, mode: 'boat' }] },
  ];
  const roadFor = (a, b) => COVER_ROADS[`${a.lng},${a.lat};${b.lng},${b.lat}`];
  const timeline = buildTimeline(trip, { w: 960, h: 540, roadFor });

  const canvas = document.getElementById('cover-map'), toggle = document.getElementById('cover-toggle');
  const ctx = canvas.getContext('2d');
  const image = new Image();
  let time = 0, playing = false, visible = true;

  function paint() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    // Where Thailand sits: right of the words, or under them on a phone.
    const text = document.querySelector('.cover-text');
    const box = w <= 760 && h > 520
      ? { x: 24, y: text.offsetTop + text.offsetHeight + 24, r: w - 24, b: h - 32 }
      : { x: w * 0.54, y: h * 0.05, r: w * 0.97, b: h * 0.95 };
    const world = Math.min((box.r - box.x) / (SE.x - NW.x), (box.b - box.y) / (SE.y - NW.y));
    const eye = {
      x: (NW.x + SE.x) / 2 + (w / 2 - (box.x + box.r) / 2) / world,
      y: (NW.y + SE.y) / 2 + (h / 2 - (box.y + box.b) / 2) / world,
    };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#c3d9e4';
    ctx.fillRect(0, 0, w, h);
    const s = world / (512 * 2 ** IMAGE.zoom);
    if (image.naturalWidth) {
      ctx.drawImage(image, w / 2 + (IMAGE.x - eye.x) * world - IMAGE.w * s / 2, h / 2 + (IMAGE.y - eye.y) * world - IMAGE.h * s / 2, IMAGE.w * s, IMAGE.h * s);
    }
    const still = { getCenter: () => toLngLat(eye), getZoom: () => Math.log2(world / 512) };
    drawScene(ctx, still, w, h, trip, timeline.laid, { ...timeline.at(time), ending: true, totals: 0 });
  }

  const label = () => { toggle.textContent = playing ? 'Pause' : time >= timeline.duration ? 'Play again' : 'Play'; };
  function play() {
    if (time >= timeline.duration) time = 0;
    playing = true;
    label();
    let last = null;
    requestAnimationFrame(function tick(now) {
      if (!playing) return;
      if (visible) time = Math.min(timeline.duration, time + (last === null ? 0 : Math.min((now - last) / 1000, 0.1)));
      last = now;
      if (visible) paint();
      if (time >= timeline.duration) { playing = false; label(); return; }
      requestAnimationFrame(tick);
    });
  }
  toggle.onclick = () => { if (playing) { playing = false; label(); } else play(); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  new ResizeObserver(paint).observe(canvas);
  document.fonts.load('600 15px Overpass').then(paint);

  image.onload = paint;
  image.src = 'landing/map.webp';
  toggle.hidden = false;
  // People who ask for less motion get the finished map and can still press the button.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { time = timeline.duration; label(); } else play();
})();
