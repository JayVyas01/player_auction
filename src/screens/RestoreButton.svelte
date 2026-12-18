<script lang="ts">
  import { fromBackup } from '../lib/backup'
  import { saveLog, savePlayers, saveTournament } from '../lib/db'
  import { t } from '../lib/i18n.svelte'
  import { pickFile } from '../lib/share'

  let { onrestored }: { onrestored: () => void } = $props()
  let error = $state('')

  async function restore() {
    const file = await pickFile('.json,application/json')
    if (!file) return
    try {
      const b = await fromBackup(await file.text())
      await saveTournament(b.t)
      await savePlayers(b.players)
      await saveLog(b.t.id, b.steps, 0)
      error = ''
      onrestored()
    } catch {
      error = t('home.badBackup')
    }
  }
</script>

<button class="btn link" onclick={restore}>{t('home.restore')}</button>
{#if error}<p class="note" role="alert">{error}</p>{/if}
