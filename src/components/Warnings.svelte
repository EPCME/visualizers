<script>
  let { items = [] } = $props();
</script>

{#if items.length}
  <div class="warnings">
    {#each items as w}<p>{w}</p>{/each}
  </div>
{/if}
