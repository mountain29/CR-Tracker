function hasHeroIconSignal(card) {
  if (!card) return false;

  // 1. Kiểm tra trực tiếp trên object thẻ hoặc rawCard
  const directIcon =
    card.rawCard?.iconUrls?.heroMedium ||
    card.iconUrls?.heroMedium ||
    card.heroMedium;
  if (typeof directIcon === "string" && directIcon.trim().length > 0) {
    return true;
  }

  // 2. Đối chiếu ngược lại trong appState.playerData.cards (phòng trường hợp processedCards chưa copy đủ iconUrls)
  if (typeof appState !== "undefined" && Array.isArray(appState.playerData?.cards)) {
    const cardId = Number(card.id ?? card.rawCard?.id);
    const cardName = String(card.name || "").trim().toLowerCase();
    const rawMatch = appState.playerData.cards.find(rc => {
      if (Number.isFinite(cardId) && Number(rc.id) === cardId) return true;
      return cardName && String(rc.name || "").trim().toLowerCase() === cardName;
    });
    const rawIcon = rawMatch?.iconUrls?.heroMedium;
    if (typeof rawIcon === "string" && rawIcon.trim().length > 0) {
      return true;
    }
  }

  return false;
}

/**
 * Kiểm tra trạng thái mở khóa Evo theo quy luật bitmask:
 * Bit 1 (evolutionLevel = 1 hoặc 3) => Có Evo.
 * Tuyệt đối không fallback sang card.hasEvo để tránh dính cờ cũ khi evolutionLevel = 2.
 */
function hasCardEvoBit(card) {
  if (!card) return false;
  const evoVal = Number(card.evolutionLevel ?? card.rawCard?.evolutionLevel ?? 0);
  return Number.isFinite(evoVal) && (evoVal & 1) === 1;
}

/**
 * Kiểm tra trạng thái mở khóa Hero theo quy luật bitmask:
 * Bit 2 (evolutionLevel = 2 hoặc 3) => Có Hero.
 */
function isHeroCardUnlocked(card) {
  if (!card) return false;
  const evoVal = Number(card.evolutionLevel ?? card.rawCard?.evolutionLevel ?? 0);
  if (Number.isFinite(evoVal) && (evoVal & 2) === 2) return true;
  if (card.isHeroUnlocked === true || card.heroUnlocked === true) return true;
  const numericFields = [
    card.heroLevel,
    card.hero_level,
    card.heroCount,
    card.hero_count,
    card.heroShards,
    card.hero_shards
  ];
  return numericFields.some(v => Number.isFinite(Number(v)) && Number(v) > 0);
}

// Danh sách tên thẻ Evo cần loại trừ nếu cần
const EXCLUDED_EVO_CARDS = new Set([]);

// Tùy chọn danh sách ID thẻ Hero bổ sung (nếu muốn đối chiếu trực tiếp theo card.id)
const HERO_CARD_IDS = new Set([]);

function matchesHeroId(card) {
  if (!card || HERO_CARD_IDS.size === 0) return false;
  const cardId = Number(card.id ?? card.rawCard?.id);
  return Number.isFinite(cardId) && HERO_CARD_IDS.has(cardId);
}

/**
 * Đếm tổng Evo & Hero theo dữ liệu thẻ người chơi bằng quy luật bitmask:
 * - evolutionLevel: 0/trống = không có; 1 = Evo; 2 = Hero; 3 = cả Evo & Hero.
 * - maxEvolutionLevel: 1 = hỗ trợ Evo; 2 = hỗ trợ Hero; 3 = hỗ trợ cả Evo & Hero.
 */
