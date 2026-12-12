<script lang="ts">
  import { money, parseAmount } from '../lib/format'
  import { t } from '../lib/i18n.svelte'
  import { useSession } from '../lib/session.svelte'
  import type { Id, Refusal, Step } from '../lib/types'
  import Avatar from '../ui/Avatar.svelte'
  import Missing from './Missing.svelte'
  import TeamTable from './TeamTable.svelte'

  let { id }: { id: string } = $props()
  const box = useSession(() => id)
  const s = $derived(box.s)

  const st = $derived(s?.state)
  const current = $derived(st?.queue[0] ? s!.players[st.queue[0]] : undefined)
  const base = $derived(current?.basePrice ?? s?.t.rules.basePrice ?? 0)
  const step = $derived(s?.t.rules.bidStep || 500)
  const roundStart = $derived(s ? s.steps.findLastIndex((x) => x.t === 'start' || x.t === 'newRound') : -1)
  const doneInRound = $derived(s ? s.steps.slice(roundStart + 1).filter((x) => x.t === 'sold' || x.t === 'unsold').length : 0)

  let team: Id | undefined = $state()
  let price = $state('')
  let message: { text: string; ok: boolean } | undefined = $state()

  // A new player on the block: fresh price, no team picked.
  let shownFor: Id | undefined
  $effect(() => {
    if (current?.id === shownFor) return
    shownFor = current?.id
    price = String(base)
    team = undefined
  })

  const name = (pid: Id) => s?.players[pid]?.name ?? '?'
  const teamName = (tid: Id) => s?.t.teams.find((x) => x.id === tid)?.name ?? '?'
  const full = (tid: Id) => st!.teams[tid].players.length >= s!.t.rules.maxSquad

  function bump(by: number) {
    const now = parseAmount(price) ?? base
    price = String(Math.max(base, now + by))
  }

  async function run(stepToTake: Step, ok?: string) {
    const refused: Refusal | undefined = await s!.act(stepToTake)
    message = refused ? { text: t('refusal.' + refused.error), ok: false } : ok ? { text: ok, ok: true } : undefined
  }

  function sell() {
    const amount = parseAmount(price)
    if (!team) return (message = { text: t('auction.pickTeam'), ok: false })
    if (amount === null) return (message = { text: t('auction.badPrice'), ok: false })
    run({ t: 'sold', player: current!.id, team, price: amount },
      t('auction.soldMsg', { name: current!.name, team: teamName(team), price: money(amount) }))
  }

  const unsold = () => run({ t: 'unsold', player: current!.id }, t('auction.unsoldMsg', { name: current!.name }))

  const last = $derived(s?.steps.at(-1))
  const undoLabel = $derived.by(() => {
    if (last?.t === 'sold') return t('auction.undoSold', { name: name(last.player), team: teamName(last.team), price: money(last.price) })
    if (last?.t === 'unsold') return t('auction.undoUnsold', { name: name(last.player) })
    if (last?.t === 'end') return t('auction.undoEnd')
    if (last?.t === 'newRound') return t('auction.undoRound')
    return ''
  })
  async function undo() {
    await s!.undo()
    message = undefined
  }

  async function end() {
    if (confirm(t('auction.confirmEnd'))) await run({ t: 'end' })
  }

  const openBigScreen = () => open(`#/t/${id}/screen`, 'big-screen-' + id)
</script>

