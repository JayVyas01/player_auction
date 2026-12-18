<script lang="ts">
  import { money } from '../lib/format'
  import { t } from '../lib/i18n.svelte'
  import { keepKnown, mapRows, readSheet, type Mapping, type Problem, type Sheet } from '../lib/importer'
  import { compress, fetchPhoto } from '../lib/photos'
  import { useSession } from '../lib/session.svelte'
  import { pickFile } from '../lib/share'
  import { deletePlayer } from '../lib/db'
  import type { Player } from '../lib/types'
  import Avatar from '../ui/Avatar.svelte'
  import Modal from '../ui/Modal.svelte'
  import Missing from './Missing.svelte'
  import PlayerForm from './PlayerForm.svelte'

  let { id }: { id: string } = $props()
  const box = useSession(() => id)
  const s = $derived(box.s)
  const started = $derived(s?.state.started ?? false)

  // ---- import ----
  let sheet: Sheet | undefined = $state()
  let mapping: Mapping = $state({ name: '', show: [] })
  const preview = $derived(sheet && mapping.name ? mapRows(sheet.rows, mapping, sheet.firstRow) : undefined)
  let lastProblems: Problem[] = $state([])

  async function chooseFile() {
    const file = await pickFile('.csv,.xlsx,.xls,text/csv')
    if (!file) return
    sheet = readSheet(await file.arrayBuffer())
    const find = (re: RegExp) => sheet!.headers.find((h) => re.test(h)) ?? ''
    mapping = {
      name: find(/name|नाम|નામ/i) || sheet.headers[0],
      photo: find(/photo|image|pic|फोटो|ફોટો/i) || undefined,
      basePrice: find(/base|price|कीमत|કિંમત/i) || undefined,
      show: [],
    }
    mapping.show = sheet.headers.filter((h) => h !== mapping.name && h !== mapping.photo && h !== mapping.basePrice)
  }

  async function doImport() {
    if (!s || !preview) return
    if (s.playerList.length && !confirm(t('players.confirmReplace', { n: s.playerList.length }))) return
    const players = keepKnown(preview.players, s.playerList, id)
    for (const p of s.playerList) await deletePlayer(p.id)
    s.players = {}
    for (const x of s.t.teams) if (!players.some((p) => p.id === x.captainId)) x.captainId = undefined
    s.t.columns = mapping.show
    await s.saveTournament()
    await s.savePlayers(players)
    lastProblems = preview.problems
    sheet = undefined
    downloadPhotos(players.filter((p) => p.photoUrl && !p.photo))
  }

  // ---- photos ----
  let progress = $state({ done: 0, total: 0 })
  const downloading = $derived(progress.done < progress.total)
  // Worked out from the saved players, so "Try again" is still there after closing the app.
  const failed = $derived(s?.playerList.filter((p) => p.photoUrl && !p.photo) ?? [])

  async function downloadPhotos(list: Player[]) {
    progress = { done: 0, total: list.length }
    const queue = [...list]
    const worker = async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        try {
          const photo = await fetchPhoto(p.photoUrl!)
          await s!.savePlayers([{ ...s!.players[p.id], photo }])
        } catch { /* stays in `failed` */ }
        progress.done++
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
  }

  const retry = () => downloadPhotos(failed)

  async function photoFolder(e: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(e.currentTarget.files ?? [])].filter((f) => f.type.startsWith('image/'))
    const byName = new Map(files.map((f) => [f.name.replace(/\.[^.]+$/, '').trim().toLowerCase(), f]))
    let matched = 0
    for (const p of s!.playerList) {
      const f = byName.get(p.name.trim().toLowerCase())
      if (!f) continue
      await s!.savePlayers([{ ...p, photo: await compress(f) }])
      matched++
    }
    alert(t('players.folderMatched', { n: matched, total: s!.playerList.length }))
    e.currentTarget.value = ''
  }

  // ---- add / edit ----
  let editing: Player | undefined = $state()
  const newPlayer = (): Player => ({
    id: crypto.randomUUID(), tournamentId: id, seq: Math.max(-1, ...s!.playerList.map((p) => p.seq)) + 1, name: '', fields: {},
  })

  async function savePlayer(p: Player, isNew: boolean) {
    if (isNew && started) await s!.addPlayer(p)
    else await s!.savePlayers([p])
    editing = undefined
  }

  async function removePlayer(p: Player) {
    await deletePlayer(p.id)
    delete s!.players[p.id]
    editing = undefined
  }

  const isCaptain = (p: Player) => s!.t.teams.some((x) => x.captainId === p.id)
</script>

