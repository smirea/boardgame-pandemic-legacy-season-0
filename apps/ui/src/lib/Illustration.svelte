<script lang="ts">
  let { src, label, lazy = false, onmissing }: {
    src: string; label: string; lazy?: boolean; onmissing?: () => void;
  } = $props();

  function failed() {
    if (onmissing) return onmissing();
    throw new Error(`Missing illustration ${src}`);
  }
</script>

<img
  {src}
  alt={label}
  loading={lazy ? "lazy" : "eager"}
  decoding="async"
  onerror={failed}
/>

<style>
  img { display: block; width: 100%; height: 100%; object-fit: contain; }
</style>
