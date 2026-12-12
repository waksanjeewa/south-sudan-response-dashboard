import {reportingOpen} from "./reporting-calendar.js?v=1";

const years = [2023, 2024, 2025, 2026];
const measures = {usd: "USD transferred", households: "Households reported",
  individuals: "Individuals reported", ssp: "SSP transferred"};
const measureKeys = Object.keys(measures);
const formatCount = new Intl.NumberFormat("en", {maximumFractionDigits: 0});
const compact = new Intl.NumberFormat("en", {notation: "compact", maximumFractionDigits: 1});
const compactTotal = new Intl.NumberFormat("en", {notation: "compact", maximumFractionDigits: 2});
const formats = Object.fromEntries(["USD", "SSP"].map(currency => [currency.toLowerCase(),
  new Intl.NumberFormat("en", {style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 2})]));
const state = {year: 2026, period: "", sector: "", county: "", donor: []};
const feeds = new Map();
let reference;
let referenceError = false;
let referenceRequest;

function totals(rows) {
  return Object.fromEntries(measureKeys.map(key => {
    const reported = rows.map(row => row[key]).filter(Number.isFinite);
    return [key, reported.length ? reported.reduce((a, b) => a + b, 0) : null];
  }));
}

function format(value, key) {
  return value == null ? "—" : (formats[key] || formatCount).format(value);
}

function category(value) {
  return value && !/^\(blank\)$/i.test(value) ? value : "Not reported";
}

function reportingName(row) {
  return row.reporting_partner || row.organization;
}

function breakdown(rows, field, measure) {
  const groups = new Map();
  for (const row of rows) {
    const label = category(field(row));
    const key = label.toLocaleLowerCase("en");
    if (!groups.has(key)) groups.set(key, {label, value: null});
    if (Number.isFinite(row[measure])) {
      const item = groups.get(key);
      item.value = (item.value ?? 0) + row[measure];
    }
  }
  return [...groups.values()].sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.label.localeCompare(b.label));
}

function breakdownCard(title, groups, measure, {card, escape}, scroll = false) {
  if (!groups.some(item => item.value !== null)) {
    return card(title, '<p class="empty">No figures reported for this selection.</p>');
  }
  const maximum = Math.max(1, ...groups.map(item => item.value ?? 0));
  return card(title, `<ul class="cash-breakdown-list${scroll ? " cash-breakdown-scroll" : ""}"${scroll ? ' tabindex="0"' : ""} aria-label="${escape(title)}">
    ${groups.map(({label, value}) => `<li>
      <span>${escape(label)}</span><span class="cash-breakdown-bar" aria-hidden="true">
        <i style="width:${100 * (value ?? 0) / maximum}%"></i></span>
      <strong title="${escape(format(value, measure))}">${value == null ? "—" :
        measure === "usd" ? compactTotal.format(value) : format(value, measure)}</strong>
    </li>`).join("")}
  </ul>`);
}

function deliveryLabel(row) {
  switch (row.mechanism?.toLowerCase()) {
    case "cash in hand/envelop": return "Cash in hand";
    case "electronic cash like mobile money": return "Mobile money";
    case "electronic voucher": return "E-voucher";
    case "paper voucher": return "Paper voucher";
    default: return row.mechanism;
  }
}

function sectorCharts(rows, ui) {
  return `<div class="stack cash-sector-analysis">
    ${breakdownCard("Cash transferred by sector · USD", breakdown(rows, row => row.sector, "usd"), "usd", ui)}
    ${breakdownCard("Individuals reached by sector", breakdown(rows, row => row.sector, "individuals"), "individuals", ui)}
  </div>`;
}

function analysisCharts(details, ui) {
  return `<div class="grid equal cash-analysis">
    ${breakdownCard("Cash transferred by delivery mechanism · USD", breakdown(details, deliveryLabel, "usd"), "usd", ui)}
    ${breakdownCard("Cash transferred by frequency · USD", breakdown(details, row =>
      /^one[ -]off$/i.test(row.frequency) ? "One-off" : row.frequency, "usd"), "usd", ui)}
    ${breakdownCard("Cash transferred by organization type · USD", breakdown(details, row => row.organization_type, "usd"), "usd", ui)}
    ${breakdownCard("Reporting organizations · USD", breakdown(details, reportingName, "usd"), "usd", ui, true)}
  </div>`;
}