{#if box.missing}<Missing />{/if}
{#if s}
<main class="page">
  <div class="spread">
    <div>
      <div class="muted">{s.t.name || t('home.untitled')}</div>
      <h1>{t('players.title', { n: s.playerList.length })}</h1>
    </div>
    <div class="row">
      {#if !started}<button class="btn dark" onclick={chooseFile}>{t('players.import')}</button>{/if}
      <button class="btn" onclick={() => (editing = newPlayer())}>+ {t('players.add')}</button>
      <label class="btn quiet">{t('players.photoFolder')}
        <input type="file" accept="image/*" multiple webkitdirectory hidden onchange={photoFolder} /></label>
    </div>
  </div>

  {#if started}<p class="note">{t('players.lateNote')}</p>{/if}

  {#if downloading}
    <div class="card" role="status">
      <div>{t('players.downloading', { done: progress.done, total: progress.total })}</div>
      <progress max={progress.total} value={progress.done}></progress>
    </div>
  {/if}
  {#if failed.length && !downloading}
    <div class="note spread" role="alert">
      <span>{t('players.photosFailed', { n: failed.length })}</span>
      <button class="btn" onclick={retry}>{t('players.retry')}</button>
    </div>
  {/if}
  {#if lastProblems.length}
    <div class="card">
      <div class="spread"><h2>{t('players.problems')}</h2><button class="btn link" onclick={() => (lastProblems = [])}>{t('common.close')}</button></div>
      <ul class="problems">{#each lastProblems as pr}<li>{t('players.problem.' + pr.reason, { row: pr.row })}</li>{/each}</ul>
    </div>
  {/if}

  {#if !s.playerList.length}
    <div class="card empty">
      <h2>{t('players.emptyTitle')}</h2>
      <p class="muted">{t('players.emptyText')}</p>
    </div>
  {:else}
    <div class="card table-wrap">
      <table class="list">
        <thead><tr>
          <th></th><th>{t('players.name')}</th>
          {#each s.t.columns as c}<th>{c}</th>{/each}
          <th class="num">{t('setup.basePrice')}</th><th></th>
        </tr></thead>
        <tbody>
          {#each s.playerList as p (p.id)}
            <tr>
              <td><Avatar name={p.name} photo={p.photo} size={40} /></td>
              <td><b>{p.name}</b>{#if isCaptain(p)} <span class="pill gold">{t('players.captain')}</span>{/if}
                {#if p.photoUrl && !p.photo && !downloading}<div class="small warn">{t('players.noPhoto')}</div>{/if}</td>
              {#each s.t.columns as c}<td>{p.fields[c]}</td>{/each}
              <td class="num">{money(p.basePrice ?? s.t.rules.basePrice)}</td>
              <td class="num"><button class="btn link" onclick={() => (editing = { ...p, fields: { ...p.fields } })}>{t('players.edit')}</button></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  <a class="btn" href="#/t/{id}/{started ? 'auction' : 'setup'}">← {started ? t('players.backAuction') : t('players.backSetup')}</a>
</main>

{#if sheet}
  <Modal title={t('players.importTitle')} onclose={() => (sheet = undefined)}>
    <div class="grid">
      <label class="field">{t('players.nameColumn')}
        <select bind:value={mapping.name}>{#each sheet.headers as h}<option>{h}</option>{/each}</select></label>
      <label class="field">{t('players.photoColumn')}
        <select bind:value={mapping.photo}><option value={undefined}>{t('players.none')}</option>{#each sheet.headers as h}<option>{h}</option>{/each}</select></label>
      <label class="field">{t('players.baseColumn')}
        <select bind:value={mapping.basePrice}><option value={undefined}>{t('players.none')}</option>{#each sheet.headers as h}<option>{h}</option>{/each}</select></label>
    </div>
    <fieldset>
      <legend>{t('players.showColumns')}</legend>
      <div class="checks">
        {#each sheet.headers.filter((h) => h !== mapping.name && h !== mapping.photo && h !== mapping.basePrice) as h}
          <label class="check"><input type="checkbox" value={h} bind:group={mapping.show} /> {h}</label>
        {/each}
      </div>
    </fieldset>
    {#if preview}
      <p class="muted">{t('players.previewCount', { n: preview.players.length, problems: preview.problems.length })}</p>
      <div class="table-wrap">
        <table class="list">
          <thead><tr><th>{t('players.name')}</th>{#each mapping.show as c}<th>{c}</th>{/each}<th class="num">{t('setup.basePrice')}</th></tr></thead>
          <tbody>{#each preview.players.slice(0, 5) as p}
            <tr><td>{p.name}</td>{#each mapping.show as c}<td>{p.fields[c]}</td>{/each}<td class="num">{p.basePrice ? money(p.basePrice) : '—'}</td></tr>
          {/each}</tbody>
        </table>
      </div>
      <button class="btn primary" disabled={!preview.players.length} onclick={doImport}>{t('players.importN', { n: preview.players.length })}</button>
    {/if}
  </Modal>
{/if}

{#if editing}
  <PlayerForm player={editing} columns={s!.t.columns} isNew={!s!.players[editing.id]}
    canDelete={!started && !!s!.players[editing.id] && !isCaptain(editing)}
    onsave={savePlayer} ondelete={removePlayer} onclose={() => (editing = undefined)} />
{/if}
{/if}

<style>
  .empty { text-align: center; padding: 40px 20px; }
  .empty p { margin: 0; }
  .problems { margin: 0; padding-left: 22px; color: var(--warn); }
  .warn { color: var(--warn); }
  progress { width: 100%; height: 12px; accent-color: var(--accent); }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
  fieldset { border: 0; padding: 0; margin: 0; }
  legend { font-weight: 700; font-size: 16px; margin-bottom: 6px; }
  .checks { display: flex; flex-wrap: wrap; gap: 4px 18px; }
  .check { display: flex; gap: 8px; align-items: center; min-height: 44px; }
  .check input { width: 20px; height: 20px; }
</style>
