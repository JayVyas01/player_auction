<script lang="ts">
  import { money, parseAmount } from '../lib/format'
  import { t } from '../lib/i18n.svelte'
  import type { Session } from '../lib/session.svelte'
  import type { Id } from '../lib/types'
  import Modal from '../ui/Modal.svelte'

  let { session: s, editable }: { session: Session; editable: boolean } = $props()

  const colors = ['#e8492f', '#f2b134', '#3b6fd8', '#1f9d6b', '#8a4fd1', '#d13b7a', '#0f8fa3', '#c2702a']
  const budget = $derived(s.t.rules.budget)

  let openTeam: Id | undefined = $state()
  let editing: { index: number; team: Id; price: string } | undefined = $state()
  let error = $state('')

  const saleIndex = (pid: Id) => s.steps.findLastIndex((x) => x.t === 'sold' && x.player === pid)

  async function saveEdit() {
    const amount = parseAmount(editing!.price)
    if (amount === null) return (error = t('auction.badPrice'))
    const refused = await s.editSale(editing!.index, editing!.team, amount)
    if (refused) return (error = t('refusal.' + refused.error))
    editing = undefined
    error = ''
  }
</script>

<div class="spread head"><h2>{t('auction.teams')}</h2><span class="muted small">{t('setup.teamsHint', { budget: money(budget), squad: s.t.rules.maxSquad })}</span></div>
{#each s.t.teams as x, i (x.id)}
  {@const ts = s.state.teams[x.id]}
  <button class="row-btn" onclick={() => (openTeam = x.id)}>
    <span class="spread">
      <b class="team"><span class="dot" style:background={colors[i % colors.length]}></span>{x.name}</b>
      <b>{money(ts.purse)}</b>
    </span>
    <span class="bar-line">
      <span class="bar"><span style:width="{(100 * ts.purse) / budget}%" style:background={colors[i % colors.length]}></span></span>
      <span class="muted small">{t('auction.count', { n: ts.players.length, max: s.t.rules.maxSquad })}</span>
    </span>
  </button>
{/each}

{#if openTeam}
  {@const x = s.t.teams.find((y) => y.id === openTeam)!}
  <Modal title={x.name} onclose={() => { openTeam = undefined; editing = undefined; error = '' }}>
    <p class="muted">{t('auction.teamLine', { n: s.state.teams[x.id].players.length, max: s.t.rules.maxSquad, purse: money(s.state.teams[x.id].purse) })}</p>
    <div class="table-wrap">
      <table class="list">
        <thead><tr><th>{t('players.name')}</th><th class="num">{t('results.price')}</th><th></th></tr></thead>
        <tbody>
          {#each s.state.teams[x.id].players as p (p.id)}
            {@const index = saleIndex(p.id)}
            <tr>
              <td>{s.players[p.id]?.name}{#if x.captainId === p.id} <span class="pill gold">{t('players.captain')}</span>{/if}</td>
              <td class="num">{money(p.price)}</td>
              <td class="num">{#if editable && index >= 0}
                <button class="btn link" onclick={() => (editing = { index, team: x.id, price: String(p.price) })}>{t('players.edit')}</button>
              {/if}</td>
            </tr>
            {#if editing?.index === index && index >= 0}
              <tr><td colspan="3">
                <div class="row edit">
                  <label class="field">{t('auction.soldTo')}
                    <select bind:value={editing.team}>{#each s.t.teams as y}<option value={y.id}>{y.name}</option>{/each}</select></label>
                  <label class="field">{t('auction.finalPrice')}<input bind:value={editing.price} inputmode="numeric" /></label>
                  <button class="btn primary" onclick={saveEdit}>{t('common.save')}</button>
                </div>
                {#if error}<p class="note" role="alert">{error}</p>{/if}
              </td></tr>
            {/if}
          {:else}
            <tr><td colspan="3" class="muted">{t('auction.noPlayers')}</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </Modal>
{/if}

<style>
  .head { margin-bottom: 4px; }
  .row-btn {
    width: 100%; border: 0; border-bottom: 1px solid #ece8df; background: none; padding: 10px 0; cursor: pointer; text-align: left;
    display: flex; flex-direction: column; gap: 6px;
  }
  .team { display: flex; align-items: center; gap: 8px; }
  .dot { width: 12px; height: 12px; border-radius: 4px; flex-shrink: 0; }
  .bar-line { display: flex; align-items: center; gap: 10px; }
  .bar { flex: 1; height: 6px; background: #ece8df; border-radius: 3px; overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 3px; }
  .edit { align-items: flex-end; }
  .edit .field { flex: 1 1 160px; }
</style>
