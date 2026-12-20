<script>
  import { onMount } from 'svelte';
  import { mountEngraver } from '../lib/engrave.js';
  import Status from './Status.svelte';

  /**
   * The engraved score, where notes are selected.
   * xml: the score to engrave; selected: Set of note ids; onselect(ids) when the reader changes the selection.
   */
  let { xml, selected, onselect, onclear } = $props();

  let container;
  let engraver = $state.raw(null);
  let status = $state({ msg: '', kind: '' });
  let boxMode = $state(false);

  onMount(() => {
    engraver = mountEngraver(container, {
      onSelect: (ids) => onselect(ids),
      onStatus: (msg, kind = '') => (status = { msg, kind }),
    });
  });

  $effect(() => { if (engraver && xml) engraver.render(xml); });
  $effect(() => { engraver?.setSelection(selected); });
  $effect(() => { engraver?.setBoxMode(boxMode); });

  /** Light up these note ids in the score (or none). */
  export function highlight(ids) {
    engraver?.highlight(ids);
  }

  const n = $derived(selected.size);
</script>

<section class="engraved" hidden={!xml}>
  <div class="sel-bar">
    <p class="hint"><b>Select notes</b> by <span class="fine">clicking them, or by dragging a box around several</span><span class="coarse">tapping them, or turn on <i>Box select</i> and drag over several</span>.
      <span id="sel-count">{n ? `${n} note${n === 1 ? '' : 's'} selected: only ${n === 1 ? 'it is' : 'these are'} shown below.` : 'No notes selected, so every note is mapped.'}</span>
    </p>
    <button type="button" class="secondary coarse" id="box-mode" aria-pressed={boxMode} onclick={() => (boxMode = !boxMode)}>
      {boxMode ? 'Box select: on (drag to select)' : 'Box select'}
    </button>
    <button type="button" class="secondary" id="sel-clear" hidden={!n} onclick={onclear}>Clear selection</button>
  </div>
  <div bind:this={container} class="engraving" aria-label="Engraved score"></div>
  <Status {status} />
</section>
