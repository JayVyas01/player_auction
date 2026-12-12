<script lang="ts">
  import type { Snippet } from 'svelte'
  import { t } from '../lib/i18n.svelte'

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props()
  let dialog: HTMLDialogElement
  $effect(() => dialog.showModal())
</script>

<dialog bind:this={dialog} onclose={onclose} aria-label={title}>
  <div class="spread">
    <h2>{title}</h2>
    <button class="btn link" onclick={() => dialog.close()}>{t('common.close')}</button>
  </div>
  {@render children()}
</dialog>

<style>
  dialog {
    border: 0; border-radius: 20px; padding: 20px; width: min(720px, calc(100vw - 24px)); max-height: calc(100vh - 32px);
    flex-direction: column; gap: 16px; box-shadow: 0 20px 60px rgb(15 27 61 / 0.3);
  }
  dialog[open] { display: flex; }
  dialog::backdrop { background: rgb(15 27 61 / 0.5); }
</style>
