// The "boxes" style of the rhythmic pattern (a rhythmic mapping with `style = boxes`).
//
// Each measure is a row of squares, one per beat: the time signature's top number of them, each worth its
// bottom number (a quarter in 4/4, an eighth in 6/8). A beat holding one note is left whole and gets an ×.
// A beat holding shorter notes is cut in half by a diagonal from its lower-left to its upper-right corner;
// each half that still holds more than one note or rest is cut again by a parallel line, and so on, so an
// eighth gets half a box and a sixteenth a quarter of one. Cuts split the area evenly. A note gets an × sized
// to fit its piece; a rest, or a gap with nothing in it, leaves its piece empty; the held-over part of a note
// that started earlier (a dotted note, or a tied one with "Merge tied notes" on) gets a dash. A note that starts
// on a beat and lasts two or more whole beats gets one × across all of them, as a whole note does in 4/4.

import { resolveRhythm } from './rhythm.js';

const EPS = 1e-6;
const MAX_DEPTH = 5; // halvings of one beat; past this (triplets, mostly) a piece shows whichever note starts in it
const SVG = 'http://www.w3.org/2000/svg';
export const BOX = 52; // px per beat square
const LABEL_H = 18; // px for the row of mapped words under the boxes, when there are any

const staffOf = (v) => v.staff || '1';
const voiceKey = (v) => `${staffOf(v)}:${v.voice}`;

/**
 * Like buildView, but for boxes: each voice in each measure becomes a list of timed events.
 * With a selection, only measures (and voices) holding a selected note are kept, and they are kept whole,
 * rests and all, since a beat's box needs everything in it. Notes outside a section's pitch range leave gaps.
 * Returns [{ section, noteCount, parts: [{ name, eventCount, measures: [{ number, time, voices: [{ voice, events }] }] }] }]
 * where each event is { start, end, rest, cont, ids, note } in quarter notes from the start of the measure
 * (cont: it carries on a tied note rather than starting one).
 */
export function buildBoxes(score, o) {
  const selecting = o.selected.size > 0;
  return o.sections.map((range) => {
    let noteCount = 0;
    const parts = score.parts.map((part) => {
      let eventCount = 0;
      const measures = [];
      part.measures.forEach((m, mi) => {
        const voices = [];
        for (const v of m.voices) {
          if (range.voice != null && voiceKey(v) !== range.voice) continue;
          if (selecting && !v.events.some((c) => c.some((n) => o.selected.has(n.id)))) continue;
          const events = [];
          for (const chord of v.events) {
            if (chord.every((n) => n.grace)) continue;
            const notes = chord.filter((n) => n.rest || n.midi == null || (n.midi >= range.lo && n.midi < range.hi));
            if (!notes.length) continue; // out of this section's range: a gap
            const rest = notes.every((n) => n.rest);
            const sounding = notes.filter((n) => !n.rest);
            const note = rest ? notes[0] : sounding[0];
            events.push({
              start: note.offset, end: note.offset + note.ql, rest,
              cont: !rest && o.mergeTies && sounding.every((n) => n.tieStop),
              ids: (rest ? notes : sounding).map((n) => n.id), note,
            });
            if (!rest) noteCount++;
          }
          if (!events.length) continue;
          eventCount += events.length;
          voices.push({ voice: v.voice, events });
        }
        if (!voices.length) return;
        const time = m.time ?? { beats: 4, beatType: 4 };
        // A pickup bar holds the end of its measure: line its notes up with the last beats.
        if (mi === 0 && m.implicit) {
          const len = Math.max(...voices.flatMap((v) => v.events.map((e) => e.end)));
          const shift = time.beats * (4 / time.beatType) - len;
          if (shift > EPS) for (const v of voices) for (const e of v.events) { e.start += shift; e.end += shift; }
        }
        measures.push({ number: m.number, time, voices });
      });
      return { name: part.name, eventCount, measures };
    });
    return { section: range, noteCount, parts };
  });
}

// ---------- laying out one beat ----------

/**
 * Cut the beat [a, b) (in quarter notes) into pieces. Returns [{ a, b, kind, ev }] in time order, where kind is
 * 'x' (a note starts here), 'cont' (a note carries on through here), 'rest' or 'empty'.
 */