function monthlyTransfers(rows, titleMonth, escape) {
  const byMonth = new Map();
  for (const row of rows) {
    if (!byMonth.has(row.period)) byMonth.set(row.period, []);
    byMonth.get(row.period).push(row);
  }
  const points = [...byMonth].map(([month, rows]) => [titleMonth(month), totals(rows).usd]);
  const maximum = Math.max(0, ...points.map(([, value]) => value ?? 0));
  if (points.length < 2 || maximum === 0) return "";
  return `<section class="card cash-trend"><h2>USD transferred by month</h2>
    <ul class="agency-bars cash-bars" aria-label="USD transferred by month" style="--period-count:${points.length}">
      ${points.map(([month, value]) => `<li aria-label="${escape(`${month}, ${value == null ? "USD amount unavailable" : format(value, "usd")}`)}">
        <span class="agency-bar-track" aria-hidden="true"><i style="height:${85 * (value ?? 0) / maximum}%">
          <strong>${value == null ? "—" : compact.format(value)}</strong></i></span>
        <span aria-hidden="true">${escape(month.split(" ")[0])}</span></li>`).join("")}
    </ul></section>`;
}

async function load(year, request, rerender) {
  if (!referenceRequest) {
    referenceRequest = request("/cash-reference.json").then(data => { reference = data; })
      .catch(() => { referenceError = true; })
      .finally(rerender);
  }
  if (year < 2026 && !referenceError && (!reference || reference[year]?.monthly?.length)) return;
  const check = feeds.get(year);
  if (check?.loading || (check && Date.now() - check.checked < 15 * 60_000)) return;
  feeds.set(year, {...check, loading: true});
  try {
    const response = await request(`/api/cash/${year}`);
    feeds.set(year, {...response, checked: Date.now()});
  } catch {
    feeds.set(year, {...check, state: check?.data ? "stale" : "unavailable",
      checked: Date.now(), loading: false});
  } finally {
    if (state.year === year) rerender();
  }
}

/* Current Cash filter selection, so the dashboard can replay its entrance animation when it changes. */
export function cashFilterSignature() {
  return JSON.stringify(state);
}

export function setCashFilter(key, value) {
  state[key] = key === "year" ? Number(value) : value;
  if (key === "year") {
    state.period = "";
    state.sector = "";
    state.county = "";
    state.donor = [];
  }
}

function cashRows(year, referenceRows, live) {
  if (year < 2026 && referenceRows.length) {
    return referenceRows.map(row => ({...row, source: "CWG archive"}));
  }
  const byMonthSector = new Map();
  const add = (row, source) => byMonthSector.set(`${row.period}/${row.sector}`, {...row, source});
  referenceRows.forEach(row => add(row, "CWG reference"));
  for (const row of live?.monthly || []) {
    // Prefer a reviewed replacement for this known invalid 5W month-sector.
    if (row.period === 202609 && row.sector === "MPCA" && row.source === "ActivityInfo 5W") {
      if (!byMonthSector.has("202609/MPCA")) {
        const analysis = row.analysis?.map(item => ({...item, usd: null}));
        add({...row, analysis, usd: null, disputedUsd: row.usd != null}, "ActivityInfo 5W");
      }
      continue;
    }
    add(row, row.source);
  }
  for (const row of live?.county_module_monthly || []) {
    if (row.period >= 202608) add(row, "County Module");
  }
  return [...byMonthSector.values()].sort((a, b) => a.period - b.period || a.sector.localeCompare(b.sector));
}

function filterCashRows(rows, county, donors, countyKey) {
  if (!county && !donors.length) return rows;
  const selected = [];
  for (const row of rows) {
    const analysis = (row.analysis || []).filter(item =>
      (!county || countyKey(item.county, item.county_code) === county) &&
      (!donors.length || donors.includes(category(item.donor))));
    if (analysis.length) {
      selected.push({...row, ...totals(analysis), analysis,
        report_rows: analysis.reduce((count, item) => count + item.report_rows, 0),
        county_households: analysis.filter(item => Number.isFinite(item.households))
          .map(item => [item.county, item.county_code, item.households])});
    }
  }
  return selected;
}

