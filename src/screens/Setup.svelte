<script lang="ts">
  import { t } from '../lib/i18n.svelte'
  import { useSession } from '../lib/session.svelte'
  import { problems } from '../lib/tournaments'
  import Missing from './Missing.svelte'

  let { id }: { id: string } = $props()
  const box = useSession(() => id)
  const s = $derived(box.s)

  const steps = ['setup.step.rules', 'setup.step.players', 'setup.step.teams', 'setup.step.start']
  const key = $derived('setup-step-' + id)
  let step = $state(0)
  $effect(() => { try { step = Number(sessionStorage.getItem(key)) || 0 } catch {} })
  function go(n: number) {
    step = n
    try { sessionStorage.setItem(key, String(n)) } catch {}
    scrollTo(0, 0)
  }

  const started = $derived(s?.state.started ?? false)
  const todo = $derived(s ? problems(s.t, s.playerList.length) : [])
  const save = () => s?.saveTournament()

  function addTeam() {
    s!.t.teams.push({ id: crypto.randomUUID(), name: '', captainPrice: 0 })
    save()
  }
  function removeTeam(i: number) {
    s!.t.teams.splice(i, 1)
    save()
  }
  async function start() {
    const refused = await s!.start()
    if (!refused) location.hash = `#/t/${id}/auction`
  }
</script>

