// Pure geometry and timeline. No DOM, so it also runs under `node --test`.
// Positions are web mercator with the world 1 unit wide; x may leave 0..1 when a trip crosses the date line.
(function (root) {
  'use strict';

  const MODES = {
    plane: { label: 'Plane', bend: 0.18 },
    car: { label: 'Car', bend: 0.05 },
    train: { label: 'Train', bend: 0.05 },
    boat: { label: 'Boat', bend: 0.12 },
    walk: { label: 'Walk', bend: 0.03 },
  };
  const SPEEDS = { slow: 1.6, normal: 1, fast: 0.6, fastest: 0.3 };
  const STEPS = 72;
  const START_HOLD = 0.4;
  const OUTRO = 2.4;
  const END_HOLD = 3;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  // Even speed, with a soft start over the first `a` of the time and a soft stop over the last `b`.
  function pace(t, a, b) {
    const v = 1 / (1 - a / 2 - b / 2);
    if (t < a) return v * t * t / (2 * a);
    if (t > 1 - b) return 1 - v * (1 - t) ** 2 / (2 * b);
    return v * (t - a / 2);
  }
  const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

  function toMerc(lng, lat) {
    const s = Math.sin(clamp(lat, -85, 85) * Math.PI / 180);
    return { x: lng / 360 + 0.5, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
  }
  function toLngLat(p) {
    return { lng: (p.x - 0.5) * 360, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * p.y))) * 180 / Math.PI };
  }
  function distanceKm(a, b) {
    const r = Math.PI / 180;
    const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function makeLeg(a, b, stop) {
    const mode = MODES[stop.mode] ? stop.mode : 'plane';
    const dx = b.x - a.x, dy = b.y - a.y;
    // Bend sideways from the straight line, always toward the nearer pole, as real long routes look on a flat map.
    const side = (dx >= 0 ? 1 : -1) * ((a.y + b.y) / 2 <= 0.5 ? 1 : -1) * MODES[mode].bend;
    const c = { x: (a.x + b.x) / 2 + dy * side, y: clamp((a.y + b.y) / 2 - dx * side, 0.01, 0.99) };
    const at = t => ({
      x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x,
      y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y,
    });
    const angle = t => Math.atan2(mix(c.y - a.y, b.y - c.y, t), mix(c.x - a.x, b.x - c.x, t));
    const steps = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
    return { mode, at, angle, look: at, points: steps.map(at), steps };
  }

  // A leg along a real road. `road` is a list of [lng, lat]; travel is at even speed along its length.
  function makeRoadLeg(a, b, from, road) {
    const shift = a.x - toMerc(from.lng, from.lat).x;
    const raw = road.map(([lng, lat]) => { const p = toMerc(lng, lat); return { x: p.x + shift, y: p.y }; });
    const gap = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / 1500;
    const points = [a];
    // Drop detail too fine to see at the zoom this leg is shown at.
    for (const p of raw) {
      const q = points[points.length - 1];
      if (Math.hypot(p.x - q.x, p.y - q.y) > gap) points.push(p);
    }
    points.push(b);
    const steps = [0];
    for (let i = 1; i < points.length; i++) steps.push(steps[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    const total = steps[steps.length - 1];
    if (!total) return null;
    steps.forEach((s, i) => { steps[i] = s / total; });
    const at = t => {
      let lo = 0, hi = steps.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (steps[m] <= t) lo = m; else hi = m; }
      const k = clamp((t - steps[lo]) / (steps[hi] - steps[lo] || 1), 0, 1);
      return { x: mix(points[lo].x, points[hi].x, k), y: mix(points[lo].y, points[hi].y, k) };
    };
    // Heading and camera look a little behind and ahead, so tight bends do not shake them.
    const angle = t => {
      const p = at(Math.max(0, t - 0.008)), q = at(Math.min(1, t + 0.008));
      return Math.atan2(q.y - p.y, q.x - p.x);
    };
    const look = t => {
      const d = Math.min(0.06, t, 1 - t), n = 12;
      let x = 0, y = 0;
      for (let i = 0; i <= n; i++) { const p = at(t + d * (i / n * 2 - 1)); x += p.x; y += p.y; }
      return { x: x / (n + 1), y: y / (n + 1) };
    };
    return { mode: 'car', at, angle, look, points, steps };
  }

  // Lays every route out on one continuous x axis, so consecutive stops always take the short way round.
  // `roadFor(from, to)` may return a road for a car leg; without one the leg is a curve.
  function layout(routes, roadFor = () => null) {
    let prev = null;
    return routes.map(route => {
      const stops = route.stops.map(s => {
        const p = toMerc(s.lng, s.lat);
        if (prev !== null) p.x += Math.round(prev - p.x);
        prev = p.x;
        return p;
      });
      const legs = stops.slice(1).map((p, i) => {
        const from = route.stops[i], to = route.stops[i + 1];
        const road = to.mode === 'car' && roadFor(from, to);
        return (road && makeRoadLeg(stops[i], p, from, road)) || makeLeg(stops[i], p, to);
      });
      return { stops, legs };
    });
  }

  function fit(points, w, h) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of points) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const z = Math.log2(Math.min(w * 0.68 / Math.max(x1 - x0, 1e-9), h * 0.58 / Math.max(y1 - y0, 1e-9)) / 512);
    const min = Math.max(0, Math.log2(h / 512));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: clamp(z, min, 12) };
  }

  const allPoints = laid => laid.flatMap(r => [...r.stops, ...r.legs.flatMap(l => l.points)]);

  // Returns null when no route has two stops.
  function buildTimeline(routes, { w, h, speed = 'normal', roadFor }) {
    const laid = layout(routes, roadFor);
    const k = SPEEDS[speed] || 1;
    const segs = [];
    let T = 0;
    const add = (dur, seg) => { segs.push({ start: T, dur: dur * k, ...seg }); T += dur * k; };

    let last = null;
    laid.forEach((r, ri) => {
      if (!r.legs.length) return;
      const wide = r.legs.map(l => fit(l.points, w, h));
      const close = r.stops.map((_, i) => {
        const near = [wide[i - 1], wide[i]].filter(Boolean).map(f => f.zoom);
        return clamp(Math.min(...near) + 1.4, 0, 12);
      });
      if (last) {
        const mid = fit([last, r.stops[0]], w, h);
        const drop = Math.max(0, Math.max(last.zoom, close[0]) - mid.zoom);
        const same = Math.hypot(last.x - r.stops[0].x, last.y - r.stops[0].y) < 1e-6;
        add(same ? 0.4 : 0.9 + drop * 0.2, { kind: 'jump', ri, from: last, to: { ...r.stops[0], zoom: close[0] }, mid });
      }
      else add(START_HOLD, { kind: 'hold', ri, cam: { ...r.stops[0], zoom: close[0] } });
      r.legs.forEach((leg, i) => {
        const km = distanceKm(routes[ri].stops[i], routes[ri].stops[i + 1]);
        add(2.2 + 0.9 * Math.log10(1 + km / 50), { kind: 'leg', ri, i, leg, wide: wide[i], z0: close[i], z1: close[i + 1], before: r.legs[i - 1], after: r.legs[i + 1] });
        last = { ...r.stops[i + 1], zoom: close[i + 1] };
      });
    });
    if (!segs.length) return null;
    const overview = fit(allPoints(laid), w, h);
    add(OUTRO, { kind: 'outro', ri: segs[segs.length - 1].ri, from: last, to: overview });
    add(END_HOLD / k, { // the closing view stays readable at any speed
      kind: 'end', ri: segs[segs.length - 1].ri, cam: overview });

    // Glides from one view to another. With `mid` it pulls back first, pans while wide, then closes in.
    const glide = (from, to, t, mid) => {
      const e = ease(mid ? clamp((t - 0.3) / 0.4, 0, 1) : t);
      const lift = mid ? ease(clamp(t / 0.4, 0, 1)) * ease(clamp((1 - t) / 0.4, 0, 1)) : 0;
      const zoom = mix(from.zoom, to.zoom, e);
      return { x: mix(from.x, to.x, e), y: mix(from.y, to.y, e), zoom: mix(zoom, Math.min(zoom, mid ? mid.zoom : zoom), lift) };
    };

    function at(time) {
      const now = clamp(time, 0, T);
      const s = segs.find(x => now < x.start + x.dur) || segs[segs.length - 1];
      const t = s.dur ? clamp((now - s.start) / s.dur, 0, 1) : 1;
      // progress[r] counts finished legs of route r; -1 means the route has not begun.
      const progress = laid.map((r, i) => (i < s.ri ? r.legs.length : -1));
      const total = laid[s.ri].legs.length;
      if (s.kind === 'hold') { progress[s.ri] = 0; return { cam: s.cam, progress, ri: s.ri, vehicle: null }; }
      if (s.kind === 'jump') return { cam: glide(s.from, s.to, t, s.mid), progress, ri: s.ri, vehicle: null };
      if (s.kind === 'leg') {
        // Stops along the way are passed without slowing; only the ends of the route ease.
        const e = pace(t, s.before ? 0 : 0.25, s.after ? 0 : 0.25);
        const p = s.leg.at(e), eye = s.leg.look(e), pull = Math.sin(Math.PI * t) ** 2;
        const through = leg => leg && leg.mode === s.leg.mode;
        // The same vehicle drives on and turns through the stop. A different one shrinks away and the next grows in.
        const scale = Math.min(through(s.before) ? 1 : t * 10, through(s.after) ? 1 : (1 - t) * 10, 1);
        let angle = s.leg.angle(e);
        if (through(s.before) && t < 0.08) angle = turn(angle, s.before.angle(1), 0.5 * (1 - t / 0.08));
        if (through(s.after) && t > 0.92) angle = turn(angle, s.after.angle(0), 0.5 * (1 - (1 - t) / 0.08));
        progress[s.ri] = s.i + e;
        return {
          cam: { x: mix(eye.x, s.wide.x, pull * 0.5), y: mix(eye.y, s.wide.y, pull * 0.5), zoom: mix(mix(s.z0, s.z1, ease(t)), s.wide.zoom, pull) },
          progress, ri: s.ri,
          vehicle: { ...p, angle, mode: s.leg.mode, scale },
        };
      }
      progress[s.ri] = total;
      return { cam: s.kind === 'end' ? s.cam : glide(s.from, s.to, t, s.to), progress, ri: s.ri, vehicle: null, ending: true,
        // How visible the closing totals are; they fade in once the camera has settled.
        totals: s.kind === 'end' ? ease(clamp((now - s.start) / 0.4, 0, 1)) : 0 };
    }
    return { duration: T, at, laid };
  }

  const api = { MODES, SPEEDS, toMerc, toLngLat, distanceKm, layout, fit, allPoints, buildTimeline };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