function pieces(events, a, b, depth = 0) {
  const over = events.filter((e) => e.start < b - EPS && e.end > a + EPS);
  const leaf = (ev) => ({ a, b, ev, kind: !ev ? 'empty' : ev.rest ? 'rest' : (ev.start >= a - EPS && !ev.cont ? 'x' : 'cont') });
  if (!over.length) return [leaf(null)];
  if (over.length === 1 && over[0].start <= a + EPS && over[0].end >= b - EPS) return [leaf(over[0])];
  if (depth >= MAX_DEPTH) {
    return [leaf(over.find((e) => !e.rest && !e.cont && e.start >= a - EPS) ?? over.find((e) => e.start <= a + EPS) ?? over[0])];
  }
  const mid = (a + b) / 2;
  return [...pieces(events, a, mid, depth + 1), ...pieces(events, mid, b, depth + 1)];
}

// Geometry in a unit square, y down. Cuts are lines x + y = c, running lower-left to upper-right; the beat goes
// from the top-left corner (c = 0) to the bottom-right one (c = 2). cut(f) is the c with a fraction f of the area before it.
const cut = (f) => (f <= 0.5 ? Math.sqrt(2 * f) : 2 - Math.sqrt(2 * (1 - f)));

/** The part of the unit square with lo ≤ x + y ≤ hi, as a polygon. */
function band(lo, hi) {
  let poly = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const clip = (keep) => {
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      const kp = keep(p);
      const kq = keep(q);
      if (kp >= -EPS) out.push(p);
      if ((kp > EPS && kq < -EPS) || (kp < -EPS && kq > EPS)) {
        const t = kp / (kp - kq);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
    poly = out;
  };
  clip((p) => p[0] + p[1] - lo);
  clip((p) => hi - p[0] - p[1]);
  return poly;
}

/** The biggest axis-aligned square inside a convex polygon, roughly: { cx, cy, r } with r its half-width. */
function roomIn(poly) {
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const sign = Math.sign(area) || 1;
  const inside = (x, y) => poly.every((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return sign * ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) >= -EPS;
  });
  const fits = (x, y, r) => inside(x - r, y - r) && inside(x + r, y - r) && inside(x + r, y + r) && inside(x - r, y + r);
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let best = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: 0 };
  const N = 16;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const cx = x0 + ((x1 - x0) * i) / N;
      const cy = y0 + ((y1 - y0) * j) / N;
      if (!fits(cx, cy, best.r)) continue;
      let lo = best.r;
      let hi = Math.min(x1 - x0, y1 - y0) / 2;
      for (let k = 0; k < 14; k++) {
        const r = (lo + hi) / 2;
        if (fits(cx, cy, r)) lo = r; else hi = r;
      }
      if (lo > best.r) best = { cx, cy, r: lo };
    }
  }
  return best;
}

// ---------- drawing ----------

