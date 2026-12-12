<script lang="ts">
  let { src, label, lazy = false }: { src: string; label: string; lazy?: boolean } = $props();
</script>

<img
  {src}
  alt={label}
  loading={lazy ? "lazy" : "eager"}
  decoding="async"
  onerror={() => { throw new Error(`Missing print ${src}`); }}
/>

<style>
  img { display: block; width: 100%; height: 100%; object-fit: contain; }
</style>
