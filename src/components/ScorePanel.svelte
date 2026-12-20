<script>
  import DropZone from './DropZone.svelte';
  import Status from './Status.svelte';
  import { fetchBytes } from '../lib/io.js';

  /** onload(getBytes, label, url|null) loads a score. `url` is the URL box, bindable so examples and links can fill it. */
  let { onload, status, url = $bindable('') } = $props();
</script>

<div class="panel" id="score-panel">
  <h2><span class="num">1</span> Score</h2>
  <p class="hint">A MusicXML file: <code>.musicxml</code>, <code>.xml</code>, or compressed <code>.mxl</code>.</p>
  <DropZone
    accept=".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml"
    onfile={(f) => onload(() => f.arrayBuffer(), f.name)}
  />
  <form class="url-row" onsubmit={(e) => {
    e.preventDefault();
    const u = url.trim();
    if (u) onload(() => fetchBytes(u), u, u);
  }}>
    <input type="url" bind:value={url} placeholder="…or paste a URL to a MusicXML file" aria-label="Score URL">
    <button type="submit">Load</button>
  </form>
  <Status {status} />
</div>
