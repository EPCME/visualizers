<script>
  /** A file picker that also takes a dropped file. */
  let { accept, onfile, label = 'Choose a file or drop it here' } = $props();
  let over = $state(false);
</script>

<label
  class={["drop", { over }]}
  ondragover={(e) => { e.preventDefault(); over = true; }}
  ondragleave={() => (over = false)}
  ondrop={(e) => {
    e.preventDefault();
    over = false;
    const f = e.dataTransfer.files[0];
    if (f) onfile(f);
  }}
>
  <input type="file" {accept} onchange={(e) => { const f = e.currentTarget.files[0]; if (f) onfile(f); }}>
  <span>{label}</span>
</label>