function summarizeEvoAndHero(cards = []) {
  const evoList = Array.isArray(window.EVOLUTION_LIST) ? window.EVOLUTION_LIST : [];
  const heroList = Array.isArray(window.HERO_CARDS) ? window.HERO_CARDS : [];
  const shardsPerCard = Number(window.EVO_SHARDS_PER_CARD || 6);
  const heroShardsPerCard = Number(window.HERO_SHARDS_PER_CARD || 200);

  const cardByName = new Map();
  cards.forEach(c => {
    const key = String(c.name || "").trim().toLowerCase();
    if (key && !cardByName.has(key)) {
      cardByName.set(key, c);
    }
  });

  // 1. Đếm Evo (mẫu số chuẩn 46)
  const evoTotal = Math.max(46, evoList.length);
  let evoUnlockedCount = 0;
  const countedEvoNames = new Set();

  evoList.forEach(evoName => {
    const key = String(evoName || "").trim().toLowerCase();
    countedEvoNames.add(key);
    if (EXCLUDED_EVO_CARDS.has(key)) return;

    const matched = cardByName.get(key);
    if (matched && hasCardEvoBit(matched)) {
      evoUnlockedCount += 1;
    }
  });

  // Cộng thêm nếu dữ liệu có thẻ Evo ngoài danh sách gốc nhưng bit 1 bật
  cards.forEach(c => {
    const key = String(c.name || "").trim().toLowerCase();
    if (!countedEvoNames.has(key) && !EXCLUDED_EVO_CARDS.has(key) && hasCardEvoBit(c)) {
      evoUnlockedCount += 1;
    }
  });

  evoUnlockedCount = Math.min(evoTotal, evoUnlockedCount);
  const evoMaxMissingShards = Math.max(0, evoTotal - evoUnlockedCount) * shardsPerCard;

  // 2. Đếm Hero theo danh sách HERO_CARDS + thẻ có tín hiệu heroMedium hoặc bitmask maxEvolutionLevel (bit 2)
  const countedHeroBaseNames = new Set();
  let heroUnlockedCount = 0;

  heroList.forEach(h => {
    const baseKey = String(h.baseCard || h.name || "").trim().toLowerCase();
    const heroKey = String(h.name || "").trim().toLowerCase();
    if (baseKey) countedHeroBaseNames.add(baseKey);

    const matchedCard = cardByName.get(baseKey) || cardByName.get(heroKey);
    if (isHeroCardUnlocked(matchedCard) || matchesHeroId(matchedCard)) {
      heroUnlockedCount += 1;
    }
  });

  // Quét thêm các thẻ có heroMedium (trường hợp thẻ hỗ trợ Hero hoặc có cả Evo & Hero) hoặc bitmask maxEvolutionLevel (bit 2)
  cards.forEach(c => {
    const key = String(c.name || "").trim().toLowerCase();
    const maxEvo = Number(c.maxEvolutionLevel ?? c.rawCard?.maxEvolutionLevel ?? 0);
    const supportsHero =
      hasHeroIconSignal(c) ||
      (maxEvo & 2) === 2 ||
      Boolean(c.isHero) ||
      matchesHeroId(c);

    if (supportsHero && !countedHeroBaseNames.has(key)) {
      countedHeroBaseNames.add(key);
      if (isHeroCardUnlocked(c) || matchesHeroId(c)) {
        heroUnlockedCount += 1;
      }
    }
  });

  const heroTotal = Math.max(heroList.length, countedHeroBaseNames.size);
  heroUnlockedCount = Math.min(heroTotal, heroUnlockedCount);
  const heroMaxMissingShards = Math.max(0, heroTotal - heroUnlockedCount) * heroShardsPerCard;

  return {
    evoTotal,
    evoUnlockedCount,
    evoMaxMissingShards,
    heroTotal,
    heroUnlockedCount,
    heroMaxMissingShards
  };
}

/**
 * Hàm debug trên Console hiển thị rõ bitmask evolutionLevel & maxEvolutionLevel của từng thẻ.
 */
function debugEvoAndHero(cards = []) {
  const sourceCards = Array.isArray(cards) && cards.length > 0
    ? cards
    : (typeof appState !== "undefined" && Array.isArray(appState.processedCards) ? appState.processedCards : []);

  const summary = summarizeEvoAndHero(sourceCards);
  const breakdown = sourceCards
    .filter(c =>
      Number(c.evolutionLevel || 0) > 0 ||
      Number(c.maxEvolutionLevel || 0) > 0 ||
      hasHeroIconSignal(c)
    )
    .map(c => ({
      name: c.name,
      evolutionLevel: Number(c.evolutionLevel || 0),
      maxEvolutionLevel: Number(c.maxEvolutionLevel || 0),
      hasEvo: hasCardEvoBit(c),
      hasHero: isHeroCardUnlocked(c),
      hasHeroMedium: hasHeroIconSignal(c)
    }));

  console.group("[CR Evo & Hero Bitmask Debug]");
  console.log("Summary:", summary);
  console.table(breakdown);
  console.groupEnd();

  return { summary, breakdown };
}

function renderEvoHeroBadge(card, lang = "vi") {
  const badges = [];
  const maxEvo = Number(card.maxEvolutionLevel ?? card.rawCard?.maxEvolutionLevel ?? 0);
  const supportsHero = hasHeroIconSignal(card) || Boolean(card.isHero) || (maxEvo & 2) === 2;
  const supportsEvo = Boolean(card.isEvoEligible) || (maxEvo & 1) === 1;
  const heroOn = isHeroCardUnlocked(card);
  const evoOn = hasCardEvoBit(card);

  if (supportsHero) {
    const heroText = heroOn
      ? (lang === "en" ? "HERO ON" : "HERO ✓")
      : (lang === "en" ? "HERO LOCKED" : "HERO CHƯA MỞ");
    const heroStyle = heroOn
      ? "bg-amber-500/15 text-amber-500 border-amber-500/25"
      : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20";
    badges.push(`
      <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${heroStyle}">
        ${heroText}
      </span>
    `);
  }

  if (supportsEvo) {
    const evoText = evoOn
      ? (lang === "en" ? "EVO ON" : "EVO ✓")
      : (lang === "en" ? `EVO -${card.missingEvoShards || 6} SHARDS` : `EVO -${card.missingEvoShards || 6} MẢNH`);
    const evoStyle = evoOn
      ? "bg-purple-500/15 text-purple-400 border-purple-500/25"
      : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20";
    badges.push(`
      <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium border ${evoStyle}">
        ${evoText}
      </span>
    `);
  }

  return badges.join(" ");
}

