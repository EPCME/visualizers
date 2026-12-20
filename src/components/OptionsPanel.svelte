<script>
  /** The view options. canVoice: whether the score has voices to split by. */
  let { options = $bindable(), canVoice } = $props();
  let splitInput = $state();
</script>

<div class="panel options" id="options-panel">
  <h2><span class="num">3</span> Options</h2>
  <div class="controls">
    <label><input type="checkbox" bind:checked={options.names}> Show note names</label>
    <label><input type="checkbox" bind:checked={options.rests}> Show rests</label>
    <label><input type="checkbox" bind:checked={options.mergeTies}> Merge tied notes</label>
    <label title="Show 2 or more repeated notes of the same pitch in a row as one"><input type="checkbox" bind:checked={options.coalesce}> Coalesce repeated notes</label>
    <label>Split
      <select bind:value={options.splitBy} onchange={() => { if (options.splitBy === 'pitch') queueMicrotask(() => splitInput?.focus()); }}>
        <option value="">No split</option>
        <option value="pitch">At pitches</option>
        {#if canVoice}<option value="voice" title="One section per voice in the score">By voice</option>{/if}
      </select>
      <input type="text" id="opt-split" bind:this={splitInput} bind:value={options.split} placeholder="e.g. C4, G5" size="10"
        autocomplete="off" spellcheck="false" aria-label="Pitches to split at" hidden={options.splitBy !== 'pitch'}>
    </label>
    <label>Layout
      <select bind:value={options.layout}>
        <option value="measures">By measure</option>
        <option value="flow">Continuous text</option>
      </select>
    </label>
    <label title="Every section and part uses the same columns, so a measure is in the same place in each. Columns are never so narrow that a measure's notes wrap, so you may get fewer than you pick.">Measures per line
      <select bind:value={options.perLine} disabled={options.layout === 'flow'}>
        <option value="">Auto</option>
        {#each ['2', '3', '4', '6', '8'] as n}<option value={n}>{n}</option>{/each}
      </select>
    </label>
  </div>
</div>
