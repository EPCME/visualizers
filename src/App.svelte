<script>
  import { onMount } from 'svelte';
  import { parseMusicXml, bytesToXml } from './lib/musicxml.js';
  import { parseMapping } from './lib/mapping.js';
  import { parseThresholds, rangesFrom, voiceSections, WHOLE } from './lib/view.js';
  import { packText, unpackText } from './lib/share.js';
  import { rowsFromEntries } from './lib/editor.js';
  import { KINDS } from './lib/kinds.js';
  import { renderOutput, fitMeasures, perLineCss, asPlainText } from './lib/render.js';
  import { fetchBytes, fetchText, remember, recall, copy, pageUrl } from './lib/io.js';
  import Header from './components/Header.svelte';
  import ScorePanel from './components/ScorePanel.svelte';
  import Engraved from './components/Engraved.svelte';
  import MappingTab from './components/MappingTab.svelte';
  import OptionsPanel from './components/OptionsPanel.svelte';
  import Rendering from './components/Rendering.svelte';
  import Warnings from './components/Warnings.svelte';
  import Help from './components/Help.svelte';

  const idle = () => ({ msg: '', kind: '' });

  // ---------- state ----------

  let score = $state.raw(null);     // parsed score
  let scoreUrl = $state(null);      // set when the score came from a URL (for share links)
  let scoreUrlBox = $state('');     // the score URL box
  let scoreStatus = $state(idle());
  let selected = $state.raw(new Set()); // note ids picked on the engraved score; empty = map every note
  let options = $state({
    names: false, rests: true, mergeTies: false, coalesce: false,
    splitBy: '', split: '', layout: 'measures', perLine: '',
  });

  // One mapping per kind (see lib/kinds.js), in page order. Its text is the source of truth; `rules` is it parsed.
  let maps = $state(KINDS.map(() => ({ mapText: '', mapUrl: null, url: '', status: idle(), error: false, warnings: [] })));
  let rules = $state.raw(KINDS.map(() => null)); // Map per kind, or null when unreadable
  let outs = $state(KINDS.map(() => ({ root: null, legend: null }))); // where each rendering is drawn
  let results = $state.raw(KINDS.map(() => ({ warnings: [], boxes: false })));
  const editors = []; // the rule editor of each mapping tab

  let activeTab = $state(0);
  let tabEls = $state([]);
  let mapPanel;
  let engraved;
  let renderingsEl = $state();

  // ---------- loading ----------

  async function loadScore(getBytes, label, url = null, { selection = [] } = {}) {
    scoreStatus = { msg: `Loading ${label}…`, kind: '' };
    try {
      const xml = await bytesToXml(await getBytes());
      score = parseMusicXml(xml);
      scoreUrl = url;
      selected = new Set(selection);
      const n = countNotes(score);
      const p = score.parts.length;
      scoreStatus = { msg: `✓ ${score.title}: ${p} part${p === 1 ? '' : 's'}, ${n} notes`, kind: 'ok' };
    } catch (e) {
      scoreStatus = { msg: e.message, kind: 'error' };
    }
  }

  function countNotes(s) {
    let n = 0;
    for (const p of s.parts) for (const m of p.measures) for (const v of m.voices) for (const ev of v.events) n += ev.filter((x) => !x.rest).length;
    return n;
  }

  /**
   * Set a mapping's text. `source` says who changed it, so the other views update: 'editor' (rule rows),
   * 'textarea' (Edit as text), or 'external' (file, URL, storage, example).
   * `persist: false` (used for share links) keeps the visitor's own saved mapping until they edit.
   */
  function setMapText(i, text, source = 'external', { persist = true } = {}) {
    const m = maps[i];
    const kind = KINDS[i];
    m.mapText = text;
    m.mapUrl = null; // changed, so a URL no longer describes it (loadMap sets it again)
    if (persist) remember(kind.storeKey, text);
    try {
      const parsed = parseMapping(text, { normalise: kind.normalise, invalid: kind.invalid });
      if (source !== 'editor') editors[i]?.setRows(rowsFromEntries(parsed.entries));
      const empty = parsed.rules.size === 0 && !text.trim();
      const w = empty ? [] : parsed.warnings;
      rules = rules.with(i, parsed.rules);
      m.error = false;
      m.warnings = w;
      const n = parsed.rules.size;
      m.status = empty
        ? { msg: 'No rules yet.', kind: '' }
        : { msg: `✓ ${n} rule${n === 1 ? '' : 's'}${w.length ? `, ${w.length} warning${w.length === 1 ? '' : 's'}` : ''}`, kind: w.length ? 'warn' : 'ok' };
    } catch (e) {
      rules = rules.with(i, null);
      m.error = true;
      m.warnings = [];
      m.status = { msg: e.message, kind: 'error' };
    }
  }

  async function loadMap(i, getText, label, url = null, opts = {}) {
    maps[i].status = { msg: `Loading ${label}…`, kind: '' };
    try {
      setMapText(i, await getText(), 'external', opts);
      maps[i].mapUrl = url;
    } catch (e) {
      maps[i].status = { msg: e.message, kind: 'error' };
    }
  }

  // ---------- options and rendering ----------

  // Offer "By voice" only when the score has voices to split.
  const canVoice = $derived(!score || voiceSections(score).length > 0);
  $effect(() => { if (!canVoice && options.splitBy === 'voice') options.splitBy = ''; });

  const o = $derived.by(() => {
    const mode = options.splitBy;
    const { points, bad } = mode === 'pitch' ? parseThresholds(options.split) : { points: [], bad: [] };
    const voices = mode === 'voice' && score ? voiceSections(score) : [];
    return {
      names: options.names,
      rests: options.rests,
      mergeTies: options.mergeTies,
      coalesce: options.coalesce,
      layout: options.layout,
      selected,
      sections: mode === 'voice' ? (voices.length ? voices : [WHOLE]) : rangesFrom(points),
      badThresholds: bad,
    };
  });

  // Draw every rendering, then measure them together so their measures share one column width.
  $effect(() => {
    const opt = o;
    const s = score;
    const rs = rules;
    const targets = outs.map((t) => ({ root: t.root, legend: t.legend }));
    if (!s || !renderingsEl || targets.some((t) => !t.root)) return;
    const next = KINDS.map((kind, i) => (rs[i]?.size ? renderOutput(targets[i], s, rs[i], opt, kind) : { warnings: [], boxes: false }));
    fitMeasures(renderingsEl);
    results = next;
  });

  const scoreWarnings = $derived(o.badThresholds.length
    ? [`Ignored pitch threshold${o.badThresholds.length === 1 ? '' : 's'} ${o.badThresholds.map((b) => `"${b}"`).join(', ')}: each needs a letter and an octave, like C4 or F#5.`]
    : []);

  // ---------- mapping tabs ----------

  function tabKeys(e) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    activeTab = (activeTab + step + KINDS.length) % KINDS.length;
    tabEls[activeTab].focus();
  }

  function openTab(i) {
    activeTab = i;
    mapPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    tabEls[i].focus({ preventScroll: true });
  }

  // ---------- sharing ----------

  /** Can the current score + mappings be put in a link? null if yes, else the reason why not. */
  const shareBlocker = $derived.by(() => {
    if (!scoreUrl) return 'To share, load the score from a URL (a file you chose can\'t go in a link).';
    for (let i = 0; i < KINDS.length; i++) {
      if (maps[i].mapUrl) continue;
      const uploaded = [...(rules[i]?.entries() ?? [])].filter(([, v]) => v.image?.startsWith('data:')).map(([k]) => KINDS[i].keyLabel(k));
      if (uploaded.length) {
        return `To share, swap the uploaded picture${uploaded.length === 1 ? '' : 's'} in the ${KINDS[i].tab} mapping (${uploaded.join(', ')}) for picture URLs. Uploaded pictures can't go in a link.`;
      }
    }
    return null;
  });

  async function shareUrl() {
    const u = new URL(location.pathname, location.origin);
    const p = new URLSearchParams({ score: scoreUrl });
    const split = options.split.trim();
    if (options.splitBy === 'pitch' && split) p.set('split', split);
    if (options.splitBy === 'voice') p.set('splitby', 'voice');
    if (options.perLine) p.set('per', options.perLine);
    if (options.coalesce) p.set('coalesce', '1');
    if (selected.size) p.set('sel', await packText([...selected].join(' ')));
    // An unedited mapping that came from a URL is linked by URL; anything else travels inside the link.
    for (const [i, kind] of KINDS.entries()) {
      if (maps[i].mapUrl) p.set(kind.shareUrl, maps[i].mapUrl);
      else if (maps[i].mapText.trim()) p.set(kind.shareText, await packText(maps[i].mapText));
    }
    u.search = p.toString();
    return u.toString();
  }

  async function share(e) {
    const btn = e.currentTarget; // currentTarget is cleared once the handler awaits
    if (shareBlocker) return;
    copy(await shareUrl(), btn);
  }

  // ---------- example and startup ----------

  const EXAMPLE_MAPS = { melodic: 'examples/foods.txt', rhythmic: 'examples/rhythm-kodaly.txt' };
  function loadExample() {
    const s = pageUrl('examples/twinkle.musicxml');
    scoreUrlBox = s;
    loadScore(() => fetchBytes(s), 'example score', s);
    KINDS.forEach((kind, i) => {
      if (!EXAMPLE_MAPS[kind.id]) return;
      const m = pageUrl(EXAMPLE_MAPS[kind.id]);
      maps[i].url = m;
      loadMap(i, () => fetchText(m), 'example mapping', m);
    });
  }

  // Share links: ?score=<url>, and per mapping either a mapping URL or packed mapping text
  // (melodic: map / m; rhythmic: rmap / rm). Runs after the tabs' rule editors exist.
  onMount(async () => {
    const params = new URLSearchParams(location.search);
    if (params.get('split')) { options.split = params.get('split'); options.splitBy = 'pitch'; }
    if (params.get('splitby') === 'voice') options.splitBy = 'voice';
    if (['2', '3', '4', '6', '8'].includes(params.get('per'))) options.perLine = params.get('per');
    if (params.get('coalesce') === '1') options.coalesce = true;
    // A link that carries any mapping shows exactly what was shared: mappings it leaves out start empty.
    const shared = KINDS.some((k) => params.has(k.shareUrl) || params.has(k.shareText));
    KINDS.forEach((kind, i) => {
      if (params.get(kind.shareText)) {
        loadMap(i, () => unpackText(params.get(kind.shareText)), 'shared mapping', null, { persist: false });
      } else if (params.get(kind.shareUrl)) {
        const m = params.get(kind.shareUrl);
        maps[i].url = m;
        loadMap(i, () => fetchText(m), m, m, { persist: false });
      } else {
        setMapText(i, shared ? '' : (recall(kind.storeKey) ?? ''), 'external', { persist: !shared });
      }
    });
    if (params.get('score')) {
      const s = params.get('score');
      scoreUrlBox = s;
      const selection = params.get('sel') ? (await unpackText(params.get('sel')).catch(() => '')).split(' ').filter(Boolean) : [];
      loadScore(() => fetchBytes(s), s, s, { selection });
    }
  });
