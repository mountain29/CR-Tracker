function getTotalCardsFromStartToMax(rarityKey) {
  const cfg = RARITY_CONFIG[rarityKey];
  return cfg.cardsPerLevel.reduce((sum, val) => sum + val, 0);
}

function calculateCardRequirement(rawCard, catalogCard) {
  const rarityKey = (rawCard?.rarity || catalogCard?.rarity || 'common').toLowerCase();
  const cfg = RARITY_CONFIG[rarityKey] || RARITY_CONFIG.common;
  const totalFromStartTo16 = getTotalCardsFromStartToMax(cfg.key);

  if (!rawCard) {
    let totalGold = 0;
    for (let lvl = cfg.startLevel; lvl < MAX_LEVEL; lvl++) {
      totalGold += (cfg.key === 'legendary' && lvl === 9) ? 5000 : (GOLD_COST_BY_LEVEL[lvl] || 0);
    }
    const missingCards = 1 + totalFromStartTo16;
    return {
      id: catalogCard.id,
      name: catalogCard.name,
      rarity: cfg.key,
      elixir: catalogCard.elixir || '?',
      iconUrl: null,
      unlocked: false,
      trueLevel: 0,
      count: 0,
      missingCards,
      excessCards: 0,
      goldNeeded: totalGold,
      progressPercent: 0,
      status: 'locked'
    };
  }

  let trueLevel;
  if (typeof rawCard.maxLevel === 'number' && rawCard.maxLevel > 0 && rawCard.maxLevel <= MAX_LEVEL) {
    trueLevel = MAX_LEVEL - (rawCard.maxLevel - rawCard.level);
  } else {
    trueLevel = cfg.startLevel + (rawCard.level - 1);
  }
  trueLevel = Math.max(cfg.startLevel, Math.min(MAX_LEVEL, trueLevel));

  const ownedCount = Math.max(0, Number(rawCard.count) || 0);

  const stepsAlreadyDone = trueLevel - cfg.startLevel;
  let cardsNeededFromCurrentLevel = 0;
  for (let i = stepsAlreadyDone; i < cfg.cardsPerLevel.length; i++) {
    cardsNeededFromCurrentLevel += cfg.cardsPerLevel[i];
  }

  let goldNeeded = 0;
  for (let lvl = trueLevel; lvl < MAX_LEVEL; lvl++) {
    goldNeeded += (cfg.key === 'legendary' && lvl === 9) ? 5000 : (GOLD_COST_BY_LEVEL[lvl] || 0);
  }

  const missingCards = Math.max(0, cardsNeededFromCurrentLevel - ownedCount);
  const excessCards = Math.max(0, ownedCount - cardsNeededFromCurrentLevel);

  let cardsInvestedInLevels = 0;
  for (let i = 0; i < stepsAlreadyDone; i++) {
    cardsInvestedInLevels += cfg.cardsPerLevel[i];
  }
  const effectiveOwnedTotal = Math.min(totalFromStartTo16, cardsInvestedInLevels + ownedCount);
  const progressPercent = totalFromStartTo16 > 0
    ? Math.min(100, Math.round((effectiveOwnedTotal / totalFromStartTo16) * 1000) / 10)
    : 100;

  let status = 'missing';
  if (trueLevel >= MAX_LEVEL) {
    status = 'maxed';
  } else if (missingCards === 0) {
    status = 'ready';
  }

  return {
    id: rawCard.id || catalogCard?.id || Math.random(),
    name: rawCard.name || catalogCard?.name || 'Unknown Card',
    rarity: cfg.key,
    elixir: rawCard.elixirCost || catalogCard?.elixir || '?',
    iconUrl: rawCard.iconUrls?.medium || null,
    unlocked: true,
    trueLevel,
    count: ownedCount,
    missingCards,
    excessCards,
    goldNeeded,
    progressPercent,
    status
  };
}
