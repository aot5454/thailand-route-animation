const test = require('node:test');
const assert = require('node:assert');
const E = require('./engine.js');

const stop = (lng, lat, mode = 'plane') => ({ lng, lat, mode });
const size = { w: 960, h: 540 };
const routes = [
  { stops: [stop(139.7, 35.7), stop(-118.2, 34), stop(-74, 40.7, 'car')] },
  { stops: [] },
  { stops: [stop(100.5, 13.75), stop(99, 18.8, 'train')] },
  { stops: [stop(2.35, 48.85)] },
];

test('no route with two stops gives no timeline', () => {
  assert.equal(E.buildTimeline([{ stops: [stop(0, 0)] }, { stops: [] }], size), null);
});

test('mercator round trip', () => {
  const p = E.toLngLat(E.toMerc(100.5, 13.75));
  assert.ok(Math.abs(p.lng - 100.5) < 1e-9 && Math.abs(p.lat - 13.75) < 1e-9);
});

test('Tokyo to Los Angeles crosses the Pacific', () => {
  const [a, b] = E.layout(routes)[0].stops;
  assert.ok(b.x > a.x && b.x - a.x < 0.5);
});

test('camera never jumps and progress never goes back', () => {
  const tl = E.buildTimeline(routes, size);
  let prev = tl.at(0);
  for (let t = 0; t <= tl.duration; t += 1 / 120) {
    const s = tl.at(t);
    const px = 512 * 2 ** Math.max(s.cam.zoom, prev.cam.zoom);
    assert.ok(Object.values(s.cam).every(Number.isFinite));
    assert.ok(Math.hypot(s.cam.x - prev.cam.x, s.cam.y - prev.cam.y) * px < 60, `pan jump at ${t}`);
    assert.ok(Math.abs(s.cam.zoom - prev.cam.zoom) < 0.15, `zoom jump at ${t}`);
    s.progress.forEach((p, i) => assert.ok(p >= prev.progress[i] - 1e-9));
    prev = s;
  }
  assert.deepEqual(tl.at(tl.duration).progress, [2, 0, 1, -1]);
  assert.equal(tl.at(tl.duration).totals, 1);
  assert.ok(!tl.at(tl.duration - 3.1).totals);
});

test('the vehicle passes a middle stop without pausing, vanishing or snapping round', () => {
  const trip = [{ stops: [stop(100.5, 13.75), stop(99.8, 17, 'car'), stop(102.8, 17.4, 'car')] }];
  const tl = E.buildTimeline(trip, size);
  let prev = null, passed = false;
  for (let t = 0.4; t < tl.duration; t += 1 / 60) {
    const s = tl.at(t), n = s.progress[0];
    if (n > 0.9 && n < 1.1) {
      passed = true;
      assert.equal(s.vehicle.scale, 1);
      assert.ok(n - prev.progress[0] > 0.002, `paused at ${t}`);
      const d = s.vehicle.angle - prev.vehicle.angle;
      assert.ok(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.35, `snapped at ${t}`);
    }
    prev = s;
  }
  assert.ok(passed);
});

test('fastest is half the length of fast', () => {
  const [fast, fastest] = ['fast', 'fastest'].map(speed => E.buildTimeline(routes, { ...size, speed }).duration - 3);
  assert.ok(Math.abs(fastest * 2 - fast) < 1e-6);
});

test('the vehicle stays in frame', () => {
  const tl = E.buildTimeline(routes, size);
  for (let t = 0; t <= tl.duration; t += 0.05) {
    const { cam, vehicle: v } = tl.at(t);
    if (!v) continue;
    const px = 512 * 2 ** cam.zoom;
    assert.ok(Math.abs(v.x - cam.x) * px < size.w / 2 && Math.abs(v.y - cam.y) * px < size.h / 2, `lost at ${t}`);
  }
});

test('two stops at the same place still work, and 500 stops are fine', () => {
  assert.ok(Number.isFinite(E.buildTimeline([{ stops: [stop(5, 5), stop(5, 5)] }], size).at(2).cam.zoom));
  const many = Array.from({ length: 500 }, (_, i) => stop((i * 37) % 360 - 180, (i * 13) % 120 - 60));
  assert.ok(E.buildTimeline([{ stops: many }], size).duration > 500);
});

test('a car leg follows its road, other modes do not', () => {
  const road = [[100.5, 13.8], [101.5, 14.5], [101.5, 16], [100, 17]];
  const roadFor = () => road;
  const trip = [{ stops: [stop(100.5, 13.75), stop(99, 18.8, 'car')] }];
  const tl = E.buildTimeline(trip, { ...size, roadFor });
  const leg = tl.laid[0].legs[0];
  const bend = E.toMerc(101.5, 14.5);
  assert.ok(leg.points.some(p => Math.hypot(p.x - bend.x, p.y - bend.y) < 1e-9));
  assert.deepEqual(leg.at(1), tl.laid[0].stops[1]);
  let prev = tl.at(0);
  for (let t = 0; t <= tl.duration; t += 1 / 60) {
    const s = tl.at(t), px = 512 * 2 ** s.cam.zoom;
    assert.ok(Math.hypot(s.cam.x - prev.cam.x, s.cam.y - prev.cam.y) * px < 60);
    if (s.vehicle) assert.ok(Math.abs(s.vehicle.x - s.cam.x) * px < size.w / 2 && Math.abs(s.vehicle.y - s.cam.y) * px < size.h / 2);
    prev = s;
  }
  trip[0].stops[1].mode = 'train';
  assert.equal(E.layout(trip, roadFor)[0].legs[0].points.length, 73);
  assert.ok(E.layout([{ stops: [stop(5, 5), stop(5, 5, 'car')] }], () => [[5, 5]])[0].legs[0]);
});