</script>

<Header />

<main>
  <section class="inputs">
    <ScorePanel onload={loadScore} status={scoreStatus} bind:url={scoreUrlBox} />
  </section>

  <p class="examples">No files handy? <button type="button" class="link" onclick={loadExample}>Load the example</button> (<i>Twinkle, Twinkle</i> with foods for the pitches and Kodály syllables for the rhythm).</p>

  <Engraved
    bind:this={engraved}
    xml={score?.xml}
    {selected}
    onselect={(ids) => (selected = ids)}
    onclear={() => (selected = new Set())}
  />

  <section class="inputs settings">
    <div class="panel" id="map-panel" bind:this={mapPanel}>
      <h2><span class="num">2</span> Mappings</h2>
      <!-- svelte-ignore a11y_interactive_supports_focus -->
      <div class="tabs" role="tablist" aria-label="Mappings" tabindex="-1" onkeydown={tabKeys}>
        {#each KINDS as kind, i}
          <button type="button" class="tab" role="tab" id="tab-{kind.id}" aria-controls="map-{kind.id}"
            aria-selected={activeTab === i} tabindex={activeTab === i ? 0 : -1}
            bind:this={tabEls[i]} onclick={() => (activeTab = i)}>{kind.tab}</button>
        {/each}
      </div>
      {#each KINDS as kind, i}
        <MappingTab
          {kind}
          bind:r={maps[i]}
          hidden={activeTab !== i}
          settext={(text, source) => setMapText(i, text, source)}
          onload={(getText, label, url) => loadMap(i, getText, label, url)}
          onready={(editor) => (editors[i] = editor)}
        />
      {/each}
    </div>
    <OptionsPanel bind:options {canVoice} />
  </section>

  {#if score}
    <section id="output">
      <div class="toolbar">
        <div class="score-meta">
          <h2>{score.title}</h2>
          <p>{[score.composer, `${score.parts.length} part${score.parts.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</p>
        </div>
        <div class="controls">
          <button type="button" disabled={!!shareBlocker} title={shareBlocker ?? 'Copy a link that opens this score with these mappings'} onclick={share}>Copy share link</button>
        </div>
      </div>
      {#if shareBlocker}<p class="share-hint">{shareBlocker}</p>{/if}
      <Warnings items={scoreWarnings} />
      <!-- Hovering a mapped note in any rendering lights up its source note(s) in the engraving. -->
      <div
        id="renderings"
        bind:this={renderingsEl}
        style:--per-line={perLineCss(options.perLine)}
        role="presentation"
        onpointerover={(e) => { const ev = e.target.closest('.ev'); engraved.highlight(ev ? ev.dataset.ids.split(' ') : null); }}
        onpointerleave={() => engraved.highlight(null)}
      >
        {#each KINDS as kind, i}
          <Rendering
            {kind}
            bind:out={outs[i]}
            ready={!!rules[i]?.size}
            error={maps[i].error}
            warnings={[...maps[i].warnings, ...results[i].warnings]}
            boxes={results[i].boxes}
            oncopy={(btn) => copy(asPlainText(score, rules[i], o, kind), btn)}
            onopen={() => openTab(i)}
          />
        {/each}
      </div>
    </section>
  {/if}

  <Help />
</main>

<footer>
  <p>Extractables is part of EPCME, Extractable Patterns in Choral Music Education. Supports MusicXML partwise and timewise scores. Engraving by <a href="https://www.verovio.org/">Verovio</a>.</p>
</footer>
