<script lang="ts">
  import { money } from '../lib/format'
  import { t } from '../lib/i18n.svelte'
  import { useSession } from '../lib/session.svelte'
  import Avatar from '../ui/Avatar.svelte'

  let { id }: { id: string } = $props()
  const box = useSession(() => id)
  const s = $derived(box.s)
  const st = $derived(s?.state)
  const current = $derived(st?.queue[0] ? s!.players[st.queue[0]] : undefined)
  const last = $derived(s?.steps.at(-1))
  const colors = ['#e8492f', '#f2b134', '#3b6fd8', '#1f9d6b', '#8a4fd1', '#d13b7a', '#0f8fa3', '#c2702a']
</script>

{#if s && st}
<div class="screen">
  <section class="stage">
    <div class="top"><b>{s.t.name}</b>{#if st.started && !st.ended}<span>{t('auction.round', { n: st.round })}</span>{/if}</div>
    <div class="card-big">
      {#if current}
        <Avatar name={current.name} photo={current.photo} size={260} />
        <div class="info">
          <div class="now">{t('auction.now')}</div>
          <div class="name">{current.name}</div>
          <div class="facts">{s.t.columns.map((c) => current.fields[c]).filter(Boolean).join(' · ')}</div>
          <div class="base">{t('setup.basePrice')} <b>{money(current.basePrice ?? s.t.rules.basePrice)}</b></div>
        </div>
      {:else}
        <div class="name">{st.ended ? t('auction.ended') : st.started ? t('auction.roundDone', { n: st.round }) : t('auction.notStarted')}</div>
      {/if}
      {#if last?.t === 'sold'}
        {#key s.steps.length}
          <div class="flash">{t('auction.flash', { name: s.players[last.player]?.name ?? '', team: s.t.teams.find((x) => x.id === last.team)?.name ?? '', price: money(last.price) })}</div>
        {/key}
      {/if}
    </div>
  </section>
  <section class="purses">
    <div class="top">{t('bigscreen.purse')}</div>
    {#each s.t.teams as x, i (x.id)}
      {@const ts = st.teams[x.id]}
      <div class="purse">
        <div class="line"><b>{x.name}</b><span><b>{money(ts.purse)}</b> <small>· {ts.players.length}/{s.t.rules.maxSquad}</small></span></div>
        <span class="bar"><span style:width="{(100 * ts.purse) / s.t.rules.budget}%" style:background={colors[i % colors.length]}></span></span>
      </div>
    {/each}
  </section>
</div>
{/if}

<style>
  .screen {
    min-height: 100vh; background: var(--navy); color: #fff; padding: 32px 40px; display: flex; flex-wrap: wrap; gap: 32px;
    font-size: 22px;
  }
  .stage { flex: 1.3 1 560px; display: flex; flex-direction: column; gap: 20px; min-width: 0; }
  .purses { flex: 1 1 360px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; color: #c9cfe0; font-size: 20px; }
  .top b { color: #fff; }
  .card-big { flex: 1; background: #16244d; border-radius: 28px; padding: 36px 36px 110px; display: flex; flex-wrap: wrap; gap: 32px; align-items: center; position: relative; overflow: hidden; }
  .info { display: flex; flex-direction: column; gap: 16px; flex: 1 1 280px; min-width: 0; }
  .now { font-size: 18px; font-weight: 700; color: var(--gold); letter-spacing: 0.12em; }
  .name { font-size: 64px; font-weight: 800; line-height: 1.05; }
  .facts { font-size: 26px; color: #c9cfe0; }
  .base { color: #c9cfe0; } .base b { color: #fff; font-size: 34px; }
  .flash {
    position: absolute; right: 28px; bottom: 28px; background: var(--accent); border-radius: 16px; padding: 14px 22px;
    font-weight: 800; transform: rotate(-3deg); box-shadow: 0 8px 24px rgb(0 0 0 / 0.3); animation: pop 0.4s ease-out;
  }
  @keyframes pop { from { transform: rotate(-3deg) scale(0.6); opacity: 0; } }
  .purse { background: #16244d; border-radius: 14px; padding: 10px 18px; display: flex; flex-direction: column; gap: 6px; }
  .line { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-size: 20px; }
  small { color: #c9cfe0; font-size: 15px; }
  .bar { height: 6px; background: #24346a; border-radius: 3px; overflow: hidden; display: block; }
  .bar span { display: block; height: 100%; }
  @media (prefers-reduced-motion: reduce) { .flash { animation: none; } }
</style>
