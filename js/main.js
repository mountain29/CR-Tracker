document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('cr_max16_theme');
  if (savedTheme === 'light') {
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.add('dark');
  }

  document.getElementById('btnThemeToggle').addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('cr_max16_theme', isDark ? 'dark' : 'light');
  });

  const savedLang = localStorage.getItem('cr_max16_lang');
  currentLang = (savedLang === 'en' || savedLang === 'vi') ? savedLang : 'vi';

  document.getElementById('btnLangToggle').addEventListener('click', () => {
    currentLang = currentLang === 'vi' ? 'en' : 'vi';
    localStorage.setItem('cr_max16_lang', currentLang);
    applyLanguageToStaticUI();
  });

  const tabApiMode = document.getElementById('tabApiMode');
  const tabJsonMode = document.getElementById('tabJsonMode');
  const apiSearchWrapper = document.getElementById('apiSearchWrapper');
  const jsonManualPanel = document.getElementById('jsonManualPanel');

  function setActiveSourceTab(mode) {
    const activeClass = 'px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm transition';
    const inactiveClass = 'px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition';

    tabApiMode.className = mode === 'api' ? activeClass : inactiveClass;
    tabJsonMode.className = mode === 'json' ? activeClass : inactiveClass;

    if (mode === 'json') {
      jsonManualPanel.classList.remove('hidden');
      apiSearchWrapper.classList.add('hidden');
    } else {
      apiSearchWrapper.classList.remove('hidden');
      jsonManualPanel.classList.add('hidden');
    }
  }

  tabApiMode.addEventListener('click', () => setActiveSourceTab('api'));
  tabJsonMode.addEventListener('click', () => setActiveSourceTab('json'));

  document.getElementById('btnClearResults').addEventListener('click', () => {
    clearPlayerData();
  });

  document.getElementById('apiSearchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const tag = document.getElementById('playerTagInput').value;
    fetchPlayerFromApi(tag);
  });

  document.getElementById('btnParseJson').addEventListener('click', () => {
    const rawText = document.getElementById('manualJsonTextarea').value.trim();
    if (!rawText) {
      showToast(t('toastEmptyJson'), 'warning');
      return;
    }
    try {
      const parsed = JSON.parse(rawText);
      processPlayerPayload(parsed);
      showToast(t('toastParsedJson'), 'success');
    } catch (err) {
      showToast(t('toastInvalidJson'), 'error');
    }
  });

  document.getElementById('cardSearchInput').addEventListener('input', (e) => {
    appState.filters.search = e.target.value;
    renderCardsTable();
  });

  document.getElementById('statusFilterSelect').addEventListener('change', (e) => {
    appState.filters.status = e.target.value;
    renderCardsTable();
  });

  document.getElementById('sortSelect').addEventListener('change', (e) => {
    appState.filters.sort = e.target.value;
    renderCardsTable();
  });

  document.querySelectorAll('.rarity-pill').forEach(btn => {
    btn.addEventListener('click', () => setRarityFilter(btn.dataset.rarity));
  });

  document.getElementById('btnCopySummary').addEventListener('click', () => {
    if (!appState.hasData) return;
    const p = appState.playerData;
    const s = appState.rarityStats;
    const tStats = appState.totals;
    const report = [
      `CR // Lv.16 Tracker — ${p.name} (${p.tag})`,
      `${t('metricProgressTitle')}: ${tStats.overallPercent}% (${tStats.maxedCards}/${tStats.totalCardsInGame} Max 16)`,
      `• Common: -${fmtNum(s.common.totalCopiesMissing)} (${s.common.percentComplete}%)`,
      `• Rare: -${fmtNum(s.rare.totalCopiesMissing)} (${s.rare.percentComplete}%)`,
      `• Epic: -${fmtNum(s.epic.totalCopiesMissing)} (${s.epic.percentComplete}%)`,
      `• Legendary: -${fmtNum(s.legendary.totalCopiesMissing)} (${s.legendary.percentComplete}%)`,
      `• Champion: -${fmtNum(s.champion.totalCopiesMissing)} (${s.champion.percentComplete}%)`,
      `${t('metricGoldTitle')}: ${fmtNum(tStats.goldNeededAll)}`
    ].join('\n');
    copyTextHelper(report, t('toastCopiedSummary'));
  });

  applyLanguageToStaticUI();
  setActiveSourceTab('api');
});
