<script lang="ts">
  // Player photo, or their initials when there is none.
  let { name, photo, size = 64 }: { name: string; photo?: Blob; size?: number } = $props()

  const initials = $derived(name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase())
  const url = $derived(photo ? URL.createObjectURL(photo) : '')
  $effect(() => () => { if (url) URL.revokeObjectURL(url) })
</script>

<span class="avatar" style:width="{size}px" style:height="{size * 1.2}px" style:font-size="{size * 0.34}px">
  {#if url}<img src={url} alt={name} />{:else}{initials}{/if}
</span>

<style>
  .avatar {
    flex-shrink: 0; border-radius: 14px; overflow: hidden; display: inline-flex; align-items: center; justify-content: center;
    background: linear-gradient(160deg, var(--navy-2), var(--navy)); color: #fff; font-weight: 800;
  }
  img { width: 100%; height: 100%; object-fit: cover; }
</style>
