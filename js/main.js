const attachEvoAndHeroInfoFn =
  typeof window !== "undefined" && typeof window.attachEvoAndHeroInfo === "function"
    ? window.attachEvoAndHeroInfo
    : null;
const renderEvoHeroBadgeFn =
  typeof window !== "undefined" && typeof window.renderEvoHeroBadge === "function"
    ? window.renderEvoHeroBadge
    : null;
const renderEvoHeroSummaryStripFn =
  typeof window !== "undefined" && typeof window.renderEvoHeroSummaryStrip === "function"
    ? window.renderEvoHeroSummaryStrip
    : null;

function enrichAndRenderEvoHero() {
  if (!appState.hasData || !Array.isArray(appState.processedCards)) return;

  const attachFn = attachEvoAndHeroInfoFn || window.attachEvoAndHeroInfo;
  const badgeFn = renderEvoHeroBadgeFn || window.renderEvoHeroBadge;
  const stripFn = renderEvoHeroSummaryStripFn || window.renderEvoHeroSummaryStrip;

  const rawSourceCards = Array.isArray(appState.playerData?.cards)
    ? appState.playerData.cards
    : [];
  const rawById = new Map();
  const rawByName = new Map();
  rawSourceCards.forEach((rc) => {
    if (rc && rc.id != null) rawById.set(String(rc.id), rc);
    if (rc && rc.name) rawByName.set(String(rc.name).trim().toLowerCase(), rc);
  });

  if (typeof attachFn === "function") {
    const existingKeys = new Set(
      appState.processedCards.map((c) => `${String(c.id)}::${String(c.name || "").trim().toLowerCase()}`)
    );

    const enrichedCards = appState.processedCards.map((card) => {
      const matchedRaw =
        rawById.get(String(card.id)) ||
        rawByName.get(String(card.name || "").trim().toLowerCase()) ||
        card;
      return attachFn(card, matchedRaw);
    });

    // Nếu API/JSON có trả về thẻ Hero riêng lẻ mà chưa có trong appState.processedCards thì bổ sung vào
    rawSourceCards.forEach((rc) => {
      const rcName = String(rc?.name || "").trim();
      const isHeroRaw =
        Boolean(window.HERO_CATALOG && window.HERO_CATALOG[rcName]) || /^hero\s+/i.test(rcName);
      if (!isHeroRaw) return;
      const key = `${String(rc.id || rcName)}::${rcName.toLowerCase()}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        enrichedCards.push(
          attachFn(
            {
              id: rc.id || rcName,
              name: rcName,
              rarity: String(rc.rarity || "champion").toLowerCase(),
              unlocked: Number(rc.level || 0) > 0 || Number(rc.count || 0) > 0,
              trueLevel: Number(rc.level || 0),
              count: Number(rc.count || 0),
              missingCards: 0,
              excessCards: 0,
              goldNeeded: 0,
              progressPercent: 0,
              status: Number(rc.level || 0) > 0 ? "missing" : "locked"
            },
            rc
          )
        );
      }
    });

    appState.processedCards = enrichedCards;
  }

  const summaryContainer = document.getElementById("evoHeroSummary");
  if (summaryContainer && typeof stripFn === "function") {
    stripFn(summaryContainer, appState.processedCards, currentLang);
  }

  if (typeof badgeFn === "function") {
    document.querySelectorAll("[data-evo-hero-card-id]").forEach((el) => {
      const cardId = el.getAttribute("data-evo-hero-card-id");
      const targetCard = appState.processedCards.find((c) => String(c.id) === String(cardId));
      if (targetCard) {
        el.innerHTML = badgeFn(targetCard, currentLang);
      }
    });
  }
}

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
    enrichAndRenderEvoHero();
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
    const summaryContainer = document.getElementById("evoHeroSummary");
    if (summaryContainer) summaryContainer.innerHTML = "";
  });

  document.getElementById('apiSearchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tag = document.getElementById('playerTagInput').value;
    await fetchPlayerFromApi(tag);
    enrichAndRenderEvoHero();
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
      enrichAndRenderEvoHero();
      showToast(t('toastParsedJson'), 'success');
    } catch (err) {
      showToast(t('toastInvalidJson'), 'error');
    }
  });

  document.getElementById('cardSearchInput').addEventListener('input', (e) => {
    appState.filters.search = e.target.value;
    renderCardsTable();
    enrichAndRenderEvoHero();
  });

  document.getElementById('statusFilterSelect').addEventListener('change', (e) => {
    appState.filters.status = e.target.value;
    renderCardsTable();
    enrichAndRenderEvoHero();
  });

  document.getElementById('sortSelect').addEventListener('change', (e) => {
    appState.filters.sort = e.target.value;
    renderCardsTable();
    enrichAndRenderEvoHero();
  });

  document.querySelectorAll('.rarity-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      setRarityFilter(btn.dataset.rarity);
      enrichAndRenderEvoHero();
    });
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
  enrichAndRenderEvoHero();
});