export function renderCashPage({request, rerender, select, option, facet, filterPanel, head, metric, table, card,
  escape, titleMonth, countyKey, countyOptions, renderMap}) {
  const {year, period, sector, county, donor} = state;
  void load(year, request, rerender);
  const check = feeds.get(year);
  const live = check?.data;
  const rows = cashRows(year, reference?.[year]?.monthly || [], live);
  const months = [...new Set(rows.map(row => row.period))];
  const sectors = [...new Set(rows.map(row => row.sector))].sort();
  const availableDetails = rows.flatMap(row => row.analysis || []);
  const donors = [...new Set(availableDetails.map(row => category(row.donor)))].sort((a, b) => a.localeCompare(b));
  const selected = filterCashRows(rows.filter(
    row => (!period || String(row.period) === period) && (!sector || row.sector === sector)
  ), county, donor, countyKey);
  const filters = filterPanel(`<div class="filters cash-filters">
    ${select("cash-year", "Year", years.map(year => option(year, year)), year)}
    ${select("cash-period", "Month", [option("", "All available months"), ...months.map(p =>
      option(p, titleMonth(p) + (reportingOpen(p) ? " · Submissions open" : "")))], period)}
    ${select("cash-sector", "Sector", [option("", "All sectors"), ...sectors.map(s => option(s, s))], sector)}
    ${select("cash-county", "County", [option("", "All counties"), ...countyOptions], county)}
  </div>`, [period ? titleMonth(Number(period)) : year, sector, countyOptions.find(([key]) => key === county)?.[1],
    donor.length === 1 ? donor[0] : donor.length ? `${donor.length} donors` : ""],
    {label: "Filters", actions: year !== 2026 || period || sector || county || donor.length
      ? '<button class="button small" type="button" data-action="cash-reset">Reset cash filters</button>' : ""});

  const loading = !rows.length && ((!reference && !referenceError) || check?.loading);
  const status = loading ? '<p class="loading" role="status">Loading cash reports…</p>' : !rows.length
    ? `<p role="status">Cash data is unavailable for ${year}.</p>` : !selected.length
      ? '<p role="status">No eligible reports for the selected filters.</p>' : "";
  const title = head("Cash", "Cash and voucher assistance, including multipurpose cash assistance (MPCA).");
  const stale = check?.state === "stale"
    ? '<p class="source-note">Showing the last available ActivityInfo read.</p>' : "";
  const archiveOnly = year === 2026 && selected.length && selected.every(row => row.source === "CWG reference")
    ? '<p class="source-note">Showing the 2026 Cash Working Group reference for this selection.</p>' : "";
  const hold = selected.some(row => row.disputedUsd)
    ? '<p class="cash-hold" role="status">September 2026 MPCA USD is under review and excluded from these totals.</p>' : "";

  if (status) return title + filters + `<section class="card" aria-label="Cash data status">${status}${stale}</section>` +
    (rows.length ? renderMap([], null, county) : "");

  const figures = totals(selected);
  const details = selected.flatMap(row => row.analysis || []);
  const organizations = new Set(details.map(reportingName).filter(Boolean).map(name => name.toLocaleLowerCase("en")));
  const sectorCount = new Set(selected.map(row => row.sector)).size;
  const partialDetails = selected.some(row => !row.analysis?.length);
  const openMonths = [...new Set(selected.map(row => row.period))].filter(p => reportingOpen(p)).map(titleMonth);
  const openNote = openMonths.length ? `<p class="source-note">${escape(openMonths.join(", "))} · Submissions open</p>` : "";
  const detailRows = selected.map(row => [
    titleMonth(row.period), escape(row.sector), row.disputedUsd ? "Under review" : format(row.usd, "usd"),
    ...measureKeys.slice(1).map(key => format(row[key], key)), formatCount.format(row.report_rows), escape(row.source),
  ]);
  return title + filters +
    `<section class="card cash-summary">
      <h2>Cash reported</h2>${openNote}${stale}${archiveOnly}${hold}
      <div class="metrics cash-metrics">${measureKeys.map(key => {
        const value = figures[key];
        if (!formats[key] || value == null) return metric(format(value), measures[key]);
        const visible = value >= 1_000_000 ? compactTotal.format(value) : formatCount.format(value);
        return metric(visible, measures[key], format(value, key));
      }).join("")}${metric(format(sectorCount), "Sectors reporting")}</div>
      <p class="source-note">County filters apply to reported households. Cash amounts and individual counts are available at the sector level. Reach figures sum reported counts. A household or individual may be counted in more than one report. A dash means the measure was unavailable.</p>
      ${partialDetails ? '<p class="source-note">Detailed donor and partner reporting is available on the connected dashboard.</p>' : ""}
    </section>
    <div class="grid cash-geography">${renderMap(selected, figures.households, county)}${sectorCharts(selected, {card, escape})}</div>
    ${monthlyTransfers(selected, titleMonth, escape)}
    
    <section class="card cash-detail"><h2>Monthly figures by sector</h2>
      ${table(["Month", "Sector", ...Object.values(measures), "Reports", "Reporting source"], detailRows, "cash-table")}
    </section>`;
}