const make = (name, attrs = {}) => {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const r1 = (n) => Math.round(n * 10) / 10;

/** An × centred on (cx, cy), reaching h out from the centre along each axis: a white stroke with a dark edge. */
function cross(cx, cy, h, w) {
  const d = `M${r1(cx - h)} ${r1(cy - h)}L${r1(cx + h)} ${r1(cy + h)}M${r1(cx + h)} ${r1(cy - h)}L${r1(cx - h)} ${r1(cy + h)}`;
  return [make('path', { d, class: 'bx-edge', 'stroke-width': r1(w + 2.5) }), make('path', { d, class: 'bx-mark', 'stroke-width': r1(w) })];
}
function dash(cx, cy, h, w) {
  const d = `M${r1(cx - h)} ${r1(cy)}L${r1(cx + h)} ${r1(cy)}`;
  return [make('path', { d, class: 'bx-edge', 'stroke-width': r1(w + 2.5) }), make('path', { d, class: 'bx-mark', 'stroke-width': r1(w) })];
}

/** A group for one event, so hovering it lights up its notes in the score (it is an .ev with data-ids). */
function evGroup(ev, what) {
  const g = make('g', { class: 'ev bx-ev' });
  g.dataset.ids = ev.ids.join(' ');
  const t = make('title');
  t.textContent = what;
  g.append(t);
  return g;
}

/**
 * Draw one voice of one measure. `label(ev)` gives the mapped word to write under an event, or null.
 * Returns an <svg>.
 */
export function boxesSvg(events, time, label = () => null) {
  const n = Math.max(1, Math.round(time.beats));
  const beat = 4 / time.beatType; // quarter notes per box
  const S = BOX;
  const marks = make('g');
  const cells = make('g');
  const cuts = make('g', { class: 'bx-cut' });
  const words = [];

  for (let i = 0; i < n; i++) {
    cells.append(make('rect', { x: i * S, y: 0, width: S, height: S, class: 'bx-cell' }));
  }

  for (let i = 0; i < n;) {
    const a = i * beat;
    // A note starting on this beat and filling two or more whole beats: one × across them all.
    const long = events.find((e) => !e.rest && !e.cont && Math.abs(e.start - a) < EPS);
    const span = long ? Math.min(n - i, Math.floor((long.end - a) / beat + EPS)) : 0;
    if (span >= 2) {
      const g = evGroup(long, label(long) ?? 'note');
      const pad = 7;
      const [x0, x1, y0, y1] = [i * S + pad, (i + span) * S - pad, pad, S - pad];
      const d = `M${x0} ${y0}L${x1} ${y1}M${x1} ${y0}L${x0} ${y1}`;
      g.append(make('path', { d, class: 'bx-edge', 'stroke-width': 6.5 }), make('path', { d, class: 'bx-mark', 'stroke-width': 4 }));
      marks.append(g);
      words.push({ x: (i + span / 2) * S, ev: long });
      i += span;
      continue;
    }

    for (const p of pieces(events, a, a + beat)) {
      const fa = (p.a - a) / beat;
      const fb = (p.b - a) / beat;
      if (fb < 1 - EPS) {
        // The cut after this piece: the segment of x + y = c inside the square.
        const c = cut(fb);
        const [sx, sy, ex, ey] = c <= 1 ? [0, c, c, 0] : [c - 1, 1, 1, c - 1];
        cuts.append(make('line', { x1: r1((i + sx) * S), y1: r1(sy * S), x2: r1((i + ex) * S), y2: r1(ey * S) }));
      }
      if (p.kind === 'empty') continue;
      const room = roomIn(band(fa <= EPS ? 0 : cut(fa), fb >= 1 - EPS ? 2 : cut(fb)));
      const cx = (i + room.cx) * S;
      const cy = room.cy * S;
      // Words go in time order under the beat, not under the × (pieces overlap left to right).
      if (p.kind === 'x' || p.kind === 'rest') words.push({ x: (i + (fa + fb) / 2) * S, ev: p.ev });
      if (p.kind === 'rest') continue; // a rest is named once, at its first piece
      const h = room.r * S * 0.72;
      const w = Math.max(1.5, room.r * S * 0.3);
      const g = evGroup(p.ev, p.kind === 'x' ? (label(p.ev) ?? 'note') : 'held');
      g.append(...(p.kind === 'x' ? cross(cx, cy, h, w) : dash(cx, cy, h, Math.max(1.5, w * 0.6))));
      marks.append(g);
    }
    i++;
  }

  // Words under the boxes, one per event (a rest that spans several pieces is named once).
  const seen = new Set();
  const text = make('g', { class: 'bx-label' });
  for (const { x, ev } of words) {
    if (seen.has(ev)) continue;
    seen.add(ev);
    const s = label(ev);
    if (!s) continue;
    const t = make('text', { x: r1(x), y: S + 14, 'text-anchor': 'middle' });
    t.textContent = s;
    text.append(t);
  }

  const H = S + (text.childElementCount ? LABEL_H : 0);
  const svg = make('svg', { class: 'boxes', width: n * S + 1, height: H + 1, viewBox: `-0.5 -0.5 ${n * S + 1} ${H + 1}`, role: 'img' });
  svg.setAttribute('aria-label', `${n} beat${n === 1 ? '' : 's'}`);
  svg.append(cells, cuts, marks, text);
  return svg;
}

/** The rule an event matches, as { text, key } (text is null for a picture with no label), or null for none. */
export function boxLabel(rules, ev, mergeTies) {
  if (ev.cont) return null;
  const r = resolveRhythm(rules, ev.note, mergeTies);
  return r.value ? { text: r.value.text || null, key: r.key } : null;
}
