// Draws one rendering's output (the mapped view) into plain DOM nodes. The Svelte components own the page;
// this owns the mapped view, which can hold thousands of events and has to be measured after drawing.

import { buildView } from './view.js';
import { buildBoxes, boxesSvg, boxLabel } from './boxes.js';
import { SETTINGS } from './rhythm.js';

/** Stable hue per mapped string, so the same word is always the same colour. */
export function hueFor(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return ((h >>> 0) % 360);
}

function eventEl(ev, o, kind) {
  const wrap = document.createElement('span');
  wrap.className = 'ev' + (ev.notes.length > 1 ? ' chord' : '') + (ev.rest ? ' rest' : '') + (ev.grace ? ' grace' : '');
  wrap.dataset.ids = ev.ids.join(' ');
  for (const r of ev.notes) {
    const tok = document.createElement('span');
    tok.className = 'tok' + (r.key == null && !r.note.rest ? ' unmapped' : '');
    const shown = r.text ?? r.name;
    if (r.image) {
      tok.classList.add('pic');
      const img = document.createElement('img');
      img.src = r.image;
      img.alt = r.text || r.name;
      img.loading = 'lazy';
      tok.append(img);
    } else {
      tok.textContent = shown;
      if (r.key != null && !r.note.rest) tok.style.setProperty('--h', hueFor(shown));
    }
    const why = r.key == null ? 'no rule' : `rule "${kind.keyLabel(r.key)}"`;
    tok.title = `${r.text ? `${r.text}: ` : ''}${r.detail} → ${why}`;
    if (o.names) {
      const small = document.createElement('small');
      small.textContent = r.name;
      tok.append(small);
    }
    wrap.append(tok);
  }
  return wrap;
}

/** Grid columns for the "By measure" layout. Every part in every section and rendering shares them, so measure N lines up. */
export function perLineCss(perLine) {
  const n = Number(perLine);
  // --m-min is the widest measure's unwrapped width (see fitMeasures). Columns never get narrower than that,
  // so a measure's notes stay on one line; a whole measure wraps to the next row instead. A chosen count is a
  // maximum: fewer columns are used when that many wouldn't fit. min(…, 100%) keeps one huge measure on screen.
  const floor = n ? `max(var(--m-min, 0px), calc(100% / ${n} - 1px))` : 'max(var(--m-min, 0px), 9rem)';
  return `repeat(auto-fill, minmax(min(${floor}, 100%), 1fr))`;
}

/** Measure every measure's width with its notes on one line, and publish the widest as --m-min. */
export function fitMeasures(root) {
  root.classList.add('measuring');
  let w = 0;
  for (const m of root.querySelectorAll('.layout-measures .measure')) w = Math.max(w, m.getBoundingClientRect().width);
  root.classList.remove('measuring');
  root.style.setProperty('--m-min', `${Math.ceil(w)}px`);
}

/**
 * Draw a rendering's mapped view into `root` and its legend into `legend`.
 * Returns { warnings: string[] } (mapping warnings not included).
 */