{#if box.missing}<Missing />{/if}
{#if s && st}
  {#if s.stale}
    <div class="stale" role="alert">{t('auction.stale')} <button class="btn" onclick={() => location.reload()}>{t('auction.reload')}</button></div>
  {/if}
  <main class="page">
    <div class="spread">
      <div class="row">
        <h1 class="title">{s.t.name}</h1>
        {#if st.started && !st.ended}<span class="pill gold">{t('auction.round', { n: st.round })}</span>{/if}
        {#if current}<span class="muted">{t('auction.playerOf', { n: doneInRound + 1, total: doneInRound + st.queue.length })}</span>{/if}
      </div>
      <div class="row">
        <button class="btn quiet" onclick={openBigScreen}>{t('auction.bigScreen')}</button>
        <a class="btn quiet" href="#/t/{id}/players">{t('auction.players')}</a>
        <a class="btn quiet" href="#/t/{id}/results">{t('auction.results')}</a>
      </div>
    </div>

    <div class="layout">
      <section class="main">
        {#if !st.started}
          <div class="card">
            <h2>{t('auction.notStarted')}</h2>
            <a class="btn dark" href="#/t/{id}/setup">{t('auction.toSetup')}</a>
          </div>
        {:else if st.ended}
          <div class="card">
            <h2>{t('auction.ended')}</h2>
            <div class="row">
              <a class="btn primary" href="#/t/{id}/results">{t('auction.seeResults')}</a>
              <button class="btn" onclick={undo}>{t('auction.undoEnd')}</button>
            </div>
          </div>
        {:else if !current}
          <div class="card">
            <h2>{t('auction.roundDone', { n: st.round })}</h2>
            {#if st.unsold.length}
              <p class="muted">{t('auction.unsoldLeft', { n: st.unsold.length })}</p>
              <button class="btn primary" onclick={() => s.newRound()}>{t('auction.nextRound', { n: st.round + 1, k: st.unsold.length })}</button>
            {:else}
              <p class="muted">{t('auction.allSold')}</p>
            {/if}
            <button class="btn" onclick={end}>{t('auction.end')}</button>
          </div>
        {:else}
          <div class="card player">
            <Avatar name={current.name} photo={current.photo} size={150} />
            <div class="info">
              <div class="now">{t('auction.now')}</div>
              <h2 class="name">{current.name}</h2>
              <div class="row tags">
                {#each s.t.columns.filter((c) => current.fields[c]) as c}
                  <span class="tag"><span class="muted small">{c}</span> <b>{current.fields[c]}</b></span>
                {/each}
              </div>
              <div class="muted">{t('setup.basePrice')} <b class="base">{money(base)}</b></div>
            </div>
          </div>

          <div class="card">
            <h2 class="label">{t('auction.soldTo')}</h2>
            <div class="teams">
              {#each s.t.teams as x (x.id)}
                <button class="team" class:on={team === x.id} disabled={full(x.id)} aria-pressed={team === x.id} onclick={() => (team = x.id)}>
                  <b>{x.name}</b>
                  <span class="small">{full(x.id) ? t('auction.full') : t('auction.left', { purse: money(st.teams[x.id].purse) })} · {st.teams[x.id].players.length}/{s.t.rules.maxSquad}</span>
                </button>
              {/each}
            </div>
            <div class="row bid">
              <label class="field">{t('auction.finalPrice')}
                <span class="stepper">
                  <button type="button" aria-label={t('auction.lower', { step: money(step) })} onclick={() => bump(-step)}>−</button>
                  <input bind:value={price} inputmode="numeric" aria-label={t('auction.finalPrice')} />
                  <button type="button" aria-label={t('auction.raise', { step: money(step) })} onclick={() => bump(step)}>+</button>
                </span>
              </label>
              <button class="btn primary sold" onclick={sell}>{t('auction.sold')}</button>
              <button class="btn unsold" onclick={unsold}>{t('auction.unsold')}</button>
            </div>
          </div>
        {/if}

        {#if message}<p class="note" class:ok={message.ok} role="status">{message.text}</p>{/if}

        {#if st.started}
          <div class="spread">
            {#if undoLabel}<button class="btn link" onclick={undo}>↶ {undoLabel}</button>{:else}<span></span>{/if}
            {#if !st.ended && current}<button class="btn danger-link" onclick={end}>{t('auction.end')}</button>{/if}
          </div>
        {/if}
      </section>

      <aside class="card side">
        <TeamTable session={s} editable={st.started && !st.ended} />
      </aside>
    </div>
  </main>
{/if}

<style>
  .stale { position: sticky; top: 0; z-index: 5; background: var(--gold); color: var(--navy); padding: 10px 16px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; font-weight: 700; }
  .title { font-size: 24px; }
  .layout { display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start; }
  .main { flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
  .side { flex: 1 1 340px; }
  .player { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 24px; }
  .info { display: flex; flex-direction: column; gap: 10px; flex: 1 1 240px; min-width: 0; }
  .now { font-size: 14px; font-weight: 800; color: var(--accent); letter-spacing: 0.08em; }
  .name { font-size: 42px; line-height: 1.05; }
  .tag { background: var(--bg); border-radius: 8px; padding: 6px 12px; font-size: 16px; }
  .base { color: var(--ink); font-size: 20px; }
  .label { font-size: 17px; }
  .teams { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
  .team {
    min-height: 64px; border-radius: 12px; border: 2px solid var(--line); background: var(--card); padding: 8px 10px;
    display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px; text-align: left; cursor: pointer;
  }
  .team.on { background: var(--navy); border-color: var(--navy); color: #fff; }
  .team:disabled { opacity: 0.45; cursor: not-allowed; }
  .bid { align-items: flex-end; gap: 14px; }
  .stepper { display: flex; height: 64px; border: 2px solid var(--ink); border-radius: 14px; overflow: hidden; background: var(--card); }
  .stepper button { width: 56px; border: 0; background: var(--bg); font-size: 28px; cursor: pointer; }
  .stepper input { width: 150px; border: 0; text-align: center; font-size: 28px; font-weight: 800; min-width: 0; }
  .sold { flex: 1 1 180px; min-height: 68px; font-size: 24px; letter-spacing: 0.04em; }
  .unsold { flex: 0 1 160px; min-height: 68px; font-size: 20px; }
  @media (max-width: 600px) {
    .name { font-size: 30px; }
    .bid .field { flex: 1 1 100%; }
    .stepper input { flex: 1; }
    .unsold { flex: 1 1 100%; }
  }
</style>