function renderEvoHeroSummaryStrip(containerOrCards, cardsOrPlayerData = [], langOrUndefined = "vi") {
  let container = containerOrCards;
  let cards = cardsOrPlayerData;
  let lang = langOrUndefined;

  if (Array.isArray(containerOrCards)) {
    cards = containerOrCards;
    lang = typeof langOrUndefined === "string" ? langOrUndefined : "vi";
    const stats = summarizeEvoAndHero(cards);

    const evoTitle = lang === "en" ? "Card Evolutions" : "Tiến hóa thẻ (Evo)";
    const evoSub = lang === "en"
      ? `${stats.evoUnlockedCount}/${stats.evoTotal} unlocked · up to ${stats.evoMaxMissingShards} shards needed`
      : `${stats.evoUnlockedCount}/${stats.evoTotal} đã mở · cần nhiều nhất ${stats.evoMaxMissingShards} mảnh nữa`;

    const heroTitle = lang === "en" ? "Hero Cards" : "Thẻ Hero";
    const heroSub = lang === "en"
      ? `${stats.heroUnlockedCount}/${stats.heroTotal} unlocked · up to ${stats.heroMaxMissingShards} shards needed`
      : `${stats.heroUnlockedCount}/${stats.heroTotal} đã mở · cần nhiều nhất ${stats.heroMaxMissingShards} mảnh nữa`;

    return `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="rounded-2xl p-4 bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-zinc-500 dark:text-zinc-400">${evoTitle}</div>
            <div class="text-xl font-mono font-semibold mt-1">${stats.evoUnlockedCount} / ${stats.evoTotal}</div>
            <div class="text-[11px] text-zinc-400 mt-0.5">${evoSub}</div>
          </div>
          <span class="px-2.5 py-1 rounded-lg text-xs font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20">EVO</span>
        </div>

        <div class="rounded-2xl p-4 bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <div class="text-xs font-medium text-zinc-500 dark:text-zinc-400">${heroTitle}</div>
            <div class="text-xl font-mono font-semibold mt-1">${stats.heroUnlockedCount} / ${stats.heroTotal}</div>
            <div class="text-[11px] text-zinc-400 mt-0.5">${heroSub}</div>
          </div>
          <span class="px-2.5 py-1 rounded-lg text-xs font-mono bg-amber-500/10 text-amber-500 border border-amber-500/20">HERO</span>
        </div>
      </div>
    `;
  }

  if (!container) return;
  const stats = summarizeEvoAndHero(cards);

  const evoTitle = lang === "en" ? "Card Evolutions" : "Tiến hóa thẻ (Evo)";
  const evoSub = lang === "en"
    ? `${stats.evoUnlockedCount}/${stats.evoTotal} unlocked · up to ${stats.evoMaxMissingShards} shards needed`
    : `${stats.evoUnlockedCount}/${stats.evoTotal} đã mở · cần nhiều nhất ${stats.evoMaxMissingShards} mảnh nữa`;

  const heroTitle = lang === "en" ? "Hero Cards" : "Thẻ Hero";
  const heroSub = lang === "en"
    ? `${stats.heroUnlockedCount}/${stats.heroTotal} unlocked · up to ${stats.heroMaxMissingShards} shards needed`
    : `${stats.heroUnlockedCount}/${stats.heroTotal} đã mở · cần nhiều nhất ${stats.heroMaxMissingShards} mảnh nữa`;

  container.innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div class="rounded-2xl p-4 bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.08] flex items-center justify-between">
        <div>
          <div class="text-xs font-medium text-zinc-500 dark:text-zinc-400">${evoTitle}</div>
          <div class="text-xl font-mono font-semibold mt-1">${stats.evoUnlockedCount} / ${stats.evoTotal}</div>
          <div class="text-[11px] text-zinc-400 mt-0.5">${evoSub}</div>
        </div>
        <span class="px-2.5 py-1 rounded-lg text-xs font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20">EVO</span>
      </div>

      <div class="rounded-2xl p-4 bg-white dark:bg-surface-cardDark border border-zinc-200/90 dark:border-white/[0.08] flex items-center justify-between">
        <div>
          <div class="text-xs font-medium text-zinc-500 dark:text-zinc-400">${heroTitle}</div>
          <div class="text-xl font-mono font-semibold mt-1">${stats.heroUnlockedCount} / ${stats.heroTotal}</div>
          <div class="text-[11px] text-zinc-400 mt-0.5">${heroSub}</div>
        </div>
        <span class="px-2.5 py-1 rounded-lg text-xs font-mono bg-amber-500/10 text-amber-500 border border-amber-500/20">HERO</span>
      </div>
    </div>
  `;
}

if (typeof window !== "undefined") {
  window.summarizeEvoAndHero = summarizeEvoAndHero;
  window.debugEvoAndHero = debugEvoAndHero;
  window.renderEvoHeroBadge = renderEvoHeroBadge;
  window.renderEvoHeroSummaryStrip = renderEvoHeroSummaryStrip;
}