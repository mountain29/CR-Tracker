let appState = {
  hasData: false,
  playerData: null,
  processedCards: [],
  rarityStats: {},
  totals: {
    totalCardsInGame: 0,
    maxedCards: 0,
    missingCardsAll: 0,
    goldNeededAll: 0,
    excessCardsAll: 0,
    overallPercent: 0
  },
  filters: {
    rarity: 'all',
    status: 'unmaxed',
    search: '',
    sort: 'missingDesc'
  }
};

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function applyLanguageToStaticUI() {
  document.documentElement.lang = currentLang;
  document.getElementById('btnLangToggle').textContent = currentLang.toUpperCase();
  document.getElementById('headerSubtitle').textContent = t('headerSubtitle');
  document.getElementById('playerTagInput').placeholder = t('playerTagPlaceholder');
  document.getElementById('btnFetchText').textContent = t('fetchBtn');
  document.getElementById('lblJsonHint').innerHTML = t('jsonHint');
  document.getElementById('btnParseJson').textContent = t('parseJsonBtn');

  document.getElementById('emptyStateTitle').textContent = t('emptyTitle');
  document.getElementById('emptyStateDesc').textContent = t('emptyDesc');

  document.getElementById('lblMaxedCardsPrefix').textContent = t('maxedCardsPrefix');
  document.getElementById('lblCopySummary').textContent = t('copySummaryBtn');
  document.getElementById('lblMetricCardsTitle').textContent = t('metricCardsTitle');
  document.getElementById('lblMetricCardsUnit').textContent = t('metricCardsUnit');
  document.getElementById('lblMetricGoldTitle').textContent = t('metricGoldTitle');
  document.getElementById('lblMetricGoldSub').textContent = t('metricGoldSub');
  document.getElementById('lblMetricProgressTitle').textContent = t('metricProgressTitle');
  document.getElementById('lblMetricProgressSub').textContent = t('metricProgressSub');
  document.getElementById('lblRaritySectionTitle').textContent = t('raritySectionTitle');
  document.getElementById('lblRarityClickHint').textContent = t('rarityClickHint');
  document.getElementById('pillAllRarity').textContent = t('pillAll');
  document.getElementById('cardSearchInput').placeholder = t('searchCardPlaceholder');

  const statusSel = document.getElementById('statusFilterSelect');
  statusSel.options[0].text = t('statusUnmaxed');
  statusSel.options[1].text = t('statusAll');
  statusSel.options[2].text = t('statusMissing');
  statusSel.options[3].text = t('statusReady');
  statusSel.options[4].text = t('statusMaxed');
  statusSel.options[5].text = t('statusLocked');

  const sortSel = document.getElementById('sortSelect');
  sortSel.options[0].text = t('sortMissingDesc');
  sortSel.options[1].text = t('sortMissingAsc');
  sortSel.options[2].text = t('sortLevelDesc');
  sortSel.options[3].text = t('sortLevelAsc');
  sortSel.options[4].text = t('sortRarity');
  sortSel.options[5].text = t('sortName');

  document.getElementById('thCard').textContent = t('thCard');
  document.getElementById('thRarity').textContent = t('thRarity');
  document.getElementById('thLevel').textContent = t('thLevel');
  document.getElementById('thOwned').textContent = t('thOwned');
  document.getElementById('thMissing').textContent = t('thMissing');
  document.getElementById('thGold').textContent = t('thGold');
  document.getElementById('thProgress').textContent = t('thProgress');

  if (appState.hasData) {
    renderAll();
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  const dotColors = {
    success: 'bg-emerald-500',
    error: 'bg-rose-500',
    info: 'bg-zinc-900 dark:bg-zinc-100',
    warning: 'bg-amber-500'
  };
  toast.className = `pointer-events-auto px-4 py-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.1] shadow-lg text-xs text-zinc-800 dark:text-zinc-200 flex items-center gap-2.5 transition-all duration-300`;
  toast.innerHTML = `
    <span class="w-2 h-2 rounded-full flex-shrink-0 ${dotColors[type] || dotColors.info}"></span>
    <div class="flex-1 leading-relaxed">${message}</div>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    setTimeout(() => toast.remove(), 250);
  }, 4000);
}

function copyTextHelper(text, successMsg = 'Đã sao chép!') {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
    showToast(successMsg, 'success');
  } catch (err) {
    showToast('Không thể sao chép tự động.', 'error');
  }
  document.body.removeChild(textarea);
}

function processPlayerPayload(data) {
  const rawCards = Array.isArray(data) ? data : (data && Array.isArray(data.cards) ? data.cards : null);
  if (!rawCards || rawCards.length === 0) {
    throw new Error('Missing cards array');
  }

  const normalizeKey = (str) => String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const playerCardMap = new Map();

  rawCards.forEach(c => {
    if (c.id) playerCardMap.set(Number(c.id), c);
    if (c.name) {
      playerCardMap.set(c.name.toLowerCase().trim(), c);
      playerCardMap.set(normalizeKey(c.name), c);
    }
  });

  const rawProcessed = [];
  const matchedRawIds = new Set();
  const matchedRawNames = new Set();

  ALL_GAME_CARDS.forEach(catalogCard => {
    const catalogNormName = catalogCard.name.toLowerCase().trim();
    const catalogStrictKey = normalizeKey(catalogCard.name);
    const found =
      playerCardMap.get(Number(catalogCard.id)) ||
      playerCardMap.get(catalogNormName) ||
      playerCardMap.get(catalogStrictKey);

    if (found) {
      if (found.id) matchedRawIds.add(Number(found.id));
      if (found.name) {
        matchedRawNames.add(found.name.toLowerCase().trim());
        matchedRawNames.add(normalizeKey(found.name));
      }
    }
    if (catalogCard.id) matchedRawIds.add(Number(catalogCard.id));
    matchedRawNames.add(catalogNormName);
    matchedRawNames.add(catalogStrictKey);

    rawProcessed.push(calculateCardRequirement(found || null, catalogCard));
  });

  rawCards.forEach(rawCard => {
    const normName = rawCard.name ? rawCard.name.toLowerCase().trim() : '';
    const strictKey = normalizeKey(rawCard.name);
    const byId = rawCard.id && matchedRawIds.has(Number(rawCard.id));
    const byName = (normName && matchedRawNames.has(normName)) || (strictKey && matchedRawNames.has(strictKey));

    if (!byId && !byName) {
      if (rawCard.id) matchedRawIds.add(Number(rawCard.id));
      if (normName) matchedRawNames.add(normName);
      if (strictKey) matchedRawNames.add(strictKey);
      rawProcessed.push(calculateCardRequirement(rawCard, null));
    }
  });

  // Chốt chặn cuối cùng: loại bỏ mọi thẻ trùng lặp trước khi tính tổng & render
  const seenFinalKeys = new Set();
  const processed = [];
  rawProcessed.forEach(card => {
    const finalKey = normalizeKey(card.name) || String(card.id);
    if (seenFinalKeys.has(finalKey)) return;
    seenFinalKeys.add(finalKey);
    processed.push(card);
  });

  const rarityStats = {};
  Object.keys(RARITY_CONFIG).forEach(rKey => {
    rarityStats[rKey] = {
      ...RARITY_CONFIG[rKey],
      totalCardsCount: 0,
      maxedCardsCount: 0,
      totalCopiesRequired: 0,
      totalCopiesMissing: 0,
      totalCopiesOwnedEffective: 0,
      totalExcessCards: 0,
      totalGoldMissing: 0,
      percentComplete: 0
    };
  });

  let totalMaxed = 0;
  let totalMissingAll = 0;
  let totalGoldAll = 0;
  let totalExcessAll = 0;
  let totalEffectiveAll = 0;
  let totalRequiredAll = 0;

  processed.forEach(card => {
    const stat = rarityStats[card.rarity];
    if (!stat) return;

    const fullCostPerCard = getTotalCardsFromStartToMax(card.rarity) + (card.unlocked ? 0 : 1);

    stat.totalCardsCount += 1;
    if (card.status === 'maxed') {
      stat.maxedCardsCount += 1;
      totalMaxed += 1;
    }

    stat.totalCopiesRequired += fullCostPerCard;
    stat.totalCopiesMissing += card.missingCards;
    stat.totalCopiesOwnedEffective += Math.max(0, fullCostPerCard - card.missingCards);
    stat.totalExcessCards += card.excessCards;
    stat.totalGoldMissing += card.goldNeeded;

    totalMissingAll += card.missingCards;
    totalGoldAll += card.goldNeeded;
    totalExcessAll += card.excessCards;
    totalEffectiveAll += Math.max(0, fullCostPerCard - card.missingCards);
    totalRequiredAll += fullCostPerCard;
  });

  Object.values(rarityStats).forEach(stat => {
    stat.percentComplete = stat.totalCopiesRequired > 0
      ? Math.round((stat.totalCopiesOwnedEffective / stat.totalCopiesRequired) * 1000) / 10
      : 100;
  });

  appState.playerData = Array.isArray(data)
    ? { name: 'Custom JSON', tag: '#JSON', expLevel: '-', trophies: '-', clan: null }
    : data;
  appState.hasData = true;
  appState.processedCards = processed;
  appState.rarityStats = rarityStats;
  appState.totals = {
    totalCardsInGame: processed.length,
    maxedCards: totalMaxed,
    missingCardsAll: totalMissingAll,
    goldNeededAll: totalGoldAll,
    excessCardsAll: totalExcessAll,
    overallPercent: totalRequiredAll > 0 ? Math.round((totalEffectiveAll / totalRequiredAll) * 1000) / 10 : 100
  };

  document.getElementById('emptyStateSection').classList.add('hidden');
  document.getElementById('resultsSection').classList.remove('hidden');
  renderAll();
}

function clearPlayerData() {
  appState.hasData = false;
  appState.playerData = null;
  appState.processedCards = [];
  document.getElementById('resultsSection').classList.add('hidden');
  document.getElementById('emptyStateSection').classList.remove('hidden');
}

function renderAll() {
  if (!appState.hasData || !appState.playerData) return;
  renderProfileAndTotals();
  renderRarityBentoGrid();
  renderCardsTable();
}

function renderProfileAndTotals() {
  const p = appState.playerData;
  const tStats = appState.totals;

  document.getElementById('playerName').textContent = p.name || t('unknownPlayer');
  document.getElementById('playerTagDisplay').textContent = p.tag || '#UNKNOWN';
  document.getElementById('playerKingLevel').textContent = p.expLevel ?? '-';
  document.getElementById('playerTrophies').textContent = typeof p.trophies === 'number' ? `${fmtNum(p.trophies)} 🏆` : '-';
  document.getElementById('playerClan').textContent = p.clan?.name || t('noClan');
  document.getElementById('playerMaxedCardsCount').textContent = `${tStats.maxedCards} / ${tStats.totalCardsInGame}`;

  document.getElementById('totalCardsNeededAll').textContent = fmtNum(tStats.missingCardsAll);
  document.getElementById('excessCardsSubtext').textContent = t('excessSubtext', fmtNum(tStats.excessCardsAll));
  document.getElementById('totalGoldNeeded').textContent = fmtNum(tStats.goldNeededAll);
  document.getElementById('overallPercentText').textContent = `${tStats.overallPercent}%`;
  document.getElementById('overallProgressBar').style.width = `${tStats.overallPercent}%`;
}

function renderRarityBentoGrid() {
  const container = document.getElementById('raritySummaryGrid');
  container.innerHTML = '';

  Object.values(appState.rarityStats)
    .sort((a, b) => a.order - b.order)
    .forEach(stat => {
      const isSelected = appState.filters.rarity === stat.key;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `text-left rounded-2xl p-4 bg-white dark:bg-surface-cardDark border transition flex flex-col justify-between gap-3 ${
        isSelected
          ? 'border-zinc-900 dark:border-zinc-300 ring-1 ring-zinc-900 dark:ring-zinc-300'
          : 'border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-400 dark:hover:border-white/[0.2]'
      }`;
      card.onclick = () => {
        setRarityFilter(appState.filters.rarity === stat.key ? 'all' : stat.key);
      };

      card.innerHTML = `
        <div class="flex items-center justify-between w-full">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full ${stat.dotClass}"></span>
            <span class="text-xs font-medium text-zinc-700 dark:text-zinc-300">${stat.label}</span>
          </div>
          <span class="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
            ${stat.maxedCardsCount}/${stat.totalCardsCount}
          </span>
        </div>

        <div>
          <div class="text-xl sm:text-2xl font-mono font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-zinc-100">
            ${stat.totalCopiesMissing === 0 ? '0' : fmtNum(stat.totalCopiesMissing)}
          </div>
          <div class="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5 flex items-center justify-between">
            <span>${t('rarityMissingLabel')}</span>
            <span class="font-mono">${fmtNum(stat.totalGoldMissing)} G</span>
          </div>
        </div>

        <div class="w-full space-y-1.5">
          <div class="w-full h-1 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div class="h-full rounded-full transition-all duration-500" style="${stat.barStyle} width: ${stat.percentComplete}%"></div>
          </div>
          <div class="flex justify-between items-center text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
            <span>${t('rarityProgressLabel')}</span>
            <span>${stat.percentComplete}%</span>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
}

function renderCardsTable() {
  const tbody = document.getElementById('cardsTableBody');
  const { rarity, status, search, sort } = appState.filters;
  const keyword = search.trim().toLowerCase();

  let filtered = appState.processedCards.filter(card => {
    if (rarity !== 'all' && card.rarity !== rarity) return false;
    if (status === 'unmaxed' && card.status === 'maxed') return false;
    if (status !== 'all' && status !== 'unmaxed' && card.status !== status) return false;
    if (keyword && !card.name.toLowerCase().includes(keyword)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === 'missingDesc') return b.missingCards - a.missingCards || a.name.localeCompare(b.name);
    if (sort === 'missingAsc') return a.missingCards - b.missingCards || b.trueLevel - a.trueLevel;
    if (sort === 'levelDesc') return b.trueLevel - a.trueLevel || b.count - a.count;
    if (sort === 'levelAsc') return a.trueLevel - b.trueLevel || a.count - b.count;
    if (sort === 'rarity') {
      return (RARITY_CONFIG[a.rarity]?.order || 9) - (RARITY_CONFIG[b.rarity]?.order || 9) || b.missingCards - a.missingCards;
    }
    return a.name.localeCompare(b.name);
  });

  document.getElementById('filteredCountBadge').textContent = `(${filtered.length})`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
          ${t('noMatchingCards')}
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(card => {
    const cfg = RARITY_CONFIG[card.rarity] || RARITY_CONFIG.common;

    const avatarHtml = card.iconUrl
      ? `<img src="${card.iconUrl}" alt="${card.name}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" class="w-8 h-9 object-contain rounded-md bg-zinc-100 dark:bg-zinc-900 p-0.5 flex-shrink-0" />
         <div style="display:none" class="w-8 h-9 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06] items-center justify-center font-mono font-semibold text-[11px] text-zinc-500 flex-shrink-0">${card.name.slice(0, 2).toUpperCase()}</div>`
      : `<div class="w-8 h-9 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-center font-mono font-semibold text-[11px] text-zinc-500 flex-shrink-0">${card.name.slice(0, 2).toUpperCase()}</div>`;

    let levelCellHtml = '';
    if (card.status === 'locked') {
      levelCellHtml = `<span class="text-xs font-mono text-rose-500">${t('cardLocked')}</span>`;
    } else if (card.status === 'maxed') {
      levelCellHtml = `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">Lv.16</span>`;
    } else {
      levelCellHtml = `<span class="text-xs font-mono text-zinc-700 dark:text-zinc-300">Lv.${card.trueLevel} <span class="text-zinc-400">→ 16</span></span>`;
    }

    let missingCellHtml = '';
    if (card.status === 'maxed') {
      missingCellHtml = `<span class="font-mono text-xs text-zinc-400">—</span>`;
    } else if (card.status === 'ready') {
      missingCellHtml = `<span class="font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">${t('cardReady')}</span>`;
    } else {
      missingCellHtml = `<span class="font-mono text-xs sm:text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">${fmtNum(Math.abs(Number(card.missingCards) || 0))}</span>`;
    }

    return `
      <tr class="hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition">
        <td class="py-2.5 px-4">
          <div class="flex items-center gap-3">
            ${avatarHtml}
            <div class="min-w-0">
              <div class="font-medium text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 truncate">${card.name}</div>
              <div class="flex items-center gap-1.5 sm:hidden mt-0.5">
                <span class="w-1.5 h-1.5 rounded-full ${cfg.dotClass}"></span>
                <span class="text-[11px] text-zinc-400">${cfg.label}</span>
              </div>
            </div>
          </div>
        </td>
        <td class="py-2.5 px-4 hidden sm:table-cell">
          <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${cfg.badgeClass}">
            <span class="w-1.5 h-1.5 rounded-full ${cfg.dotClass}"></span>
            ${cfg.label}
          </span>
        </td>
        <td class="py-2.5 px-4 whitespace-nowrap">
          ${levelCellHtml}
        </td>
        <td class="py-2.5 px-4 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums hidden md:table-cell">
          ${fmtNum(card.count)}${card.excessCards > 0 ? ` <span class="text-zinc-400">(+${fmtNum(card.excessCards)})</span>` : ''}
        </td>
        <td class="py-2.5 px-4 text-right whitespace-nowrap">
          ${missingCellHtml}
        </td>
        <td class="py-2.5 px-4 text-right font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums hidden lg:table-cell">
          ${card.goldNeeded > 0 ? fmtNum(card.goldNeeded) : '—'}
        </td>
        <td class="py-2.5 px-4 hidden sm:table-cell">
          <div class="flex items-center gap-2">
            <div class="flex-1 h-1 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div class="h-full rounded-full" style="${cfg.barStyle} width: ${card.progressPercent}%"></div>
            </div>
            <span class="text-[11px] font-mono text-zinc-400 w-9 text-right tabular-nums">${Math.round(card.progressPercent)}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function setRarityFilter(rarityKey) {
  appState.filters.rarity = rarityKey;
  document.querySelectorAll('.rarity-pill').forEach(btn => {
    if (btn.dataset.rarity === rarityKey) {
      btn.classList.add('bg-zinc-900', 'dark:bg-zinc-100', 'text-white', 'dark:text-zinc-900');
      btn.classList.remove('text-zinc-600', 'dark:text-zinc-400', 'hover:bg-zinc-100', 'dark:hover:bg-zinc-800/70');
    } else {
      btn.classList.remove('bg-zinc-900', 'dark:bg-zinc-100', 'text-white', 'dark:text-zinc-900');
      btn.classList.add('text-zinc-600', 'dark:text-zinc-400', 'hover:bg-zinc-100', 'dark:hover:bg-zinc-800/70');
    }
  });
  renderRarityBentoGrid();
  renderCardsTable();
}
