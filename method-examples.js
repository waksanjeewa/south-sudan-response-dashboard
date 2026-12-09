const sum = values => values.reduce((total, value) => total + value, 0);

function groupLocations(rows) {
  const locations = new Map();
  for (const row of rows) {
    const location = row[1];
    if (!locations.has(location)) locations.set(location, []);
    locations.get(location).push(row);
  }
  return locations;
}

export function clusterExample(period, cluster, demographics, monthly, priorRows, closeRows) {
  const rule = cluster === "Health" ? "consultations" :
    ["Nutrition", "Protection", "WASH"].includes(cluster) || (cluster === "Education" && period < 202500) ? "sum" : "max";
  const currentInputs = groupLocations(monthly.filter(row => row[0] === period && row[2] === cluster));
  const prior = groupLocations(priorRows);
  // Keep Health's prior values in source units so the displayed division can be checked.
  const priorConsultations = rule === "consultations" ?
    groupLocations(monthly.filter(row => row[0] < period && row[2] === cluster)) : null;
  const counties = [...groupLocations(closeRows)].map(([key, values]) => {
    const close = new Map(values.map(row => [row[2], row[3]]));
    const previous = new Map((prior.get(key) || []).map(row => [row[2], row[3]]));
    const monthlyRows = currentInputs.get(key);
    const consultationRows = priorConsultations?.get(key);
    const cells = demographics.map((age, index) => ({
      age,
      prior: rule === "consultations" ?
        (consultationRows ? sum(consultationRows.map(row => row[3][index])) : null) : previous.get(age) ?? null,
      input: monthlyRows ? sum(monthlyRows.map(row => row[3][index])) : null,
      result: close.get(age),
    }));
    return {key, cells, input: monthlyRows ? sum(cells.map(cell => cell.input)) : null,
      reach: sum(cells.map(cell => cell.result))};
  });
  counties.sort((a, b) => Number(b.input !== null) - Number(a.input !== null) ||
    Math.abs(b.input ?? 0) - Math.abs(a.input ?? 0) || b.reach - a.reach || a.key.localeCompare(b.key));
  return {rule, counties};
}

export function intersectoralExample(demographics, clusterRows, closeRows) {
  const clusters = groupLocations(clusterRows);
  const counties = [...groupLocations(closeRows)].map(([key, values]) => {
    const close = new Map(values.map(row => [row[2], row[3]]));
    const cells = demographics.map(age => ({age, result: close.get(age),
      candidates: (clusters.get(key) || []).filter(row => row[3] === age)
        .map(row => ({name: row[2], amount: row[4]})).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
    }));
    return {key, cells, reach: sum(cells.map(cell => cell.result))};
  });
  return counties.sort((a, b) => b.reach - a.reach || a.key.localeCompare(b.key));
}
