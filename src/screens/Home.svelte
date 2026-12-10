<script lang="ts">
  import { deleteTournament, getLog, getPlayers, listTournaments, saveTournament } from '../lib/db'
  import { t } from '../lib/i18n.svelte'
  import { newTournament, statusOf, type Status } from '../lib/tournaments'
  import type { Tournament } from '../lib/types'
  import RestoreButton from './RestoreButton.svelte'

  interface Row { t: Tournament; status: Status; players: number; sold: number }
  let rows: Row[] | undefined = $state()

  async function load() {
    const list = await listTournaments()
    rows = await Promise.all(list.map(async (x) => {
      const { steps } = await getLog(x.id)
      return { t: x, status: statusOf(steps), players: (await getPlayers(x.id)).length, sold: steps.filter((s) => s.t === 'sold').length }
    }))
    rows.sort((a, b) => b.t.createdAt - a.t.createdAt)
  }
  load()

  async function create() {
    const x = newTournament()
    await saveTournament(x)
    location.hash = `#/t/${x.id}/setup`
  }

  async function remove(x: Tournament) {
    if (!confirm(t('home.confirmDelete', { name: x.name || t('home.untitled') }))) return
    await deleteTournament(x.id)
    load()
  }

  const open = (r: Row) => `#/t/${r.t.id}/${r.status === 'setup' ? 'setup' : r.status === 'live' ? 'auction' : 'results'}`
</script>

<main class="page narrow">
  <div class="spread">
    <h1>{t('home.title')}</h1>
    <button class="btn primary" onclick={create}>+ {t('home.new')}</button>
  </div>

  {#if rows && !rows.length}
    <div class="card empty">
      <h2>{t('home.emptyTitle')}</h2>
      <p class="muted">{t('home.emptyText')}</p>
    </div>
  {/if}

  {#each rows ?? [] as r (r.t.id)}
    <article class="card">
      <div class="spread">
        <h2>{r.t.name || t('home.untitled')}</h2>
        <span class="pill" class:live={r.status === 'live'} class:done={r.status === 'done'}>{t('status.' + r.status)}</span>
      </div>
      <div class="muted">{t('home.summary', { teams: r.t.teams.length, players: r.players, sold: r.sold })}</div>
      <div class="row">
        <a class="btn" class:dark={r.status !== 'done'} href={open(r)}>{t('home.open.' + r.status)}</a>
        <button class="btn danger-link" onclick={() => remove(r.t)}>{t('common.delete')}</button>
      </div>
    </article>
  {/each}

  <div class="row"><RestoreButton onrestored={load} /></div>
</main>

<style>
  .empty { text-align: center; padding: 40px 20px; }
  .empty p { margin: 0; }
</style>
