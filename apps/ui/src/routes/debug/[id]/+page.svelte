<script lang="ts">
  import StubWorkbenchDebug from "#lib/debug/StubWorkbenchDebug.svelte";

  let { data } = $props();
</script>

<StubWorkbenchDebug slug={data.slug} />
