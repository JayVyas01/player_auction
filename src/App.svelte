<script lang="ts">
  import type { Component } from 'svelte'
  import { i18n, languages, setLang, t, type Lang } from './lib/i18n.svelte'
  import Home from './screens/Home.svelte'
  import Setup from './screens/Setup.svelte'
  import Players from './screens/Players.svelte'
  import Auction from './screens/Auction.svelte'
  import BigScreen from './screens/BigScreen.svelte'
  import Results from './screens/Results.svelte'

  // #/t/:id/<name> → screen
  const screens: Record<string, Component<{ id: string }>> = { setup: Setup, players: Players, auction: Auction, screen: BigScreen, results: Results }

  let hash = $state(location.hash)
  $effect(() => {
    const onChange = () => (hash = location.hash)
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  })

  // #/t/:id/:screen
  const route = $derived.by(() => {
    const m = hash.match(/^#\/t\/([^/]+)\/(\w+)$/)
    return m && screens[m[2]] ? { id: m[1], Screen: screens[m[2]] } : null
  })
  const isBigScreen = $derived(hash.endsWith('/screen'))
</script>

{#if !isBigScreen}
  <header>
    <a href="#/" class="brand"><img src="./favicon.svg" alt="" />{t('app.name')}</a>
    <select aria-label="Language" value={i18n.lang} onchange={(e) => setLang(e.currentTarget.value as Lang)}>
      {#each Object.entries(languages) as [code, name]}
        <option value={code}>{name}</option>
      {/each}
    </select>
  </header>
{/if}

{#if route}
  <route.Screen id={route.id} />
{:else}
  <Home />
{/if}

<style>
  header {
    display: flex; align-items: center; justify-content: space-between;
    padding: 10px var(--gap); background: var(--navy); color: white;
  }
  .brand { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; font-weight: 700; }
  .brand img { width: 32px; height: 32px; }
  select {
    min-height: 44px; padding: 0 12px; border-radius: 10px; border: 0;
    background: rgb(255 255 255 / 0.12); color: white;
  }
  option { color: var(--ink); }
</style>
