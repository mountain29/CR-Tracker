// Danh sách 46 Evolution (cập nhật tới tháng 12/2026), không lưu thông tin kỹ năng/cycle thừa.
const EVOLUTION_LIST = [
  "Knight",
  "Archers",
  "Bomber",
  "Skeletons",
  "Barbarians",
  "Ice Spirit",
  "Bats",
  "Royal Recruits",
  "Skeleton Barrel",
  "Firecracker",
  "Royal Giant",
  "Mortar",
  "Cannon",
  "Tesla",
  "Minion Horde",
  "Elite Barbarians",
  "Zap",
  "Giant Snowball",
  "Giant",
  "Valkyrie",
  "Musketeer",
  "Battle Ram",
  "Dart Goblin",
  "Goblin Cage",
  "Wizard",
  "Royal Hogs",
  "Furnace",
  "P.E.K.K.A",
  "Executioner",
  "Hunter",
  "Witch",
  "Skeleton Army",
  "Baby Dragon",
  "Electro Dragon",
  "Wall Breakers",
  "Goblin Giant",
  "Goblin Drill",
  "Goblin Barrel",
  "Mirror",
  "Electro Giant",
  "Lumberjack",
  "Inferno Dragon",
  "Princess",
  "Royal Ghost",
  "Mega Knight",
  "Archer Queen"
];

// Danh sách Hero (tên thẻ Hero & thẻ gốc tương ứng), bỏ thông tin kỹ năng/elixir thừa.
const HERO_CARDS = [
  { name: "Hero Knight", baseCard: "Knight" },
  { name: "Hero Giant", baseCard: "Giant" },
  { name: "Hero Mini P.E.K.K.A", baseCard: "Mini P.E.K.K.A" },
  { name: "Hero Musketeer", baseCard: "Musketeer" },
  { name: "Hero Wizard", baseCard: "Wizard" },
  { name: "Hero Ice Golem", baseCard: "Ice Golem" },
  { name: "Hero Goblins", baseCard: "Goblins" },
  { name: "Hero Mega Minion", baseCard: "Mega Minion" },
  { name: "Hero Barbarian Barrel", baseCard: "Barbarian Barrel" },
  { name: "Hero Magic Archer", baseCard: "Magic Archer" },
  { name: "Hero Balloon", baseCard: "Balloon" },
  { name: "Hero Dark Prince", baseCard: "Dark Prince" },
  { name: "Hero Bowler", baseCard: "Bowler" },
  { name: "Hero Tombstone", baseCard: "Tombstone" },
  { name: "Hero Valkyrie", baseCard: "Valkyrie" },
  { name: "Hero Berserker", baseCard: "Berserker" },
  { name: "Hero Ice Wizard", baseCard: "Ice Wizard" },
  { name: "Hero Electro Wizard", baseCard: "Electro Wizard" }
];

const EVO_SHARDS_PER_CARD = 6;

function normalizeCardName(name) {
  return String(name || "").trim().toLowerCase();
}

function extractHeroLevel(rawCard, cardItem) {
  const candidates = [
    rawCard?.heroLevel,
    cardItem?.heroLevel,
    rawCard?.hero_level,
    cardItem?.hero_level
  ];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return num;
  }
  if (rawCard?.hasHero === true || rawCard?.isHeroUnlocked === true || cardItem?.hasHero === true) {
    return 1;
  }
  return 0;
}

function extractEvoLevel(rawCard, cardItem) {
  const candidates = [
    rawCard?.evolutionLevel,
    cardItem?.evolutionLevel,
    rawCard?.evolution_level,
    cardItem?.evolution_level
  ];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return 0;
}

function findHeroEntry(cardName, rawCard = null) {
  const norm = normalizeCardName(cardName);
  const direct = HERO_CARDS.find(h => normalizeCardName(h.name) === norm);
  if (direct) return direct;

  if (/^hero\s+/i.test(cardName)) {
    return {
      name: cardName.trim(),
      baseCard: cardName.replace(/^hero\s+/i, "").trim()
    };
  }

  return null;
}

function isEvolutionCardName(cardName) {
  const norm = normalizeCardName(cardName);
  return EVOLUTION_LIST.some(evoName => normalizeCardName(evoName) === norm);
}

/**
 * Gắn trạng thái Evo & Hero sạch sẽ cho từng thẻ.
 * Tách riêng `evolutionLevel` và `heroLevel` để không nhầm Hero Knight thành Evo Knight.
 */
function attachEvoAndHeroInfo(cardItem, rawCard = null) {
  const cardName = String(cardItem?.name || rawCard?.name || "").trim();
  const heroEntry = findHeroEntry(cardName, rawCard);
  const heroLevel = extractHeroLevel(rawCard, cardItem);
  const isHero = Boolean(heroEntry) || Boolean(rawCard?.isHero === true || cardItem?.isHero === true);

  const evoLevel = extractEvoLevel(rawCard, cardItem);
  const maxEvoLevel = Math.max(0, Number(rawCard?.maxEvolutionLevel ?? cardItem?.maxEvolutionLevel ?? 0));

  const rawLevel = Number(rawCard?.level ?? cardItem?.trueLevel ?? 0);
  const rawCount = Number(rawCard?.count ?? cardItem?.count ?? 0);
  const unlocked = Boolean(
    cardItem?.unlocked === true ||
    rawLevel > 0 ||
    rawCount > 0 ||
    evoLevel >= 1 ||
    heroLevel >= 1
  );

  // Thẻ Evo chỉ tính khi nằm trong EVOLUTION_LIST và không phải thẻ Hero
  const isEvoEligible = !isHero && isEvolutionCardName(cardName);
  // Chỉ tính đã mở Evo khi evolutionLevel >= 1 (không lấy nhầm từ heroLevel)
  const hasEvo = isEvoEligible && evoLevel >= 1;

  // Chỉ tính đã mở Hero khi thẻ Hero có heroLevel >= 1 (hoặc thẻ Hero riêng biệt đã mở khóa)
  const hasHero = Boolean(heroEntry)
    ? (heroLevel >= 1 || Boolean(rawCard?.unlocked === true))
    : (isHero && heroLevel >= 1);

  const ownedShards = Math.max(0, Number(cardItem?.ownedEvoShards ?? rawCard?.ownedEvoShards ?? 0));
  const missingEvoShards = isEvoEligible && unlocked && !hasEvo
    ? Math.max(0, EVO_SHARDS_PER_CARD - ownedShards)
    : 0;

  return {
    ...cardItem,
    unlocked,
    evolutionLevel: evoLevel,
    maxEvolutionLevel: maxEvoLevel,
    heroLevel,
    isEvoEligible,
    hasEvo,
    isHero,
    hasHero,
    missingEvoShards
  };
}

if (typeof window !== "undefined") {
  window.EVOLUTION_LIST = EVOLUTION_LIST;
  window.HERO_CARDS = HERO_CARDS;
  window.EVO_SHARDS_PER_CARD = EVO_SHARDS_PER_CARD;
  window.attachEvoAndHeroInfo = attachEvoAndHeroInfo;
}