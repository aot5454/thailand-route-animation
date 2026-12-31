(function () {
  'use strict';
  const { MODES, SPEEDS, distanceKm, layout, fit, allPoints, buildTimeline, toLngLat } = Engine;
  const $ = id => document.getElementById(id);
  const KEY = 'route-animation-thailand';
  const OLD_KEY = 'route-animation'; // worldwide version; read once, never changed
  // Ray casting. Holes count too, because every ring flips the answer.
  function inThailand({ lng, lat }) {
    let inside = false;
    for (const ring of THAILAND.coordinates.flat()) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[j];
        if ((y1 > lat) !== (y2 > lat) && lng < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) inside = !inside;
      }
    }
    return inside;
  }
  const COLORS = ['#b80f64', '#00717a', '#2457c5', '#a35c00', '#3b7a2a', '#6b3fa0', '#c62828', '#172430'];
  const COLOR_NAMES = ['Magenta', 'Teal', 'Blue', 'Ochre', 'Green', 'Violet', 'Red', 'Ink'];
  const CREDIT = '© OpenMapTiles © OpenStreetMap contributors';
  const SHAPES = { wide: [960, 540], tall: [540, 960], square: [540, 540] };
  const FPS = 30;
  const phone = matchMedia('(max-width: 760px) and (orientation: portrait), (max-width: 560px)'); // same as style.css

  // lucide, ISC licence
  const ICONS = {
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    train: '<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1"/><path d="m9 15-1-1"/><path d="m15 15 1-1"/><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z"/><path d="m8 19-2 3"/><path d="m16 19 2 3"/>',
    boat: '<path d="M12 2v2"/><path d="M12 9.189V13"/><path d="M19 12V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 19A11.6 11.6 0 0 0 21 13l-8.188-3.639a2 2 0 0 0-1.624 0L3 13.001a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 20c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
    walk: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0"/><path d="M16 17h4"/><path d="M4 13h4"/>',
    grip: '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  };
  // Static markup only. User text always goes through h(), which sets it as text.
  function icon(name) {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
    return t.content.firstChild;
  }
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v);
    }
    el.append(...kids);
    return el;
  }

  // ---- Data ----
  const newRoute = () => ({ name: `Route ${state.routes.length + 1}`, color: COLORS[state.routes.length % COLORS.length], stops: [] });
  const example = () => ({
    speed: 'normal', active: 0,
    routes: [
      { name: 'Bangkok to Pai', color: COLORS[0], stops: [
        { name: 'Bangkok', lng: 100.4935, lat: 13.7525, mode: 'car' },
        { name: 'Ayutthaya', lng: 100.5689, lat: 14.3532, mode: 'train' },
        { name: 'Sukhothai', lng: 99.823, lat: 17.0078, mode: 'car' },
        { name: 'Chiang Mai', lng: 98.9859, lat: 18.7883, mode: 'car' },
        { name: 'Pai', lng: 98.4405, lat: 19.3583, mode: 'car' }] },
      { name: 'Andaman islands', color: COLORS[1], stops: [
        { name: 'Phuket', lng: 98.3923, lat: 7.8804, mode: 'plane' },
        { name: 'Ko Phi Phi', lng: 98.7784, lat: 7.7407, mode: 'boat' },
        { name: 'Krabi', lng: 98.9063, lat: 8.0863, mode: 'boat' }] },
    ],
  });

  // Saved data may be old or hand edited, so keep only what the app can draw.
  function clean(d) {
    const routes = (Array.isArray(d && d.routes) ? d.routes : []).map(r => ({
      name: String(r.name || ''),
      color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : COLORS[0],
      stops: (Array.isArray(r.stops) ? r.stops : [])
        .filter(s => Number.isFinite(s.lng) && Number.isFinite(s.lat) && inThailand(s))
        .map(s => ({ name: String(s.name || ''), place: String(s.place || s.name || ''), lng: s.lng, lat: s.lat, mode: Object.hasOwn(MODES, s.mode) ? s.mode : 'plane' })),
    }));
    if (!routes.length) routes.push({ name: 'Route 1', color: COLORS[0], stops: [] });
    return { routes, active: routes[d && d.active] ? d.active : 0, speed: Object.hasOwn(SPEEDS, (d && d.speed) || '') ? d.speed : 'normal' };
  }
  let state;
  try { state = clean(JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY))); } catch { state = clean(null); }
  let saveFailed = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; } catch {
      if (!saveFailed) toast('This browser is not saving your routes. They will be lost when you close the page.');
      saveFailed = true;
    }
  }

  let laid, timeline;
  let time = null; // null means editing: every route is shown complete
  let playing = false;

  function rebuild() {
    laid = layout(state.routes, roadFor);
    const box = $('map');
    timeline = buildTimeline(state.routes, { w: box.clientWidth || 800, h: box.clientHeight || 600, speed: state.speed, roadFor });
  }

  // ---- Roads for car legs ----
  // shortcut: OSRM's public demo server, fine for personal use; host your own OSRM before giving this to many people.
  const roads = new Map(); // key -> { status: 'loading' | 'ok' | 'none' | 'error', points, km }
  const roadKey = (a, b) => `${a.lng},${a.lat};${b.lng},${b.lat}`;
  const roadFor = (a, b) => (roads.get(roadKey(a, b)) || {}).points;
  let roadWork = Promise.resolve();

  async function fetchRoad(key) {
    // force-cache: roads seen before come from the browser's cache on later visits.
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${key}?overview=full&geometries=geojson`,
      { cache: 'force-cache', signal: AbortSignal.timeout(20000) });
    if (!res.ok && res.status !== 400) throw new Error(`Road service answered ${res.status}`);
    const d = await res.json();
    // OSRM starts from the nearest road, however far. Over 5 km away means there is no road at this stop.
    if (d.code !== 'Ok' || d.waypoints.some(p => p.distance > 5000)) return { status: 'none' };
    return { status: 'ok', points: d.routes[0].geometry.coordinates, km: d.routes[0].distance / 1000 };
  }
  function findRoads() {
    const keys = [];
    for (const r of state.routes) {
      r.stops.forEach((s, i) => {
        if (!i || s.mode !== 'car') return;
        const key = roadKey(r.stops[i - 1], s), had = roads.get(key);
        if (had && had.status !== 'error') return;
        roads.set(key, { status: 'loading' });
        keys.push(key);
      });
    }
    if (!keys.length) return;
    // One request at a time, to stay polite to a free server.
    roadWork = roadWork.then(async () => {
      for (const key of keys) {
        try { roads.set(key, await fetchRoad(key)); } catch (e) {
          console.warn(e);
          for (const k of keys) if (roads.get(k).status === 'loading') roads.set(k, { status: 'error' });
          toast('Roads could not load, so car legs show as curves. Reload the page to try again.');
        }
        rebuild(); showDistances(); renderPlayer(); repaint();
        if (roads.get(key).status === 'error') break;
      }
    });
  }
  const legKm = (from, s) => (s.mode === 'car' && (roads.get(roadKey(from, s)) || {}).km) || distanceKm(from, s);
  // Only routes that play count, so a route with one stop is left out.
  function getTotals(routes) {
    const played = routes.filter(r => r.stops.length > 1);
    return { routes: played.length, km: played.reduce((sum, r) => r.stops.slice(1).reduce((n, s, i) => n + legKm(r.stops[i], s), sum), 0) };
  }
  function distanceText(from, s) {
    const road = s.mode === 'car' ? roads.get(roadKey(from, s)) : null;
    if (road && road.status === 'loading') return 'Finding road';
    const km = `${Math.round(legKm(from, s)).toLocaleString('en')} km`;
    return road && road.status === 'none' ? `No road, ${km}` : km;
  }
  function showDistances() {
    const { stops } = state.routes[state.active];
    document.querySelectorAll('.km').forEach((el, i) => { el.textContent = distanceText(stops[i], stops[i + 1]); });
  }

  // Call after any change to routes.
  function changed({ panel = true } = {}) {
    time = null; playing = false;
    findRoads(); rebuild(); save();
    if (panel) renderPanel();
    showDistances(); renderPlayer(); syncRail(); repaint();
    if (mapReady) hideMapNames(map);
  }

  let toastTimer;
  function toast(text, undo) {
    const el = $('toast');
    el.firstElementChild.textContent = text;
    el.lastElementChild.hidden = !undo;
    el.lastElementChild.onclick = () => { el.hidden = true; undo(); };
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 7000);
  }
  function removeWithUndo(label, remove) {
    const before = JSON.stringify(state);
    remove(); changed();
    toast(`Removed ${label}`, () => { state = JSON.parse(before); changed(); });
  }

  // ---- Panel ----
  function renderPanel(focusSearch) {
    $('routes').replaceChildren(...state.routes.map((r, ri) => (ri === state.active ? activeRoute(r, ri) : closedRoute(r, ri))));
    if (focusSearch) {
      const input = document.querySelector('.search input');
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'nearest' });
    }
  }
  const swatch = r => h('input', {
    type: 'color', className: 'swatch', value: r.color, 'aria-label': `Color of ${r.name || 'route'}`,
    oninput(e) {
      setColor(r, e.target.value, e.target.closest('.route'));
    },
  });
  function setColor(r, color, el) {
    r.color = color;
    el.style.setProperty('--route', color);
    el.querySelector('.swatch').value = color;
    el.querySelectorAll('.color').forEach(b => b.setAttribute('aria-pressed', String(b.value === color)));
    save(); repaint();
  }
  const colorRow = r => h('div', { className: 'colors', role: 'group', 'aria-label': 'Route color' },
    ...COLORS.map((c, i) => {
      const b = h('button', { type: 'button', className: 'color', value: c, title: COLOR_NAMES[i], 'aria-label': COLOR_NAMES[i],
        'aria-pressed': String(c === r.color), onclick: e => setColor(r, c, e.target.closest('.route')) });
      b.style.background = c;
      return b;
    }),
    h('button', { type: 'button', className: 'link', onclick: e => e.target.closest('.route').querySelector('.swatch').click() }, 'More'));
  function setActive(ri) { state.active = ri; save(); renderPanel(); syncRail(); }

  function closedRoute(r, ri) {
    const n = r.stops.length;
    const about = n > 1 ? `${r.stops[0].name || 'Unnamed'} to ${r.stops[n - 1].name || 'Unnamed'}, ${n} stops` : n ? '1 stop' : 'No stops yet';
    return h('section', { className: 'route' }, h('div', { className: 'route-head' }, swatch(r),
      h('button', { type: 'button', className: 'route-open', 'aria-expanded': 'false', onclick() { time = null; playing = false; setActive(ri); renderPlayer(); repaint(); fitTo([laid[ri]]); } },
        h('b', null, r.name || 'Unnamed route'), h('span', null, about)), ...routeGrip(r, ri)));
  }

  // The copy opens right below, in an unused color so it can be told apart on the map.
  function duplicateRoute(ri) {
    const before = JSON.stringify(state), copy = structuredClone(state.routes[ri]);
    copy.name = `${(copy.name || 'Route').slice(0, 55)} copy`;
    copy.color = COLORS.find(c => !state.routes.some(r => r.color === c)) || COLORS[(COLORS.indexOf(copy.color) + 1) % COLORS.length];
    state.routes.splice(ri + 1, 0, copy);
    state.active = ri + 1;
    changed();
    document.querySelector('.route.active').scrollIntoView({ block: 'nearest' });
    toast(`Added ${copy.name}`, () => { state = JSON.parse(before); changed(); });
  }

  // Routes play from the top of the list down, so moving one changes when it plays.
  function moveRoute(from, to) {
    const active = state.routes[state.active];
    state.routes.splice(to, 0, ...state.routes.splice(from, 1));
    state.active = state.routes.indexOf(active);
    changed();
  }
  const routeGrip = (r, ri) => (state.routes.length < 2 ? [] : [grip(`route ${r.name || ''}`, ri, state.routes.length, moveRoute,
    () => [...$('routes').children], '.route-head .grip')]);

  function activeRoute(r, ri) {
    const list = h('ol', { className: 'stops' }, ...r.stops.map((s, i) => stopRow(r, s, i)));
    const el = h('section', { className: 'route active' },
      h('div', { className: 'route-head' }, swatch(r),
        h('input', { className: 'name', value: r.name, placeholder: 'Route name', 'aria-label': 'Route name', maxLength: 60,
          oninput(e) { r.name = e.target.value; save(); repaint(); } }),
        h('button', { type: 'button', className: 'icon-btn', title: 'Duplicate route', 'aria-label': `Duplicate ${r.name || 'route'}`,
          onclick: () => duplicateRoute(ri) }, icon('copy')),
        h('button', { type: 'button', className: 'icon-btn', title: 'Delete route', 'aria-label': `Delete ${r.name || 'route'}`,
          onclick() {
            removeWithUndo(r.name || 'route', () => {
              state.routes.splice(ri, 1);
              state = clean({ ...state, active: Math.max(0, ri - 1) });
            });
          } }, icon('trash')), ...routeGrip(r, ri)),
      colorRow(r), list, searchBox(r));
    el.style.setProperty('--route', r.color);
    if (!r.stops.length) {
      const note = h('p', { className: 'note' }, 'Search for your first stop, or click the map.');
      if (state.routes.every(x => !x.stops.length)) {
        note.append(' ', h('button', { type: 'button', className: 'link', onclick() { state = clean(example()); changed(); fitTo(laid); } }, 'Load an example'));
      }
      el.append(note);
    }
    return el;
  }

  function stopRow(r, s, i) {
    const li = h('li', { className: 'stop' });
    if (i) {
      const from = r.stops[i - 1];
      li.append(
        h('div', { className: 'rail' }, h('i')),
        h('div', { className: 'leg' },
          h('span', { className: 'leg-icon' }, icon(s.mode)),
          h('select', { 'aria-label': `Transport to ${s.name || 'stop'}`, onchange(e) {
            s.mode = e.target.value;
            e.target.previousSibling.replaceChildren(icon(s.mode));
            changed({ panel: false });
          } }, ...Object.entries(MODES).map(([k, m]) => h('option', { value: k, selected: k === s.mode }, m.label))),
          h('span', { className: 'km' }, distanceText(from, s))));
    }
    li.append(h('div', { className: 'stop-row' },
      h('span', { className: 'dot' }),
      h('input', { className: 'name', value: s.name, placeholder: 'Stop name', 'aria-label': `Name of stop ${i + 1}`, maxLength: 60,
        oninput(e) { s.name = e.target.value; s.auto = false; save(); repaint(); } }),
      h('button', { type: 'button', className: 'icon-btn', title: 'Remove stop', 'aria-label': `Remove ${s.name || 'stop'}`,
        onclick() { removeWithUndo(s.name || 'stop', () => r.stops.splice(i, 1)); } }, icon('x')),
      grip(s.name || 'stop', i, r.stops.length, (from, to) => move(r, from, to), () => [...li.parentElement.children], '.stops .grip')));
    return li;
  }

  // The handle that reorders a list, by dragging or with the arrow keys.
  const grip = (name, i, count, commit, rows, selector) => h('button', {
    type: 'button', className: 'icon-btn grip', title: 'Drag to reorder', 'aria-label': `Move ${name}. Use the up and down arrow keys`,
    onpointerdown: e => startDrag(e, rows(), i, commit),
    onkeydown(e) {
      const to = i + ({ ArrowUp: -1, ArrowDown: 1 }[e.key] || 0);
      if (to === i || to < 0 || to >= count) return;
      e.preventDefault();
      commit(i, to);
      document.querySelectorAll(selector)[to].focus();
    } }, icon('grip'));

  function move(r, from, to) {
    r.stops.splice(to, 0, ...r.stops.splice(from, 1));
    changed();
  }
  function startDrag(e, rows, from, commit) {
    if (e.button) return;
    const handle = e.currentTarget, row = rows[from], y0 = e.clientY;
    let to = from;
    handle.setPointerCapture(e.pointerId);
    const onMove = ev => {
      row.classList.add('dragging');
      row.style.transform = `translateY(${ev.clientY - y0}px)`;
      to = rows.filter((x, i) => {
        if (i === from) return false;
        const b = (x.querySelector('.stop-row') && x.matches('.stop') ? x.lastElementChild : x).getBoundingClientRect();
        return ev.clientY > b.top + b.height / 2;
      }).length;
      rows.forEach((x, i) => {
        x.classList.toggle('drop', to !== from && i === to);
        x.classList.toggle('before', to < from);
        x.classList.toggle('after', to > from);
      });
    };
    const stop = keep => {
      handle.removeEventListener('pointermove', onMove);
      handle.onpointerup = handle.onpointercancel = null;
      row.style.transform = '';
      rows.forEach(x => x.classList.remove('dragging', 'drop'));
      if (keep && to !== from) commit(from, to);
    };
    handle.addEventListener('pointermove', onMove);
    handle.onpointerup = () => stop(true);
    handle.onpointercancel = () => stop(false);
  }

  // ---- Place search ----
  const placeName = p => p.name || p.street || p.city || p.country || 'Unnamed place';
  const placeArea = p => [...new Set([p.city, p.state, p.country])].filter(x => x && x !== p.name).join(', ');
  async function photon(path, params, signal) {
    const res = await fetch(`https://photon.komoot.io/${path}?${new URLSearchParams({ lang: 'en', ...params })}`, { signal });
    if (!res.ok) throw new Error(`Search answered ${res.status}`);
    return (await res.json()).features || [];
  }

  function searchBox(r) {
    const list = h('ul', { className: 'results', id: 'results', role: 'listbox', 'aria-label': 'Places', hidden: true });
    const note = h('p', { className: 'note', role: 'status', hidden: true });
    let places = [], pick = 0, timer, abort;
    const say = text => { note.textContent = text; note.hidden = !text; };
    const show = () => {
      list.hidden = !places.length;
      input.setAttribute('aria-expanded', String(!!places.length));
      list.replaceChildren(...places.map((f, i) => h('li', {
        id: `place-${i}`, role: 'option', 'aria-selected': String(i === pick),
        onpointerdown: e => e.preventDefault(), onclick: () => choose(i),
        onpointerenter: () => mark(i),
      }, placeName(f.properties), h('small', null, placeArea(f.properties)))));
      if (places.length) { mark(pick); list.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
    };
    const mark = i => {
      pick = i;
      [...list.children].forEach((x, k) => x.setAttribute('aria-selected', String(k === i)));
      input.setAttribute('aria-activedescendant', `place-${i}`);
    };
    const choose = i => {
      const [lng, lat] = places[i].geometry.coordinates;
      const name = placeName(places[i].properties);
      addStop(r, { name, place: name, lng, lat });
      renderPanel(!phone.matches); // on a phone, close the keyboard and show the stop on the map
      fitTo([laid[state.active]]);
    };
    const run = async () => {
      const q = input.value.trim();
      if (abort) abort.abort();
      if (q.length < 2) { places = []; say(''); show(); return; }
      const mine = abort = new AbortController();
      try {
        const found = await photon('api/', { q, limit: 20, bbox: '97.3,5.6,105.7,20.5' }, mine.signal);
        if (mine !== abort) return;
        places = found.filter(f => inThailand({ lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })).slice(0, 6); pick = 0;
        say(places.length ? '' : `No place in Thailand found for "${q}". Check the spelling, or click the map.`);
        show();
      } catch (e) {
        if (e.name === 'AbortError') return;
        places = []; show();
        say('Search is not reachable. Check your connection, or click the map to add a stop.');
      }
    };
    const input = h('input', {
      type: 'text', role: 'combobox', placeholder: 'Add a stop in Thailand', autocomplete: 'off',
      'aria-label': 'Add a stop', 'aria-controls': 'results', 'aria-expanded': 'false', 'aria-autocomplete': 'list',
      onfocus() { if (phone.matches) requestAnimationFrame(() => input.parentElement.scrollIntoView({ block: 'start' })); },
      oninput() { clearTimeout(timer); timer = setTimeout(run, 250); },
      onkeydown(e) {
        if (e.isComposing) return;
        if (e.key === 'Escape') { places = []; show(); }
        if (!places.length) return;
        if (e.key === 'Enter') { e.preventDefault(); choose(pick); }
        if (e.key === 'ArrowDown') { e.preventDefault(); mark((pick + 1) % places.length); }
        if (e.key === 'ArrowUp') { e.preventDefault(); mark((pick + places.length - 1) % places.length); }
      },
    });
    return h('div', null, h('div', { className: 'search' }, icon('search'), input,
      h('button', { type: 'button', className: 'btn done', onclick: () => input.blur() }, 'Done')), list, note);
  }

  function addStop(r, stop) {
    const prev = r.stops[r.stops.length - 1];
    r.stops.push({ mode: prev && r.stops.length > 1 ? prev.mode : 'car', ...stop });
    changed();
  }

  // ---- Map ----
  const overlay = $('overlay');
  let map, mapReady = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const repaint = () => map && map.triggerRepaint();

  async function loadStyle() {
    const res = await fetch('https://tiles.openfreemap.org/styles/positron');
    if (!res.ok) throw new Error(`Map style answered ${res.status}`);
    const style = await res.json();
    const land = '#f1f3ef', water = '#c3d9e4';
    for (const l of style.layers) {
      l.paint = l.paint || {};
      if (l.id === 'background') l.paint['background-color'] = land;
      if (l.id === 'water') l.paint['fill-color'] = water;
      if (l.id === 'waterway') l.paint['line-color'] = water;
      if (l.id === 'park') l.paint['fill-color'] = '#e2eadf';
      if (l.type !== 'symbol') continue;
      if (/name/.test(JSON.stringify((l.layout || {})['text-field'] || ''))) {
        l.layout['text-field'] = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
      }
      if (l['source-layer'] === 'place') l.filter = l.filter ? ['all', l.filter, ['within', THAILAND]] : ['within', THAILAND];
      l.paint['text-color'] = /water/.test(l.id) ? '#50788d' : '#6d7a86';
    }
    // Fade the neighbours into the sea color, so only Thailand stands out.
    const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    const top = style.layers.findLastIndex(l => l.type !== 'symbol') + 1;
    style.sources.outside = { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, ...THAILAND.coordinates.map(p => p[0])] } } };
    style.layers.splice(top, 0, { id: 'outside', type: 'fill', source: 'outside', paint: { 'fill-color': water, 'fill-opacity': 0.8, 'fill-antialias': false } });
    return style;
  }

  // A stop has its own name plate, so drop the map's label for that place (by its original name, even if renamed).
  function hideMapNames(m) {
    const names = [...new Set(state.routes.flatMap(r => r.stops.map(s => s.place)).filter(Boolean))];
    for (const l of exportStyle.layers) {
      if (l['source-layer'] !== 'place') continue;
      const other = ['!', ['in', ['coalesce', ['get', 'name:en'], ['get', 'name']], ['literal', names]]];
      m.setFilter(l.id, l.filter ? ['all', l.filter, other] : other);
    }
  }

  function paintOverlay() {
    const w = map.getContainer().clientWidth, hh = map.getContainer().clientHeight, dpr = devicePixelRatio || 1;
    if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(hh * dpr)) {
      overlay.width = Math.round(w * dpr); overlay.height = Math.round(hh * dpr);
    }
    const ctx = overlay.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hh);
    drawScene(ctx, map, w, hh, state.routes, laid, time === null ? null : timeline.at(time), getTotals(state.routes));
  }
  const view = cam => ({ center: toLngLat(cam), zoom: cam.zoom });

  function fitTo(parts) {
    const pts = allPoints(parts);
    if (!map || !pts.length) return;
    const cam = fit(pts, map.getContainer().clientWidth, map.getContainer().clientHeight);
    if (pts.length === 1) cam.zoom = 8;
    map.easeTo({ ...view(cam), duration: reduced.matches ? 0 : 700 });
  }

  async function startMap() {
    let style;
    try {
      style = await loadStyle();
      map = new maplibregl.Map({
        container: 'map', style: structuredClone(style), center: [101.3, 13.2], zoom: 4.8, maxBounds: [[75, -8], [127, 33]],
        dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: false },
      });
    } catch (e) {
      console.error(e);
      $('map-error').textContent = 'The map could not load. Check your connection, then reload the page.';
      $('map-error').hidden = false;
      return;
    }
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('render', paintOverlay);
    map.on('resize', () => { rebuild(); renderPlayer(); });
    map.on('dragstart', pause);
    map.on('click', onMapClick);
    map.on('mousedown', startStopDrag);
    map.on('touchstart', startStopDrag);
    map.on('mousemove', e => map.getCanvas().classList.toggle('over-stop', time === null && !!stopAt(e.point)));
    exportStyle = style;
    map.on('load', () => { mapReady = true; hideMapNames(map); });
    fitTo(laid);
    renderPlayer();
  }

  // The stop nearest to a screen point, if any is close enough to grab. The open route wins ties.
  function stopAt(point, reach = matchMedia('(pointer: coarse)').matches ? 24 : 14) {
    let best = null, least = reach;
    state.routes.forEach((r, ri) => r.stops.forEach(s => {
      const p = map.project(s), d = Math.hypot(p.x - point.x, p.y - point.y) - (ri === state.active ? 0.5 : 0);
      if (d < least) { least = d; best = s; }
    }));
    return best;
  }

  function startStopDrag(e) {
    const s = time === null && !(e.originalEvent.button > 0) && !(e.points && e.points.length > 1) && stopAt(e.point);
    if (!s) return;
    e.preventDefault(); // keeps the map still
    const touch = e.type === 'touchstart', moveEvent = touch ? 'touchmove' : 'mousemove';
    const before = JSON.stringify(state), home = { lng: s.lng, lat: s.lat }, start = e.point;
    let moved = false;
    const onMove = ev => {
      if (!moved && ev.point.dist(start) < 4) return;
      moved = true;
      const at = ev.lngLat.wrap();
      s.lng = at.lng; s.lat = at.lat;
      rebuild(); repaint();
    };
    const drop = ev => {
      map.off(moveEvent, onMove);
      for (const type of ['mouseup', 'touchend', 'touchcancel', 'blur']) window.removeEventListener(type, drop);
      if (!moved) return;
      const inside = inThailand(s);
      if (ev.type === 'touchcancel' || ev.type === 'blur' || !inside) {
        Object.assign(s, home);
        rebuild(); repaint();
        if (!inside) toast('Stops must stay inside Thailand, so this one went back.');
        return;
      }
      const old = s.name;
      // A name the person typed stays. A name that came from the map follows the new spot.
      if (s.name === s.place) { s.auto = true; nameFromMap(s); }
      changed();
      toast(`Moved ${old || 'stop'}`, () => { state = JSON.parse(before); changed(); });
    };
    map.on(moveEvent, onMove);
    for (const type of ['mouseup', 'touchend', 'touchcancel', 'blur']) window.addEventListener(type, drop);
  }

  async function onMapClick(e) {
    if (stopAt(e.point)) return;
    const { lng, lat } = e.lngLat.wrap();
    if (!inThailand({ lng, lat })) { toast('That spot is outside Thailand. Click inside the highlighted area.'); return; }
    const r = state.routes[state.active];
    addStop(r, { name: `Stop ${r.stops.length + 1}`, lng, lat });
    const stop = r.stops[r.stops.length - 1];
    stop.auto = true;
    nameFromMap(stop);
  }

  async function nameFromMap(stop) {
    const { lng, lat } = stop;
    try {
      const f = (await photon('reverse', { lon: lng, lat, radius: 30, limit: 10, ...(map.getZoom() < 10 && { layer: 'city' }) })).find(x => x.properties.countrycode === 'TH');
      // Leave the name alone if the person typed their own, or removed the stop, while we were asking.
      if (!f || !stop.auto || stop.lng !== lng || stop.lat !== lat || !state.routes.some(x => x.stops.includes(stop))) return;
      stop.name = stop.place = f.properties.name || f.properties.city || stop.name;
      save(); hideMapNames(map); repaint();
      const field = document.querySelectorAll('.stop .name')[state.routes[state.active].stops.indexOf(stop)];
      if (field) field.value = stop.name;
    } catch { /* the numbered name stays and can be edited */ }
  }

  // ---- Playback ----
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let playIcon;
  function renderPlayer() {
    const ready = !!(timeline && map);
    const label = playing ? 'Pause' : 'Play';
    if (playIcon !== label) { playIcon = label; $('play').replaceChildren(icon(label.toLowerCase()), label); }
    $('play').disabled = $('scrub').disabled = !ready;
    $('open-export').disabled = !(timeline && exportStyle);
    $('speed').value = state.speed;
    $('scrub').max = timeline ? timeline.duration : 1;
    $('scrub').value = time || 0;
    $('clock').textContent = timeline ? `${mmss(time || 0)} / ${mmss(timeline.duration)}` : 'Add two stops to play';
  }
  function syncRail() {
    const f = time === null ? null : timeline.at(time);
    if (f && f.ri !== state.active) { state.active = f.ri; renderPanel(); }
    const done = f ? f.progress[state.active] : Infinity;
    document.querySelectorAll('.stop').forEach((el, i) => el.style.setProperty('--p', Math.min(1, Math.max(0, done - i + 1))));
  }
  function seek(t) {
    time = Math.min(t, timeline.duration);
    map.jumpTo(view(timeline.at(time).cam));
    repaint(); renderPlayer(); syncRail();
  }
  function pause() { playing = false; renderPlayer(); }
  function play() {
    playing = true;
    let last = null;
    if (time === null || time >= timeline.duration) time = 0;
    const tick = now => {
      if (!playing) return;
      // Cap the step so a stalled or hidden tab resumes where it stopped.
      const next = time + (last === null ? 0 : Math.min((now - last) / 1000, 0.1));
      last = now;
      seek(next);
      if (next >= timeline.duration) { playing = false; time = null; renderPlayer(); syncRail(); repaint(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    renderPlayer();
  }

  // ---- Video ----
  let exportStyle, job = null;
  const dialog = $('export');

  // Draws every frame in turn and waits for its map tiles, so a slow computer or network cannot cause dropped frames.
  async function renderVideo(shape, signal) {
    const [w, hh] = SHAPES[shape], ratio = 2;
    const canvas = $('export-canvas');
    canvas.width = w * ratio; canvas.height = hh * ratio;
    const ctx = canvas.getContext('2d');
    const routes = structuredClone(state.routes);
    const box = h('div', { className: 'export-map', 'aria-hidden': 'true', inert: true });
    box.style.width = `${w}px`; box.style.height = `${hh}px`;
    document.body.append(box);
    const stopped = new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));
    stopped.catch(() => {});
    let m, output;
    try {
      $('export-status').textContent = 'Finding roads';
      await Promise.race([roadWork, stopped]);
      $('export-status').textContent = 'Loading the map';
      const tl = buildTimeline(routes, { w, h: hh, speed: state.speed, roadFor }), totals = getTotals(routes);
      const codec = await Mediabunny.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width: canvas.width, height: canvas.height, bitrate: 12e6 });
      if (!codec) throw new Error('No video encoder');
      m = new maplibregl.Map({
        container: box, style: structuredClone(exportStyle), ...view(tl.at(0).cam), pixelRatio: ratio,
        interactive: false, attributionControl: false, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
      });
      await Promise.race([m.once('load'), stopped]);
      hideMapNames(m);
      output = new Mediabunny.Output({ format: new Mediabunny.Mp4OutputFormat(), target: new Mediabunny.BufferTarget() });
      const source = new Mediabunny.CanvasSource(canvas, { codec, bitrate: 12e6 });
      output.addVideoTrack(source, { frameRate: FPS });
      await output.start();
      const settle = () => new Promise(done => {
        let timer;
        const finish = () => { clearTimeout(timer); m.off('idle', finish); done(); };
        // A tile that never arrives must not hang the video. Hidden tabs do not draw, so wait for those.
        const check = () => (document.hidden ? (timer = setTimeout(check, 1000)) : finish());
        timer = setTimeout(check, 10000);
        m.once('idle', finish);
        m.triggerRepaint();
      });
      await Promise.race([document.fonts.load('600 15px Overpass'), stopped]);
      const total = Math.ceil(tl.duration * FPS);
      let shown = null;
      for (let i = 0; i < total; i++) {
        const f = tl.at(i / FPS);
        const cam = `${f.cam.x},${f.cam.y},${f.cam.zoom}`;
        if (cam !== shown) {
          m.jumpTo(view(f.cam));
          await Promise.race([settle(), stopped]);
          shown = cam;
        }
        signal.throwIfAborted();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(m.getCanvas(), 0, 0, canvas.width, canvas.height);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        drawScene(ctx, m, w, hh, routes, tl.laid, f, totals, CREDIT);
        await source.add(i / FPS, 1 / FPS);
        $('export-progress').value = (i + 1) / total;
        $('export-status').textContent = `${Math.floor((i + 1) / total * 100)}% done. Keep this tab open and visible.`;
      }
      await output.finalize();
      return new Blob([output.target.buffer], { type: 'video/mp4' });
    } catch (e) {
      if (output && output.state === 'started') await output.cancel().catch(() => {});
      throw e;
    } finally {
      if (m) m.remove();
      box.remove();
    }
  }

  function showExport(working, note = '') {
    $('export-form').hidden = working;
    $('export-work').hidden = !working;
    $('export-note').textContent = note;
  }
  $('open-export').onclick = () => {
    pause();
    const can = 'VideoEncoder' in window;
    showExport(false, can ? `${mmss(timeline.duration)} long, MP4, ${FPS} frames per second. Every route plays in order.`
      : 'This browser cannot make videos. Open this page in a current version of Chrome or Edge.');
    $('export-form').querySelector('[type=submit]').disabled = !can;
    dialog.showModal();
  };
  $('export-form').onsubmit = async e => {
    e.preventDefault();
    const mine = job = new AbortController();
    $('export-progress').value = 0;
    $('export-status').textContent = 'Loading the map';
    showExport(true);
    try {
      const blob = await renderVideo(new FormData(e.target).get('shape'), mine.signal);
      const url = URL.createObjectURL(blob);
      const file = `${(state.routes[0].name.trim() || 'routes').replace(/[\\/:*?"<>|]+/g, ' ')}.mp4`;
      h('a', { href: url, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      job = null;
      dialog.close();
      toast(`Saved ${file} to your downloads`);
    } catch (err) {
      if (mine.signal.aborted) return;
      console.error(err);
      job = null;
      showExport(false, 'The video could not be made. Check your connection and try again, or try the square shape.');
    }
  };
  dialog.addEventListener('close', () => { if (job) job.abort(); job = null; });
  dialog.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => dialog.close(); });

  // ---- Start ----
  // Enter finishes a name, which also closes a phone's keyboard.
  $('routes').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('.name')) e.target.blur(); });
  $('add-route').append(icon('plus'), 'Add route');
  $('add-route').onclick = () => { state.routes.push(newRoute()); state.active = state.routes.length - 1; changed(); renderPanel(true); };
  $('open-export').append(icon('download'), 'Save video');
  $('play').onclick = () => (playing ? pause() : play());
  $('scrub').oninput = e => { playing = false; seek(Number(e.target.value)); };
  $('speed').onchange = e => {
    // Keep the same place in the animation at the new pace.
    const part = time === null ? null : time / timeline.duration;
    state.speed = e.target.value;
    rebuild(); save();
    if (part !== null) seek(part * timeline.duration); else renderPlayer();
  };
  findRoads(); rebuild(); renderPanel(); renderPlayer(); startMap();
  document.fonts.load('600 15px Overpass').then(repaint);
})();
