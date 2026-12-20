<script>
  import Warnings from './Warnings.svelte';

  /**
   * One rendering's output card. The mapped view itself is drawn by App (render.js) into `out.root` and
   * `out.legend`, so every rendering can be measured together.
   * ready: whether the mapping has rules; error: whether it couldn't be read; result: { warnings, boxes } from drawing.
   */
  let { kind, out = $bindable(), ready, error, warnings = [], boxes = false, oncopy, onopen } = $props();
</script>

<article class="rendering" id="rendering-{kind.id}">
  <div class="r-head">
    <h3 class="r-title">{kind.title}</h3>
    {#if ready && !boxes}
      <button type="button" class="secondary r-copy" onclick={(e) => oncopy(e.currentTarget)}>Copy as text</button>
    {/if}
  </div>
  {#if !ready}
    <p class="r-empty">
      {error ? `The ${kind.tab} mapping couldn't be read.` : `No rules in the ${kind.tab} mapping yet.`}
      <button type="button" class="link" onclick={onopen}>Open the {kind.tab} mapping</button>
    </p>
  {/if}
  <Warnings items={warnings} />
  <div class="legend r-legend" bind:this={out.legend} hidden={!ready}></div>
  <div bind:this={out.root} hidden={!ready}></div>
</article>
