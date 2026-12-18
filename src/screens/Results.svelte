<script lang="ts">
  import { toBackup } from '../lib/backup'
  import { resultsFile, resultsRows, topBuys } from '../lib/exporter'
  import { money } from '../lib/format'
  import { t } from '../lib/i18n.svelte'
  import { useSession } from '../lib/session.svelte'
  import { fileSafe, shareOrDownload } from '../lib/share'
  import type { Id } from '../lib/types'
  import Missing from './Missing.svelte'

  let { id }: { id: string } = $props()
  const box = useSession(() => id)
  const s = $derived(box.s)
  const st = $derived(s?.state)

  let kind: 'xlsx' | 'csv' = $state('xlsx')
  let openTeam: Id | undefined = $state()

  const bought = $derived(st ? Object.values(st.teams).flatMap((x) => x.players) : [])
  const captains = $derived(new Set(s?.t.teams.map((x) => x.captainId)))
  const sales = $derived(bought.filter((p) => !captains.has(p.id)))
  const top = $derived(s && st ? topBuys(s.t, s.players, st) : [])

  function share() {
    const rows = resultsRows(s!.t, s!.players, st!, t)
    shareOrDownload(resultsFile(rows, kind, s!.t.name), `${fileSafe(s!.t.name)}-results.${kind}`)
  }
  async function backup() {
    const text = await toBackup($state.snapshot(s!.t), s!.playerList, $state.snapshot(s!.steps))
    shareOrDownload(new Blob([text], { type: 'application/json' }), `${fileSafe(s!.t.name)}-backup.json`)
  }
  function markCaptain(team: Id, pid: Id) {
    s!.t.teams.find((x) => x.id === team)!.captainId = pid
    s!.saveTournament()
  }
</script>

{#if box.missing}<Missing />{/if}
{#if s && st}
<main class="page">
  <div class="spread">
    <div>
      <div class="muted">{s.t.name} · {st.ended ? t('status.done') : t('status.live')}</div>
      <h1>{t('results.title')}</h1>
    </div>
    <div class="row no-print">
      <button class="btn primary" onclick={share}>{t('results.share')}</button>
      <div class="switch" role="group" aria-label={t('results.fileType')}>
        <button aria-pressed={kind === 'xlsx'} onclick={() => (kind = 'xlsx')}>Excel</button>
        <button aria-pressed={kind === 'csv'} onclick={() => (kind = 'csv')}>CSV</button>
      </div>
      <button class="btn" onclick={() => print()}>{t('results.print')}</button>
      <button class="btn quiet" onclick={backup}>{t('results.backup')}</button>
    </div>
  </div>
  <p class="muted small no-print">{t('results.fileHint')}</p>

  <div class="stats">
    <div class="stat dark"><span>{t('results.sold')}</span><b>{sales.length}</b></div>
    <div class="stat"><span>{t('results.unsoldCount')}</span><b>{st.unsold.length + st.queue.length}</b></div>
    <div class="stat"><span>{t('results.spent')}</span><b>{money(bought.reduce((a, p) => a + p.price, 0))}</b></div>
    <div class="stat"><span>{t('results.highest')}</span><b>{money(top[0]?.price ?? 0)}</b></div>
  </div>

  {#if top.length}
    <section class="card">
      <h2>{t('results.top')}</h2>
      <ol class="top">
        {#each top as b, i}
          <li><span class="rank" class:podium={i < 3}>{i + 1}</span><span class="who"><b>{b.name}</b><span class="muted">{b.team}</span></span><b>{money(b.price)}</b></li>
        {/each}
      </ol>
    </section>
  {/if}

  <section class="card">
    <h2>{t('auction.teams')}</h2>
    <div class="table-wrap">
      <table class="list teams">
        <thead><tr>
          <th>{t('results.team')}</th><th>{t('setup.captain')}</th>
          <th class="num">{t('results.players')}</th><th class="num">{t('results.spentCol')}</th><th class="num">{t('results.purseLeft')}</th>
        </tr></thead>
        {#each s.t.teams as x (x.id)}
          {@const ts = st.teams[x.id]}
          {@const isOpen = openTeam === x.id}
          <tbody>
            <tr>
              <td><button class="open" aria-expanded={isOpen} onclick={() => (openTeam = isOpen ? undefined : x.id)}>
                <span class="chev" class:down={isOpen} aria-hidden="true">▸</span>{x.name}</button></td>
              <td>{x.captainId ? s.players[x.captainId]?.name : '—'}</td>
              <td class="num">{ts.players.length}/{s.t.rules.maxSquad}</td>
              <td class="num">{money(s.t.rules.budget - ts.purse)}</td>
              <td class="num"><b>{money(ts.purse)}</b></td>
            </tr>
            {#if isOpen}
              <tr><td colspan="5" class="inner-cell">
                <table class="list inner">
                  <thead><tr><th>{t('players.name')}</th><th class="num">{t('results.price')}</th>
                    {#if s.t.rules.captainMode === 'auction'}<th></th>{/if}</tr></thead>
                  <tbody>
                    {#each [...ts.players].sort((a, b) => Number(b.id === x.captainId) - Number(a.id === x.captainId) || b.price - a.price) as p (p.id)}
                      <tr>
                        <td>{s.players[p.id]?.name}{#if x.captainId === p.id} <span class="pill gold">{t('players.captain')}</span>{/if}</td>
                        <td class="num">{money(p.price)}</td>
                        {#if s.t.rules.captainMode === 'auction'}
                          <td class="num">{#if x.captainId !== p.id}<button class="btn link" onclick={() => markCaptain(x.id, p.id)}>{t('results.makeCaptain')}</button>{/if}</td>
                        {/if}
                      </tr>
                    {:else}
                      <tr><td colspan="3" class="muted">{t('auction.noPlayers')}</td></tr>
                    {/each}
                  </tbody>
                </table>
              </td></tr>
            {/if}
          </tbody>
        {/each}
      </table>
    </div>
  </section>

  <a class="btn no-print" href="#/t/{id}/auction">← {t('players.backAuction')}</a>
</main>
{/if}

<style>
  .switch { display: flex; border: 2px solid var(--ink); border-radius: 12px; overflow: hidden; min-height: 52px; }
  .switch button { border: 0; background: var(--card); padding: 0 16px; font-weight: 700; cursor: pointer; }
  .switch button[aria-pressed='true'] { background: var(--navy); color: #fff; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
  .stat { background: var(--card); border-radius: 16px; padding: 16px; box-shadow: var(--shadow); display: flex; flex-direction: column; }
  .stat span { font-size: 15px; color: var(--muted); }
  .stat b { font-size: 30px; font-weight: 800; }
  .stat.dark { background: var(--navy); color: #fff; } .stat.dark span { color: #c9cfe0; }
  .top { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); column-gap: 32px; }
  .top li { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid #f0ece4; }
  .rank { width: 32px; height: 32px; flex-shrink: 0; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; background: var(--bg); }
  .rank.podium { background: var(--gold); color: var(--navy); }
  .who { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; column-gap: 8px; }
  .teams { min-width: 560px; }
  .open { min-height: 48px; border: 0; background: none; padding: 0; font-weight: 800; display: flex; align-items: center; gap: 10px; cursor: pointer; text-align: left; }
  .chev { display: inline-block; width: 18px; color: var(--muted); transition: transform 0.15s; }
  .chev.down { transform: rotate(90deg); }
  .inner-cell { padding: 0 10px 14px 38px; border-top: 0; }
  .inner { max-width: 520px; background: var(--soft); border-radius: 12px; }
</style>