export function renderOutput({ root, legend }, score, rules, o, kind) {
  const boxes = kind.style?.(rules) === 'boxes';
  const sections = boxes ? buildBoxes(score, o) : buildView(score, rules, o, kind);
  const usage = new Map(); // rule key → count
  let unmapped = 0;
  root.replaceChildren();
  root.className = `r-render layout-${o.layout}${boxes ? ' boxed' : ''}`;
  const split = sections.length > 1;

  for (const { section, noteCount, parts } of sections) {
    const host = split ? document.createElement('section') : root;
    if (split) {
      host.className = 'range';
      const h = document.createElement('h3');
      h.className = 'range-h';
      h.textContent = section.title;
      const n = document.createElement('span');
      n.textContent = noteCount ? ` · ${noteCount} note${noteCount === 1 ? '' : 's'}` : ' · no notes';
      h.append(n);
      host.append(h);
      root.append(host);
      if (!noteCount) continue;
    }
    for (const part of parts) {
      if (split && parts.length > 1 && !part.eventCount) continue; // e.g. a part that lacks this voice
      const sec = document.createElement('section');
      sec.className = 'part';
      if (parts.length > 1) {
        const h = document.createElement('h4');
        h.textContent = part.name;
        sec.append(h);
      }
      const body = document.createElement('div');
      body.className = 'part-body';
      for (const m of part.measures) {
        const mEl = document.createElement('div');
        mEl.className = 'measure';
        const num = document.createElement('span');
        num.className = 'mnum';
        num.textContent = m.number;
        mEl.append(num);
        for (const v of m.voices) {
          const vEl = document.createElement('div');
          vEl.className = 'voice';
          if (m.voices.length > 1) vEl.dataset.voice = `v${v.voice}`;
          if (boxes) {
            // Words from the rest of the mapping (if any) go under the boxes.
            const labels = new Map();
            for (const ev of v.events) {
              const l = boxLabel(rules, ev, m.time);
              if (!l) continue;
              labels.set(ev, l.text);
              usage.set(l.key, (usage.get(l.key) ?? 0) + 1);
            }
            vEl.append(boxesSvg(v.events, m.time, (ev) => labels.get(ev) ?? null));
            mEl.append(vEl);
            continue;
          }
          for (const ev of v.events) {
            for (const t of ev.notes) {
              if (t.key == null) { if (!t.note.rest) unmapped++; continue; }
              usage.set(t.key, (usage.get(t.key) ?? 0) + 1);
            }
            vEl.append(eventEl(ev, o, kind));
          }
          if (vEl.childElementCount) mEl.append(vEl);
        }
        body.append(mEl);
      }
      sec.append(body);
      host.append(sec);
    }
  }

  // Legend: rules in the order they appear in the mapping file, with how often each was used.
  legend.replaceChildren();
  for (const [key, { text, image }] of rules) {
    if (SETTINGS.has(key)) continue; // a setting, not a duration
    const k = kind.keyLabel(key);
    const u = usage.get(key);
    const item = document.createElement('span');
    item.className = 'leg' + (u ? '' : ' unused');
    if (k !== 'rest' && !image) item.style.setProperty('--h', hueFor(text));
    item.innerHTML = '<b></b> <span></span> <i></i>';
    item.children[0].textContent = k;
    if (image) {
      const img = document.createElement('img');
      img.src = image;
      img.alt = '';
      item.children[1].append(img, text ? ` ${text}` : '');
    } else {
      item.children[1].textContent = text;
    }
    item.children[2].textContent = u ? `×${u}` : 'unused';
    legend.append(item);
  }

  const warnings = [];
  if (unmapped) warnings.push(`No rule matches ${unmapped} of these, so ${unmapped === 1 ? 'it is' : 'they are'} shown by name (highlighted). Add a "*" rule to catch them.`);
  return { warnings, boxes };
}

/** The mapped view as plain text, for "Copy as text". */
export function asPlainText(score, rules, o, kind) {
  const out = [`${score.title}: ${kind.title}`, ''];
  const sections = buildView(score, rules, o, kind);
  for (const { section, parts } of sections) {
    if (sections.length > 1) out.push(`# ${section.title}`, '');
    for (const part of parts) {
      if (sections.length > 1 && parts.length > 1 && !part.eventCount) continue;
      if (parts.length > 1) out.push(`## ${part.name}`);
      const measures = part.measures.map((m) => ({
        number: m.number,
        text: m.voices.map((v) => v.events
          .map((ev) => ev.notes.map((t) => t.text || (t.image ? `[${t.name}]` : t.text ?? t.name)).join('+'))
          .join(' ')).filter(Boolean).join(' / '),
      }));
      if (o.layout === 'flow') out.push(measures.map((m) => m.text).filter(Boolean).join(' '));
      else for (const m of measures) if (m.text) out.push(`${m.number}: ${m.text}`);
      out.push('');
    }
  }
  return out.join('\n');
}
