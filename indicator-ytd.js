// The two form schemas have reporting dimensions, but no common beneficiary, asset or event identifier.
const participantUnits = new Set(["People","Individuals","Women/Girls","Teachers","Actors","Households"]);
const recurringUnits = new Set(["Organizations","Destinations","Facilities","Mechanisms","Areas"]);
const additiveOutputs = new Set([
  "CLSV/CA1/IN2", "CLSV/CA2/IN6", "CLSV/CA2/IN7",
  "CLHEA/CA18/IN6", "CLHEA/CA2/IN2", "CLHEA/CA28/IN3", "CLHEA/CA31/IN1",
]);

export function reviewIndicator(row, cutoff) {
  const firstModuleMonth = 202609;
  const lastMonth = Math.min(cutoff, 202612);
  const expected = Array.from({length:Math.max(0,lastMonth-202600)}, (_,i)=>202601+i);
  const hasMonthly = (period, source) => {
    const point = row.periods[period];
    return source.includes(point?.basis) && Number.isFinite(point.monthly);
  };
  const legacy = expected.filter(period=>period < firstModuleMonth);
  const module = expected.filter(period=>period >= firstModuleMonth);
  const legacyMonths = legacy.filter(period=>hasMonthly(period,["5w"])).length;
  const moduleMonths = module.filter(period=>hasMonthly(period,["national","project"])).length;
  const positiveTarget = row.target > 0;
  const candidate = additiveOutputs.has(row.code) && row.method === "Sum";
  const blockers = [];
  if (!positiveTarget) blockers.push("Annual target is missing or zero.");
  if (!module.length) blockers.push("The selected cutoff is before the September transition.");
  else if (!moduleMonths) blockers.push("County Module has no periodic result through the selected month.");
  if (legacyMonths < legacy.length || moduleMonths > 0 && moduleMonths < module.length) {
    blockers.push("At least one required month has no periodic result.");
  }
  if (row.method !== "Sum") blockers.push(`${row.method || "Missing method"} requires a separate aggregation rule.`);
  if (participantUnits.has(row.unit)) {
    blockers.push("Repeat recipients cannot be identified across forms or months.");
  } else if (row.code === "CLSV/CA2/IN10") {
    blockers.push("Storage capacity may be reported again in a later month.");
  } else if (recurringUnits.has(row.unit)) {
    blockers.push("Repeat entities require a shared identifier or a validated register.");
  } else {
    blockers.push("A shared event or movement reference is needed to reconcile duplicate reports.");
  }
  return {
    candidate, positiveTarget, bothSources:legacyMonths > 0 && moduleMonths > 0,
    legacyMonths, expectedLegacy:legacy.length, moduleMonths, expectedModule:module.length, blockers,
  };
}
