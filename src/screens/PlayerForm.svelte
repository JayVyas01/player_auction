<script lang="ts">
  import { untrack } from 'svelte'
  import { parseAmount } from '../lib/format'
  import { t } from '../lib/i18n.svelte'
  import { compress } from '../lib/photos'
  import type { Player } from '../lib/types'
  import Avatar from '../ui/Avatar.svelte'
  import Modal from '../ui/Modal.svelte'

  let { player, columns, isNew, canDelete, onsave, ondelete, onclose }: {
    player: Player; columns: string[]; isNew: boolean; canDelete: boolean
    onsave: (p: Player, isNew: boolean) => void; ondelete: (p: Player) => void; onclose: () => void
  } = $props()

  // The form edits its own copy; the parent passes a fresh player each time it opens.
  let p = $state(untrack(() => player))
  let base = $state(untrack(() => player.basePrice?.toString() ?? ''))
  const baseOk = $derived(!base.trim() || parseAmount(base) !== null)

  async function setPhoto(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0]
    if (f) p.photo = await compress(f)
  }

  function save(e: SubmitEvent) {
    e.preventDefault()
    if (!p.name.trim() || !baseOk) return
    const amount = base.trim() ? parseAmount(base)! : undefined
    onsave({ ...$state.snapshot(p), photo: p.photo, name: p.name.trim(), basePrice: amount }, isNew)
  }
</script>

<Modal title={isNew ? t('players.add') : t('players.edit')} {onclose}>
  <form onsubmit={save}>
    <div class="row">
      <Avatar name={p.name || '?'} photo={p.photo} size={72} />
      <label class="btn quiet">{t('players.choosePhoto')}<input type="file" accept="image/*" hidden onchange={setPhoto} /></label>
    </div>
    <label class="field">{t('players.name')}<input bind:value={p.name} required /></label>
    {#each columns as c}
      <label class="field">{c}<input bind:value={p.fields[c]} /></label>
    {/each}
    <label class="field">{t('setup.basePrice')}<span class="hint">{t('players.baseHint')}</span>
      <input bind:value={base} inputmode="numeric" aria-invalid={!baseOk} /></label>
    {#if !baseOk}<p class="note">{t('players.badPrice')}</p>{/if}
    <div class="spread">
      {#if canDelete}<button type="button" class="btn danger-link" onclick={() => ondelete(p)}>{t('common.delete')}</button>{:else}<span></span>{/if}
      <button class="btn primary">{t('common.save')}</button>
    </div>
  </form>
</Modal>

<style>
  form { display: flex; flex-direction: column; gap: 14px; overflow-y: auto; }
</style>
