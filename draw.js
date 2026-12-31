// Paints routes, vehicles and name plates over a map. The live page and the video use this same code.
(function () {
  'use strict';
  const { toMerc } = Engine;
  const INK = '#172430';
  const FONT = 'Overpass, system-ui, sans-serif';

  // Vehicles seen from above, nose up, centred on 0,0. `body` is white, `trim` takes the route color, `glass` is dark.
  const VEHICLES = {
    plane: {
      body: 'M0-24C2.6-24 3.6-19 3.6-14V-7L22 5V9L3.6 4 2.6 14 9 19V22L0 20-9 22V19L-2.6 14-3.6 4-22 9V5L-3.6-7V-14C-3.6-19-2.6-24 0-24Z',
      trim: 'M2.6 14 9 19V22L0 20-9 22V19L-2.6 14ZM22 5V9L14 6.7V-.2ZM-22 5V9L-14 6.7V-.2Z',
      glass: 'M-2.2-18Q0-21 2.2-18L1.8-16H-1.8Z',
    },
    car: {
      body: 'M-9-13Q-9-19 0-19 9-19 9-13V14Q9 19 0 19-9 19-9 14Z',
      trim: 'M-9-13Q-9-19 0-19 9-19 9-13V-8Q0-11-9-8ZM-6-3H6V8H-6ZM-9 13H9V14Q9 19 0 19-9 19-9 14Z',
      glass: 'M-7-7Q0-10 7-7L6-3H-6ZM-6 8H6L7 12H-7Z',
    },
    train: {
      body: 'M-7-22Q-7-30 0-30 7-30 7-22V-9H-7ZM-7-7H7V10H-7ZM-7 12H7V29H-7Z',
      trim: 'M-7-14H7V-9H-7ZM-2-4H2V7H-2ZM-2 15H2V26H-2Z',
      glass: 'M-5-22Q-4-27 0-27 4-27 5-22Z',
    },
    boat: {
      body: 'M0-24Q10-13 10 2V18Q10 21 7 21H-7Q-10 21-10 18V2Q-10-13 0-24Z',
      trim: 'M0-17Q5-11 6-5H-6Q-5-11 0-17ZM-6 14H6V18H-6Z',
      glass: 'M-6-2H6V3H-6Z',
    },
    walk: {
      body: 'M-6-16C-1-16-1-9-2-3H-9C-11-9-11-16-6-16ZM-9 0H-3Q-2 7-6 7-10 7-9 0ZM6-6C11-6 11 1 9 7H2C1 1 1-6 6-6ZM3 10H9Q10 17 6 17 2 17 3 10Z',
      trim: 'M-9 0H-3Q-2 7-6 7-10 7-9 0ZM3 10H9Q10 17 6 17 2 17 3 10Z',
      glass: '',
    },
  };
  for (const v of Object.values(VEHICLES)) for (const k of Object.keys(v)) v[k] = new Path2D(v[k]);

  function inkOn(hex) {
    const [r, g, b] = [1, 3, 5].map(i => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? INK : '#fff';
  }

  function drawVehicle(ctx, v, at, color) {
    const shape = VEHICLES[v.mode];
    const lift = v.mode === 'plane' ? 7 : 2;
    const place = (dx, dy) => {
      ctx.save();
      ctx.translate(at.x + dx, at.y + dy);
      ctx.rotate(v.angle + Math.PI / 2);
      const s = v.scale * 1.05;
      ctx.scale(s, s);
    };
    place(lift * 0.6, lift);
    ctx.fillStyle = 'rgb(23 36 48 / 22%)';
    ctx.fill(shape.body);
    ctx.restore();
    place(0, 0);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke(shape.body);
    ctx.fillStyle = '#fff';
    ctx.fill(shape.body);
    ctx.fillStyle = color;
    ctx.fill(shape.trim);
    ctx.fillStyle = INK;
    ctx.fill(shape.glass);
    ctx.restore();
  }

  function strokeLeg(ctx, all, mode, color) {
    // Roads hold many points; skip those closer than a pixel to the last one drawn.
    const pts = [];
    all.forEach((p, i) => {
      const q = pts[pts.length - 1];
      if (!q || i === all.length - 1 || Math.hypot(p.x - q.x, p.y - q.y) >= 1) pts.push(p);
    });
    if (pts.length < 2) return;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7;
    ctx.stroke();
    if (mode === 'walk') ctx.setLineDash([0.1, 8]);
    ctx.strokeStyle = color;
    ctx.lineWidth = mode === 'walk' ? 5 : 4;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawLabels(ctx, labels, w) {
    // Stop dots are off limits too, so a name never hides a neighbouring stop.
    const taken = labels.map(l => ({ x: l.x - 8, y: l.y - 8, w: 16, h: 16 }));
    ctx.font = `600 15px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    for (const l of labels) {
      const bw = Math.min(ctx.measureText(l.name).width, 240) + 16, bh = 26;
      const spots = [[14, -bh / 2], [-14 - bw, -bh / 2], [-bw / 2, -14 - bh], [-bw / 2, 14]]
        .map(([dx, dy]) => ({ x: l.x + dx, y: l.y + dy }));
      const free = s => s.x > 4 && s.x + bw < w - 4 && !taken.some(t => s.x < t.x + t.w + 2 && s.x + bw + 2 > t.x && s.y < t.y + t.h + 2 && s.y + bh + 2 > t.y);
      const spot = spots.find(free);
      if (!spot) continue;
      taken.push({ ...spot, w: bw, h: bh });
      ctx.beginPath();
      ctx.roundRect(spot.x, spot.y, bw, bh, 5);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = 'rgb(23 36 48 / 30%)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillText(l.name, spot.x + 8, spot.y + 18.5, 240);
    }
  }

  // The current route's name, set like a road sign: route color with an inset rule.
  function drawSign(ctx, route) {
    ctx.font = `600 20px ${FONT}`;
    const bw = Math.min(ctx.measureText(route.name).width, 340) + 36;
    const ink = inkOn(route.color);
    ctx.beginPath();
    ctx.roundRect(20, 20, bw, 44, 8);
    ctx.fillStyle = route.color;
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(23, 23, bw - 6, 38, 5);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(route.name, 38, 49, 340);
  }

  // Closing totals, on the same kind of sign as the route names.
  function drawTotals(ctx, { routes, km }, alpha) {
    const lines = [`${routes.toLocaleString('en')} ${routes === 1 ? 'route' : 'routes'}`, `${Math.round(km).toLocaleString('en')} km`];
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 36px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 48;
    ctx.beginPath();
    ctx.roundRect(20, 20, bw, 116, 12);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(24, 24, bw - 8, 108, 8);
    ctx.strokeStyle = ctx.fillStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    lines.forEach((l, i) => ctx.fillText(l, 44, 68 + i * 44));
    ctx.restore();
  }

  // `state` is a timeline frame, or null to show every route complete for editing.
  window.drawScene = function (ctx, map, w, h, routes, laid, state, totals, credit) {
    const labels = [];
    // The map never rotates or tilts, so screen position is plain scaling. Much faster than map.project for long roads.
    const mid = map.getCenter(), world = 512 * 2 ** map.getZoom(), eye = toMerc(mid.lng, mid.lat);
    const project = (p, shift) => ({ x: (p.x + shift - eye.x) * world + w / 2, y: (p.y - eye.y) * world + h / 2 });
    let shifts = () => [Math.round(map.getCenter().lng / 360 + 0.5 - state.cam.x)];
    if (!state) {
      const b = map.getBounds(), west = b.getWest() / 360 + 0.5, east = b.getEast() / 360 + 0.5;
      shifts = r => {
        const xs = r.stops.map(p => p.x);
        const out = [];
        for (let s = Math.ceil(west - Math.max(...xs)); s <= Math.floor(east - Math.min(...xs)); s++) out.push(s);
        return out;
      };
    }
    laid.forEach((r, ri) => {
      const done = state ? state.progress[ri] : Infinity;
      if (!r.stops.length || done < 0) return;
      const color = routes[ri].color;
      for (const shift of shifts(r)) {
        const px = p => project(p, shift);
        r.legs.forEach((leg, i) => {
          if (done <= i) return;
          const part = Math.min(1, done - i);
          const pts = leg.points.filter((_, k) => leg.steps[k] < part);
          strokeLeg(ctx, [...pts, leg.at(part)].map(px), leg.mode, color);
        });
        r.stops.forEach((s, i) => {
          if (done < i) return;
          const p = px(s);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, 7);
          ctx.fillStyle = '#fff';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.stroke();
          const name = routes[ri].stops[i].name.trim();
          if (name && !labels.some(l => l.name === name && Math.hypot(l.x - p.x, l.y - p.y) < 8)) {
            labels.push({ name, x: p.x, y: p.y, current: state && state.ri === ri });
          }
        });
      }
    });
    // Newest stops of the route in play claim their space first.
    labels.reverse().sort((a, b) => (b.current ? 1 : 0) - (a.current ? 1 : 0));
    drawLabels(ctx, labels, w);
    if (state) {
      const route = routes[state.ri];
      if (state.vehicle) {
        const [s] = shifts();
        drawVehicle(ctx, state.vehicle, project(state.vehicle, s), route.color);
      }
      if (state.totals) drawTotals(ctx, totals, state.totals);
      if (!state.ending && route.name.trim()) drawSign(ctx, route);
    }
    if (credit) {
      ctx.font = `400 10px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgb(255 255 255 / 80%)';
      ctx.strokeText(credit, w - 10, h - 10);
      ctx.fillStyle = '#465564';
      ctx.fillText(credit, w - 10, h - 10);
    }
  };
})();
