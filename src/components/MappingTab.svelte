<script>
  import { onMount } from 'svelte';
  import { mountEditor, rowsToText } from '../lib/editor.js';
  import { fetchText, pageUrl } from '../lib/io.js';
  import DropZone from './DropZone.svelte';
  import Status from './Status.svelte';

  /**
   * One mapping's editor (a tab panel).
   * r: { mapText, status, url } for this mapping; settext(text, source) changes it ('editor', 'textarea' or 'external');
   * onload(getText, label, url|null) loads it from a file or URL; onready(editor) hands over the rule editor,
   * so loaded mappings can be shown as rows.
   */
  let { kind, r = $bindable(), hidden, settext, onload, onready } = $props();

  let rulesEl;
  let editor;
  onMount(() => {
    editor = mountEditor(rulesEl, (rows) => settext(rowsToText(rows), 'editor'), { normalise: kind.normalise, ...kind.editor });
    onready(editor);
  });

  let preset = $state('');
  async function pickPreset() {
    if (!preset) return;
    const url = pageUrl(preset);
    const label = kind.presets.find((p) => p.url === preset)?.label;
    preset = ''; // back to "Choose…", so the same preset can be picked again after editing
    r.url = url;
    await onload(() => fetchText(url), `preset: ${label}`, url);
  }

  const blankRow = (key = '') => ({ key, kind: 'text', text: '', image: null });
  function addRule() {
    editor.addRows([blankRow()]);
    editor.focusRow(editor.getRows().length - 1);
  }
  function addStarter() {
    const have = new Set(editor.getRows().map((row) => kind.normalise(row.key)));
    const first = editor.getRows().length;
    editor.addRows(kind.editor.starter.keys.filter((k) => !have.has(kind.normalise(k))).map((k) => blankRow(k)));
    editor.focusRow(first);
  }

  // "Clear all" turns into "Undo clear" for a few seconds.
  let clearedBackup = $state(null);
  let clearTimer;
  function clearAll() {
    clearTimeout(clearTimer);
    if (clearedBackup != null) { // second click within the window: undo
      settext(clearedBackup, 'external');
      clearedBackup = null;
      return;
    }
    if (!editor.getRows().length) return;
    clearedBackup = r.mapText;
    settext('', 'external');
    clearTimer = setTimeout(() => { clearedBackup = null; }, 8000);
  }

  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([r.mapText], { type: 'text/plain' }));
    a.download = `${kind.id}-mapping.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
</script>

<div class="map-body" role="tabpanel" id="map-{kind.id}" aria-labelledby="tab-{kind.id}" {hidden}>
  <p class="hint">{kind.hint} Build the rules below, or load a mapping file. <a href="#help">Format help</a></p>
  <label class="preset-row">Start from a preset
    <select bind:value={preset} onchange={pickPreset}>
      <option value="">Choose…</option>
      {#each kind.presets as p}<option value={p.url}>{p.label}</option>{/each}
    </select>
  </label>
  <div><div class="rules" bind:this={rulesEl} aria-label="Mapping rules"></div></div>
  <div class="rule-actions">
    <button type="button" class="secondary" onclick={addRule}>+ Add rule</button>
    <button type="button" class="secondary" title={kind.editor.starter.title} onclick={addStarter}>{kind.editor.starter.label}</button>
    <button type="button" class="secondary" onclick={download}>Download mapping</button>
    <button type="button" class="link danger" onclick={clearAll}>{clearedBackup != null ? 'Undo clear' : 'Clear all'}</button>
  </div>
  <details class="m-load">
    <summary>Load a mapping file</summary>
    <DropZone accept=".txt,.json,.map,text/plain,application/json" onfile={(f) => onload(() => f.text(), f.name)} />
    <form class="url-row" onsubmit={(e) => {
      e.preventDefault();
      const url = r.url.trim();
      if (url) onload(() => fetchText(url), url, url);
    }}>
      <input type="url" bind:value={r.url} placeholder="…or paste a URL to a mapping file" aria-label="Mapping file URL">
      <button type="submit">Load</button>
    </form>
  </details>
  <details class="m-edit">
    <summary>Edit as text</summary>
    <textarea spellcheck="false" rows="10" aria-label="Mapping text" value={r.mapText} oninput={(e) => settext(e.currentTarget.value, 'textarea')}></textarea>
  </details>
  <Status status={r.status} />
</div>
