function currentSeason(now = new Date()) {
  const year = now.getUTCFullYear();
  const startYear = now.getUTCMonth() >= 6 ? year : year - 1;
  const endYear = startYear + 1;
  return {
    startYear,
    endYear,
    label: `${startYear}/${String(endYear).slice(2)}`,
    ibuSeasonId: `${String(startYear).slice(2)}${String(endYear).slice(2)}`,
  };
}

export { currentSeason };
