<script lang="ts">
  import '../app.css';
  import { DEFAULT_CITY } from '$lib/config/city';
</script>

<!-- App Shell -->
<div class="min-h-screen bg-gray-50 flex flex-col">
  <header class="bg-gray-900 text-white shadow-md flex-shrink-0">
    <div class="max-w-screen-2xl mx-auto px-4 py-3 flex flex-wrap gap-4 items-center justify-between">
      <a href="/" class="flex items-center gap-3 hover:opacity-90" aria-label="LitterMap dashboard">
        <svg class="w-7 h-7 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
        </svg>
        <div>
          <span class="text-xl font-bold tracking-tight">LitterMap</span>
          <span class="ml-2 text-sm text-gray-400">{DEFAULT_CITY.name}</span>
        </div>
      </a>
      <nav aria-label="Main navigation" class="flex items-center gap-4 text-sm">
        <a href="/" class="text-gray-200 hover:text-white hover:underline">Dashboard</a>
        <a href="/missions" class="text-green-300 font-semibold hover:text-white hover:underline">Mission Planner</a>
        <a href="/pi-demo" class="text-gray-200 hover:text-white hover:underline">Pi AI Demo</a>
      </nav>
      <span class="text-xs text-gray-400 hidden xl:block">IBM AI Builders Challenge 2026</span>
    </div>
  </header>

  <div class="bg-amber-400 text-amber-900 text-center text-sm font-semibold py-1.5 px-4 flex-shrink-0" role="alert">
    📍 GPS-BASED MAPPING CONCEPT — Cincinnati locations and vehicle routes are simulated. The Raspberry Pi AI detection is real; recording live GPS coordinates is a planned next step.
  </div>

  <main class="flex-1 flex flex-col">
    <slot />
  </main>
</div>