{#if box.missing}<Missing />{/if}
{#if s}
<main class="page narrow">
  <div>
    <div class="muted">{s.t.name || t('home.untitled')}</div>
    <h1>{t('setup.title')}</h1>
  </div>

  <ol class="stepper">
    {#each steps as label, i}
      <li class:on={i === step} class:past={i < step}>
        <button onclick={() => go(i)}><span class="bar"></span>{i + 1} · {t(label)}</button>
      </li>
    {/each}
  </ol>

  {#if started}<p class="note">{t('setup.locked')}</p>{/if}

  <fieldset disabled={started} oninput={save} onchange={save}>
    {#if step === 0}
      <section class="card">
        <h2>{t('setup.step.rules')}</h2>
        <label class="field">{t('setup.name')}
          <input bind:value={s.t.name} placeholder={t('setup.namePlaceholder')} />
        </label>
        <div class="grid">
          <label class="field">{t('setup.budget')}<span class="hint">{t('setup.budgetHint')}</span>
            <input type="number" min="1" inputmode="numeric" bind:value={s.t.rules.budget} /></label>
          <label class="field">{t('setup.basePrice')}<span class="hint">{t('setup.basePriceHint')}</span>
            <input type="number" min="0" inputmode="numeric" bind:value={s.t.rules.basePrice} /></label>
          <label class="field">{t('setup.maxSquad')}<span class="hint">{t('setup.maxSquadHint')}</span>
            <input type="number" min="1" inputmode="numeric" bind:value={s.t.rules.maxSquad} /></label>
          <label class="field">{t('setup.bidStep')}<span class="hint">{t('setup.bidStepHint')}</span>
            <input type="number" min="0" inputmode="numeric" bind:value={s.t.rules.bidStep} /></label>
        </div>
        <label class="field">{t('setup.captains')}
          <select bind:value={s.t.rules.captainMode}>
            <option value="upfront">{t('setup.captains.upfront')}</option>
            <option value="auction">{t('setup.captains.auction')}</option>
          </select>
        </label>
      </section>
    {:else if step === 1}
      <section class="card">
        <h2>{t('setup.step.players')}</h2>
        <p class="muted">{t('setup.playersCount', { n: s.playerList.length })}</p>
        <a class="btn dark" href="#/t/{id}/players">{t('setup.openPlayers')}</a>
      </section>
    {:else if step === 2}
      <section class="card">
        <div class="spread">
          <h2>{t('setup.step.teams')}</h2>
          <span class="muted">{t('setup.teamsHint', { budget: s.t.rules.budget.toLocaleString('en-IN'), squad: s.t.rules.maxSquad })}</span>
        </div>
        {#each s.t.teams as team, i (team.id)}
          <div class="team">
            <label class="field">{t('setup.teamName')}
              <input bind:value={team.name} placeholder={t('setup.teamPlaceholder', { n: i + 1 })} /></label>
            {#if s.t.rules.captainMode === 'upfront'}
              <label class="field">{t('setup.captain')}
                <select bind:value={team.captainId} class:missing={!team.captainId}>
                  <option value={undefined}>{s.playerList.length ? t('setup.chooseCaptain') : t('setup.addPlayersFirst')}</option>
                  {#each s.playerList as p (p.id)}
                    {@const takenBy = s.t.teams.find((o) => o !== team && o.captainId === p.id)}
                    <option value={p.id} disabled={!!takenBy}>{p.name}{takenBy ? ` (${takenBy.name})` : ''}</option>
                  {/each}
                </select></label>
              <label class="field price">{t('setup.captainPrice')}
                <input type="number" min="0" inputmode="numeric" bind:value={team.captainPrice} /></label>
            {/if}
            <button class="btn quiet remove" aria-label={t('setup.removeTeam')} onclick={() => removeTeam(i)}>×</button>
          </div>
        {/each}
        <button class="btn quiet add" onclick={addTeam}>+ {t('setup.addTeam')}</button>
      </section>
    {:else}
      <section class="card">
        <h2>{t('setup.order')}</h2>
        <label class="field">{t('setup.orderKind')}
          <select value={s.t.order.kind} onchange={(e) => {
            const kind = e.currentTarget.value
            s.t.order = kind === 'column'
              ? { kind, column: s.t.columns[0] ?? '', dir: 'asc', shuffleWithin: false }
              : { kind: kind as 'file' | 'random' }
          }}>
            <option value="file">{t('setup.order.file')}</option>
            <option value="random">{t('setup.order.random')}</option>
            <option value="column" disabled={!s.t.columns.length}>{t('setup.order.column')}</option>
          </select>
        </label>
        {#if s.t.order.kind === 'column'}
          <div class="grid">
            <label class="field">{t('setup.order.which')}
              <select bind:value={s.t.order.column}>
                {#each s.t.columns as c}<option value={c}>{c}</option>{/each}
              </select></label>
            <label class="field">{t('setup.order.dir')}
              <select bind:value={s.t.order.dir}>
                <option value="asc">{t('setup.order.asc')}</option>
                <option value="desc">{t('setup.order.desc')}</option>
              </select></label>
          </div>
          <label class="check"><input type="checkbox" bind:checked={s.t.order.shuffleWithin} /> {t('setup.order.shuffle')}</label>
        {/if}
      </section>
    {/if}
  </fieldset>

  {#if step === 3 && !started}
    <section class="card">
      {#if todo.length}
        <h2>{t('setup.beforeStart')}</h2>
        <ul class="todo">{#each todo as k}<li>{t(k)}</li>{/each}</ul>
      {:else}
        <p class="note ok">{t('setup.ready')}</p>
      {/if}
      <button class="btn primary big" disabled={todo.length > 0} onclick={start}>{t('setup.start')}</button>
    </section>
  {:else if step === 3}
    <a class="btn dark" href="#/t/{id}/auction">{t('setup.goAuction')}</a>
  {/if}

  <div class="spread">
    {#if step > 0}<button class="btn" onclick={() => go(step - 1)}>← {t(steps[step - 1])}</button>{:else}<span></span>{/if}
    {#if step < 3}<button class="btn dark" onclick={() => go(step + 1)}>{t('setup.next', { step: t(steps[step + 1]) })} →</button>{/if}
  </div>
</main>
{/if}

<style>
  fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
  .stepper { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .stepper button {
    width: 100%; border: 0; background: none; padding: 0 0 6px; text-align: left; cursor: pointer;
    display: flex; flex-direction: column; gap: 8px; font-size: 15px; font-weight: 600; color: var(--muted);
  }
  .bar { height: 6px; border-radius: 3px; background: var(--line); }
  .past button { color: var(--ok); } .past .bar { background: #1f9d6b; }
  .on button { color: var(--ink); font-weight: 800; } .on .bar { background: var(--accent); }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
  .team { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; padding-bottom: 14px; border-bottom: 1px solid #ece8df; }
  .team .field { flex: 1 1 220px; }
  .team .price { flex: 0 1 140px; }
  .remove { width: 52px; padding: 0; font-size: 22px; color: var(--muted); }
  .add { border-style: dashed; border-color: #c9c3b6; }
  select.missing { border-color: var(--gold); background: #fffaf0; }
  .check { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .check input { width: 22px; height: 22px; }
  .todo { margin: 0; padding-left: 22px; color: var(--warn); }
  .big { min-height: 64px; font-size: 20px; }
</style>
