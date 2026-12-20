<script>
  /** A status line: { msg, kind } where kind is '', 'ok', 'warn' or 'error'. */
  let { status } = $props();
</script>

<p class="status {status.kind}" aria-live="polite">{status.msg}</p>
