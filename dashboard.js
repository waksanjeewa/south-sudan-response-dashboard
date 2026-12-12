import {reviewIndicator} from "./indicator-ytd.js?v=1";
import {renderCashPage, setCashFilter, cashFilterSignature} from "./cash.js?v=8";
import {chartAxisMaximum, drawMap, drawTrend, reachBins, presenceBins} from "./map.js?v=20261208.1";
import {clusterExample, intersectoralExample} from "./method-examples.js?v=20261204.1";
import {defaultReportingPeriod, jubaDay, reportingDeadline, reportingOpen} from "./reporting-calendar.js?v=1";
import {setupShell, updateShell, uiIcon} from "./shell.js?v=6";
import {historicalHpcTargets} from "./historical-hpc-targets.js?v=1";
import {explainerButton} from "./explainer.js?v=20261212.3";

const review = true;
const main = document.getElementById("content");
const years = [2022, 2023, 2024, 2025, 2026];
const hpcId = "cvjctvqmpgp61n9z9j";
const december2026 = 202612;
const dailySources = ["2026","hpc"];
const activityInfoRefreshMinutes = 15;
const activityInfoRefreshMs = activityInfoRefreshMinutes * 60000;
let nextForegroundRefresh = Date.now() + activityInfoRefreshMs;
const partnerAuditUrl = "#/reconciliation/3w";
const partnerBenchmarkUrl = "https://app.powerbi.com/view?r=eyJrIjoiMzE3NWRkNWItMTBjYy00YmJhLTljZWUtN2E1YWRkMjg1NmNkIiwidCI6IjBmOWUzNWRiLTU0NGYtNGY2MC1iZGNjLTVlYTQxNmU2ZGM3MCIsImMiOjh9";
const number = new Intl.NumberFormat("en", {maximumFractionDigits: 0});
const workingNumber = new Intl.NumberFormat("en", {maximumFractionDigits: 3});
const trendYearColors = {2022:"var(--series-2022)",2023:"var(--series-2023)",2024:"var(--trend-series-2024)",
  2025:"var(--trend-series-2025)",2026:"var(--trend-series-2026)"};
const trendYearFills = {2025:"var(--trend-fill-2025)",2026:"var(--trend-fill-2026)"};
const short = new Intl.NumberFormat("en", {notation:"compact", maximumFractionDigits:1});
const chartNumber = new Intl.NumberFormat("en", {notation:"compact", maximumSignificantDigits:3});
const month = new Intl.DateTimeFormat("en", {month:"short", year:"numeric", timeZone:"UTC"});
const titleMonth = p => p ? month.format(new Date(Date.UTC(Math.floor(p / 100), p % 100 - 1))) : "—";
const fullMonth = new Intl.DateTimeFormat("en", {month:"long", year:"numeric",timeZone:"UTC"});
const fmt = value => value == null ? "—" : number.format(value);
const fmtWorking = value => value == null ? "—" : workingNumber.format(value);
const norm = value => String(value).toLowerCase().replace(/[^a-z0-9]/g, "");
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const formLink = (id, year) => year===2022
  ? `https://3w.humanitarianaction.info/app#form/${encodeURIComponent(id)}/table`
  : `https://www.activityinfo.org/app#form/${encodeURIComponent(id)}/`;
const clusterSlug = name => name.toLowerCase();
const clusterIcon = name => `<img alt="" src="./icons/${clusterSlug(name)}.svg">`;
const sum = values => values.reduce((total, x) => total + x, 0);
const group = (rows, key) => {
  const result = new Map();
  for (const row of rows) {
    const k = key(row);
    if (!result.has(k)) result.set(k, []);
    result.get(k).push(row);
  }
  return result;
};

let data, features, yearsReach, states;
let reachByPeriod = new Map(), countyByPeriod = new Map(), partialByPeriod = new Map();
const calculations = new Map();
const audits = new Map();
const auditPending = new Set();
let transitionCounties;
const methodologyRegisters = new Map();
const unknownState = "Unverified state";
let connection = {configured:false};
const live = new Map();
const pending = new Set();
const openFilterPanels = new Set();
let overviewPlanning = {state:"loading",data:null};
let planningChecked = 0;
let planningPending = false;
let clusterProgressOpen = true;
const filters = {year:2026, period:202610, rangeStart:0, rangeEnd:0, state:[], county:[], cluster:[], role:[], organization:[], agency:"", tab:"names", layer:"reach", qa:"", presenceMode:"monthly", trendYears:null, fundingCompare:years.slice(-2), fundingInterval:"monthly", fundingYear:"2026", fundingCluster:"", indicatorPeriod:"", indicatorCluster:[], indicatorSearch:"", indicatorSource:"", indicatorHistory:"", ytdScope:""};
const mapView = {labels:true,zoom:1};
const cashMapView = {labels:true,zoom:1};
const cashHouseholdBins = [1000, 5000, 10000, 25000];
let playback;
let periodChosen = false;
let previousPage = "";
let reportingDay = jubaDay();
const resizeObservers = [];
let downloadable = null;

async function request(url, options) {
  if (options?.method && options.method !== "GET") throw new Error("This review copy is read-only.");
  const path = url.startsWith("/api/") ? `./review-data${url}.json` : `.${url}`;
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

function route() {
  const [page = "", detail = "", month = "", measure = "", example = ""] = location.hash.replace(/^#\/?/, "").split("/");
  return {page, detail, month, measure, example};
}
function option(value, text) { return [String(value), text]; }
function select(key, label, options, selected = filters[key]) {
  return `<label class="field">${escape(label)}<select data-filter="${key}" aria-label="${escape(label)}">${options.map(([value, text]) =>
    `<option value="${escape(value)}"${String(selected) === String(value) ? " selected" : ""}>${escape(text)}</option>`).join("")}</select></label>`;
}
function selectionCaption(values, plural) {
  return values.length>1 ? `${values.length} ${plural}` : values[0] || "";
}
function filterPanel(content, summary, {label="Filters", section="", actions=""}={}) {
  const {page,detail}=route();
  const panel=[page || "overview",page==="methodology" ? "" : detail,section].filter(Boolean).join("/");
  const caption=summary.filter(Boolean).join(" · ");
  return `<div class="filter-panel-row">
    <details class="filter-panel" data-filter-panel="${escape(panel)}"${openFilterPanels.has(panel)?" open":""}>
      <summary>
        <span class="filter-panel-label">${uiIcon("filter")}${escape(label)}</span>
        <span class="filter-panel-caption" title="${escape(caption)}">${escape(caption)}</span>
        <span class="filter-panel-chevron">${uiIcon("chevron")}</span>
      </summary>
      <div class="filter-panel-content">${content}</div>
    </details>
    ${actions ? `<div class="toolbar filter-panel-actions">${actions}</div>` : ""}
  </div>`;
}
function rememberFilterPanel(panel) {
  if (panel.open) openFilterPanels.add(panel.dataset.filterPanel);
  else openFilterPanels.delete(panel.dataset.filterPanel);
}
function facet(key, label, allLabel, options, plural, selected = filters[key]) {
  const caption = selected.length === 1 ? options.find(([value])=>value===selected[0])?.[1] :
    selected.length ? `${selected.length} ${plural}` : allLabel;
  const id = `facet-${key}`;
  return `<div class="field facet"><span id="${id}-label">${escape(label)}</span>
    <button class="facet-trigger" type="button" id="${id}-trigger" popovertarget="${id}"
      aria-labelledby="${id}-label ${id}-value"><span id="${id}-value">${escape(caption || allLabel)}</span><span class="facet-chevron" aria-hidden="true"></span></button>
    <form class="facet-panel" id="${id}" data-facet="${key}" popover aria-labelledby="${id}-heading">
      <div class="facet-heading"><strong id="${id}-heading">${escape(label)}</strong><span>Select one or more</span></div>
      ${options.length>8 ? `<input class="control" type="search" data-facet-search aria-label="Search ${escape(plural)}" placeholder="Search ${escape(plural)}">` : ""}
      <label class="facet-option facet-all"><input type="checkbox" data-facet-all${selected.length ? "" : " checked"}> ${escape(allLabel)}</label>
      <div class="facet-options">${options.map(([value,text])=>
        `<label class="facet-option"><input type="checkbox" name="selection" value="${escape(value)}"${selected.includes(value)?" checked":""}>
          <span>${escape(text)}</span></label>`).join("")}
        <p class="facet-empty" data-facet-empty${options.length?" hidden":""}>${options.length?"No matches.":"No options available."}</p>
      </div>
      <div class="facet-footer"><span data-facet-count aria-live="polite"></span><button class="button primary" type="submit">Done</button></div>
    </form></div>`;
}
function button(text, action, style = "", value = "") {
  return `<button class="button ${style}" type="button" data-action="${action}" data-value="${escape(value)}"${action==="refresh"&&pending.has(value)?" disabled":""}>${escape(text)}</button>`;
}
function tabs(options, selected, action) {
  return `<div class="tabs">${options.map(([key, label]) =>
    `<button type="button" data-action="${action}" data-value="${escape(key)}" aria-pressed="${key === selected}" class="${key === selected ? "active" : ""}">${escape(label)}</button>`).join("")}</div>`;
}
function badge(text, amber = false) { return `<span class="status ${amber ? "amber" : ""}">${escape(text)}</span>`; }
function metric(amount, label, exact = "") {
  return `<div class="metric"${exact ? ` title="${escape(exact)}"` : ""}>
    <strong>${escape(amount)}</strong><span>${escape(label)}</span></div>`;
}
function top(title, description = "", metrics = "", status = "", metricsClass = "") {
  return `<div class="head${metrics ? " head-inline" : ""}"><div><div class="titleline"><h1>${escape(title)}</h1>${status}</div>${description ? `<p class="description">${escape(description)}</p>` : ""}</div>${metrics ? `<div class="metrics${metricsClass ? ` ${metricsClass}` : ""}">${metrics}</div>` : ""}</div>`;
}
function card(title, content, note = "", actions = "") {
  return `<section class="card"><div class="card-header"><div><h2>${escape(title)}</h2>${note ? `<p class="subtle">${escape(note)}</p>` : ""}</div>${actions}</div>${content}</section>`;
}
function table(columns, rows, type = "", renderHeader = escape) {
  if (!rows.length) return `<p class="empty">No records match the selected filters.</p>`;
  return `<div class="table-wrap ${type}" tabindex="0"><table><thead><tr>${columns.map((column,index) => `<th scope="col">${renderHeader(column,index)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(row => `<tr>${row.map(x => `<td>${x ?? ""}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function labelLocation(key) {
  return data.locations[key] || key.split("|").map(part => part.replace(/\b\w/g, c => c.toUpperCase()));
}
function normalizePresence(rows) {
  return rows.map(row => {
    const [state,county]=labelLocation(row[1]);
    return !county && !states.includes(state) ? [row[0],"unverified state|",...row.slice(2)] : row;
  });
}
const matches = (selection, value) => !selection.length || selection.includes(value);
function stateMatches(key) { return matches(filters.state,labelLocation(key)[0]); }
function locationMatches(key) { return stateMatches(key) && matches(filters.county,key); }
function pickCounty(key, additive = false) {
  const selected = filters.county.includes(key);
  if (selected && (additive || filters.county.length === 1)) {
    filters.county = filters.county.filter(county=>county!==key);
    return;
  }
  if (!stateMatches(key)) {
    const [state] = labelLocation(key);
    filters.state = additive ? [...filters.state,state] : [state];
  }
  filters.county = additive ? [...filters.county,key] : [key];
}
function areaLabel() {
  if (filters.county.length) return filters.county.length === 1 ? labelLocation(filters.county[0])[1] : `${filters.county.length} counties`;
  return filters.state.length > 1 ? `${filters.state.length} states` : filters.state[0] || "South Sudan";
}
function yearsForPartners() {
  return years.map(year => option(year, year));
}
function inReportingWindow(period) {
  return period !== december2026 || reportingDay >= 20270101;
}
function reachPeriodVisible(period) {
  return period !== december2026 || (inReportingWindow(period) &&
    Boolean(calculations.get(2026)?.updates?.[period]?.length));
}
function reachPeriods(year) {
  return (yearsReach.get(year) || []).filter(reachPeriodVisible);
}
function reportingMonths(year) {
  return Array.from({length:12},(_,index)=>year*100+index+1).filter(reachPeriodVisible);
}
function monthsForPartners(year) {
  const periods = partners().map(row => row[0]);
  return [...new Set(periods)].filter(p => Math.floor(p / 100) === year).sort();
}
function partnerRange(periods) {
  const end = periods.includes(filters.rangeEnd) ? filters.rangeEnd :
    (periods.includes(filters.period) ? filters.period : defaultReportingPeriod(periods,reportingDay)) || 0;
  const start = periods.includes(filters.rangeStart) && filters.rangeStart<=end ? filters.rangeStart : periods[0] || 0;
  return {start,end};
}
function reportingLabel(period) {
  return titleMonth(period)+(reportingOpen(period,reportingDay)?" · Submissions open":"");
}
function reportingNotice(period,available) {
  if (!available.includes(period) || !reportingOpen(period,reportingDay)) return "";
  const label=fullMonth.format(new Date(Date.UTC(Math.floor(period/100),period%100-1)));
  const defaultPeriod=defaultReportingPeriod(available,reportingDay);
  return `<aside class="notice reporting-notice" aria-label="Reporting deadline"><strong>${label} submissions are open</strong>
    <p>Clusters submit by the 20th of the following month. ${label} submissions are due <strong>${reportingDeadline(period).label} (Juba time)</strong>. Available figures are preliminary while submissions are open.${defaultPeriod ? ` The dashboard defaults to ${titleMonth(defaultPeriod)} until the deadline.` : ""}</p></aside>`;
}
function spanPartners(atPeriod) {
  return partners().filter(row => atPeriod ? row[0] === Number(atPeriod) : Math.floor(row[0] / 100) === filters.year);
}
function agencyMatches(name) {
  const q = filters.agency.trim().toLowerCase();
  return matches(filters.organization,name) && (!q || (name || "").toLowerCase().includes(q));
}
function applyPartnerFilters(rows, clusters) {
  return rows.filter(row => locationMatches(row[1]) && matches(clusters,row[2]) &&
    (!filters.role.length || rolesOf(row).some(role=>filters.role.includes(role))) && agencyMatches(row[4]));
}
function partners() {
  const legacy = live.get(String(filters.year))?.partners || [];
  return filters.year === 2026 ? [...legacy, ...(live.get("hpc")?.partners || [])]
    .filter(row=>inReportingWindow(row[0])) : legacy;
}
function rolesOf(row) {
  if (row[5] !== "Both") return [row[5]];
  return row[6]?.includes("HPC") ? ["Project lead", "Implementing"] : ["Reporting", "Implementing"];
}
function organizationGroups(rows) {
  return [...group(rows, row => row[3]).entries()].map(([id, items]) => {
    const types = [...new Set(items.map(row=>row[9]).filter(Boolean))];
    return {
      id, name:items.find(row => row[4])?.[4] || "", type:types.length===1 ? types[0] : "Unclassified",
      clusters:[...new Set(items.map(row => row[2]))].sort(), roles:[...new Set(items.flatMap(rolesOf))].sort(), items,
    };
  }).sort((a,b) => (a.name || "\uffff").localeCompare(b.name || "\uffff"));
}
function timelinePeriods(partnersPage=false) {
  if (!partnersPage) return years.flatMap(reachPeriods);
  return [...new Set(years.flatMap(year => {
    const rows = live.get(String(year))?.partners || [];
    return [...rows, ...(year===2026 ? live.get("hpc")?.partners || [] : [])].map(row=>row[0]);
  }))].filter(inReportingWindow).sort((a,b)=>a-b);
}
function timeline(partnersPage) {
  const all=timelinePeriods(partnersPage);
  const recent=all.filter(period=>Math.floor(period/100)===filters.year);
  const position=all.indexOf(filters.period);
  if (!all.length) return "";
  const fallback=all.findIndex(period=>Math.floor(period/100)===filters.year);
  const playLabel=playback ? "Pause timeline" : "Play timeline";
  const stepButton = (direction, period, label) =>
    `<button type="button" class="icon-button" data-action="timeline-step" data-value="${direction}" data-period="${period||""}" aria-label="${label}" title="${label}"${period?"":" disabled"}>${uiIcon(direction)}</button>`;
  return `<section class="reporting-timeline" aria-label="Reporting timeline">
    <button type="button" class="timeline-play" data-action="timeline-play" data-value="${partnersPage?"partners":"reach"}" aria-label="${playLabel}" title="${playLabel}">
      <span class="timeline-play-icon ${playback?"is-playing":""}" aria-hidden="true"></span>
    </button>
    <div class="timeline-heading">
      <div class="timeline-title"><strong>Timeline</strong><span aria-live="polite">${filters.period ? titleMonth(filters.period) : "All months"}</span></div>
      <div class="timeline-nav">
        ${stepButton("previous",position>0?all[position-1]:null,"Previous reporting month")}
        ${stepButton("next",all[position+1],"Next reporting month")}
      </div>
    </div>
    <div class="timeline-track">
      <div class="timeline-scrub-row"><span>${titleMonth(all[0])}</span>
      <input id="period-scrub" type="range" min="0" max="${all.length-1}" value="${position<0?Math.max(0,fallback):position}" data-scrub="${partnersPage?"partners":"reach"}" aria-label="Timeline reporting period" aria-valuetext="${filters.period?titleMonth(filters.period):"All available months"}">
      <span>${titleMonth(all.at(-1))}</span></div>
      <div class="timeline-months" aria-label="Months in ${filters.year}">${recent.map(period=>`<button type="button" data-action="timeline-period" data-value="${period}" class="${period===filters.period?"active ":""}${reportingOpen(period,reportingDay)?"is-open":""}" aria-pressed="${period===filters.period}" aria-label="${reportingLabel(period)}" title="${reportingLabel(period)}">${titleMonth(period).split(" ")[0]}</button>`).join("")}</div>
    </div>
  </section>`;
}
function stopTimeline() {
  if (playback) window.clearInterval(playback);
  playback=null;
}
function selectTimelinePeriod(period) {
  if (filters.year!==Math.floor(period/100)) Object.assign(filters,{organization:[],rangeStart:0,rangeEnd:0});
  filters.year=Math.floor(period/100);
  filters.period=period;
  filters.qa="";
}
function playTimeline(partnersPage) {
  if (playback) {stopTimeline();return;}
  const all=timelinePeriods(partnersPage);
  if (!all.length) return;
  if (filters.period===all.at(-1) || !all.includes(filters.period)) {
    selectTimelinePeriod(all.find(period=>Math.floor(period/100)===filters.year) || all[0]);
  }
  playback=window.setInterval(()=>{
    const keepFocus=document.activeElement?.dataset.action==="timeline-play";
    const next=all[all.indexOf(filters.period)+1];
    if (!next) stopTimeline();
    else selectTimelinePeriod(next);
    render();
    if (keepFocus) main.querySelector('[data-action="timeline-play"]')?.focus({preventScroll:true});
  },1100);
}
function scopeFilters({partnersPage=false, organizationOptions=[], range=null, clusters=[], before="", after="", periodCaption="", actions=""}={}) {
  const keys = features.map(feature=>feature.key).filter(key=>key&&stateMatches(key));
  const options = keys.sort((a,b) => labelLocation(a)[1].localeCompare(labelLocation(b)[1]))
    .map(key => option(key, labelLocation(key)[1]));
  const periods=partnersPage ? monthsForPartners(filters.year) : reachPeriods(filters.year);
  const monthOptions = [...(partnersPage ? [option(0,"All available months")] : []), ...periods.map(p=>option(p,reportingLabel(p)))];
  const rangeOptions = periods.length ? periods.map(p=>option(p,reportingLabel(p))) : [option(0,"No months available")];
  const stateOptions = [...states,...(partnersPage&&filters.year>=2023&&filters.year<=2025?[unknownState]:[])].map(s=>option(s,s));
  const fields = `<div class="filters scope-filters" aria-label="Dashboard filters">
    ${select("year","Year",yearsForPartners())}
    ${range ? select("rangeStart","From month",rangeOptions,range.start)+select("rangeEnd","Through month",rangeOptions,range.end) :
      select("period","Reporting period",monthOptions)}
    ${facet("state","State","All states",stateOptions,"states")}
    ${facet("county","County","All counties",options,"counties")}
    ${partnersPage && !connection.publicAggregates ? facet("organization","Organization","All organizations",organizationOptions,"organizations") : ""}
    ${partnersPage ? facet("role","Partner role","All roles",["Reporting","Project lead","Implementing"].map(r=>option(r,r)),"roles") : ""}
    ${button("Reset","reset")}
  </div>`;
  const timelineControls=range ? "" : timeline(partnersPage);
  const summary=[
    periodCaption || (filters.period ? titleMonth(filters.period) : `${filters.year} · All months`),
    (filters.state.length || filters.county.length) ? areaLabel() : "",
    selectionCaption(clusters,"clusters"),
    partnersPage ? selectionCaption(filters.organization,"organizations") : "",
    partnersPage ? selectionCaption(filters.role,"roles") : "",
    partnersPage && filters.agency.trim() ? "Agency search applied" : "",
  ];
  return filterPanel(before+fields+timelineControls+after,summary,{
    label:timelineControls?"Filters & timeline":"Filters",actions,
  }) + reportingNotice(range ? range.end : filters.period,periods);
}

function clusterFilters(current, partnersPage=false, totals=null) {
  return `<div class="cluster-filter" role="group" aria-label="${partnersPage?"3W":"Reach"} cluster filters">${["",...data.clusters.filter(c=>partnersPage||c!=="Logistics")].map(cluster =>
    `<button data-action="cluster" data-value="${escape(cluster)}" aria-pressed="${cluster ? current.includes(cluster) : !current.length}"><span class="cluster-symbol">${cluster?clusterIcon(cluster):'<img alt="" src="./icons/clusters.svg">'}</span><strong>${escape(cluster==="SNFI"&&partnersPage?"S/NFI":cluster || "All clusters")}</strong>${totals? `<span class="tile-figure" data-count="${totals.get(cluster) ?? ""}" data-format="int">${fmt(totals.get(cluster))}</span>`:""}</button>`
  ).join("")}</div>`;
}

function reachClusters(fixedCluster) {
  return fixedCluster ? [fixedCluster] : filters.cluster.filter(cluster=>cluster!=="Logistics");
}
function reachRows(period, clusters) {
  if (!reachPeriodVisible(period)) return [];
  if (!clusters.length) return countyByPeriod.get(period)||partialByPeriod.get(period)||[];
  const selected = (reachByPeriod.get(period)||[]).filter(row=>clusters.includes(row[2]));
  if (clusters.length===1) return selected.map(([month,location,,demographic,value])=>[month,location,demographic,value]);
  // Use the same county and age-sex maxima as the all-cluster estimate.
  const maxima = new Map();
  for (const [month,location,,demographic,value] of selected) {
    const key = JSON.stringify([location,demographic]);
    maxima.set(key,[month,location,demographic,Math.max(value,maxima.get(key)?.[3] || 0)]);
  }
  return [...maxima.values()];
}
function countyReport(rows) {
  return [...group(rows, row=>row[1]).entries()]
    .map(([key, items])=>[key,sum(items.map(row=>row[3]))]).sort((a,b)=>b[1]-a[1]);
}
function shown(values) {
  return new Map([...values].filter(([key]) => locationMatches(key)));
}
function ranking(rows, label = "People reached") {
  const max = Math.max(1,rows[0]?.[1] || 0);
  if (!rows.length) return `<p class="empty">No county data for this selection.</p>`;
  return `<div class="rank-header"><span>Rank</span><span>County / state</span><span></span><span>${escape(label)}</span></div>
    <div class="rank-list">${rows.map(([key, amount],index)=>{
      const [state,county]=labelLocation(key);
      return `<button type="button" class="rank ${filters.county.includes(key)?"active":""}" data-action="pick" data-value="${escape(key)}">
        <span>${index+1}</span><span><strong>${escape(county || state)}</strong><small>${escape(state)}</small></span>
        <span class="bar"><b style="width:${100*amount/max}%"></b></span><strong class="number">${fmt(amount)}</strong>
      </button>`;
    }).join("")}</div>`;
}
function barRows(rows) {
  const max = Math.max(1,...rows.map(row=>row[1]));
  return `<div class="minichart">${rows.map(([name,value])=>`<div class="chart-row"><span>${escape(name)}</span><div class="bar"><b style="width:${100*value/max}%"></b></div><strong class="number">${fmt(value)}</strong></div>`).join("")}</div>`;
}
function populationPyramid(rows) {
  const values=new Map(rows);
  const maximum=Math.max(1,...values.values());
  const groups=[
    ["Older adults","Older men","Older women"],
    ["Adults","Adult men","Adult women"],
    ["Children","Boys","Girls"],
  ];
  const side=(value,total)=>{
    const share=formatShare(total>0 ? value/total : null);
    return `<div class="age-pyramid-side">
      <span class="age-pyramid-value"><strong>${fmt(value)}</strong>
        <span class="age-pyramid-share" title="Share of people reached in this age group">${share}</span></span>
      <span class="age-pyramid-track" aria-hidden="true"><i style="width:${value/maximum*100}%"></i></span>
    </div>`;
  };
  return `<div class="age-pyramid-wrap"><table class="age-pyramid" aria-label="People reached by age and sex" style="--age-count-width:${fmt(maximum).length}ch">
    <thead><tr><th scope="col" class="age-pyramid-male">Male</th>
      <th scope="col" class="age-pyramid-group">Age group</th>
      <th scope="col" class="age-pyramid-female">Female</th></tr></thead>
    <tbody>${groups.map(([label,maleKey,femaleKey])=>{
      const male=values.get(maleKey)??0;
      const female=values.get(femaleKey)??0;
      const total=male+female;
      return `<tr><td class="age-pyramid-male">${side(male,total)}</td>
        <th scope="row" class="age-pyramid-group">${label}</th>
        <td class="age-pyramid-female">${side(female,total)}</td></tr>`;
    }).join("")}</tbody>
  </table></div>`;
}
function mapLegend(bins) {
  const labels = bins.map((end, index) => `${fmt(bins[index-1] ?? 0)}–${fmt(end-1)}`);
  labels.push(`${fmt(bins.at(-1))}+`, "No data");
  return `<div class="map-meta" aria-label="Map legend">${labels.map((label,i)=>`<span><i class="swatch ${i===5?"hatch-nodata":""}"${i===5?"":` style="background:var(--ramp-${i+1})"`}></i>${label}</span>`).join("")}</div>`;
}
function countyMapSource() {
  return `<p class="map-source"><a target="_blank" rel="noreferrer" href="https://data.humdata.org/dataset/cod-ab-ssd">Boundaries · South Sudan COD-AB v03</a>. Boundaries and names shown do not imply official endorsement or acceptance by the United Nations.</p>`;
}
function countyMapFrame(view, bins, label) {
  return `<div class="map-frame">
      <div class="map-viewport">
        <canvas id="county-map" class="map" role="img" aria-label="${escape(label)}"></canvas>
        <div class="map-zoom" role="group" aria-label="Map zoom">
          <button type="button" class="button small" data-action="map-zoom" data-value="in" aria-label="Zoom in"${view.zoom>=3?" disabled":""}>+</button>
          <button type="button" class="button small" data-action="map-zoom" data-value="out" aria-label="Zoom out"${view.zoom<=1?" disabled":""}>−</button>
          <button type="button" class="button small" data-action="map-reset" aria-label="Reset map" title="Reset map">
            <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
          </button>
        </div>
        <div id="map-tooltip" class="map-tooltip" hidden><strong></strong><span></span></div>
      </div>
      <div class="map-footer">
        ${mapLegend(bins)}
        <button type="button" class="button small map-label-toggle" data-action="map-labels" aria-pressed="${view.labels}"><span aria-hidden="true"></span>County names</button>
      </div>
    </div>`;
}
function mapCard({presence=false, toggle=false, period=null, periodLabel=""}={}) {
  return card("County map", `${countyMapFrame(mapView, presence?presenceBins:reachBins,
    "County map. Use the county filter to select a county with the keyboard.")}
    <p class="map-note">${presence ? `Distinct organizations by county${periodLabel || period ? ` · ${escape(periodLabel || titleMonth(period))}` : ""}. ` : ""}Click a county to filter the page. Hold Ctrl or Cmd to add or remove counties.</p>
    ${countyMapSource()}`,
    "",toggle ? tabs([["reach","People reached"],["presence","Partner presence"]],filters.layer,"layer") : "");
}
function liveStatus(period) {
  if (review) return "";
  const year = Math.floor(period/100);
  if (!connection.configured) return "ActivityInfo offline";
  const state = connection.runs?.[year];
  const result = calculations.get(year);
  const coverage = result?.coverage[period] || [];
  if (!result && (!state || state==="loading")) return "Reading ActivityInfo";
  if (!result) return "ActivityInfo refresh required";
  if (state?.includes("failed") || (period>=202609 && connection.runs?.hpc?.includes("failed"))) return "Previous ActivityInfo data";
  if (!coverage.length) return "No eligible live data";
  if (coverage.length < 8 || (year<2026 && !result.intersectoral.some(row=>row[0]===period))) return "Partial live coverage";
  return period>=202609 ? "" : "Live ActivityInfo";
}
function liveStatusBadge(status) {
  return status ? badge(status,status!=="Live ActivityInfo") : "";
}
function reportingCard() {
  const status = liveStatus(filters.period);
  return card(status ? "Reporting status" : "Reporting sources", `${status ? `<div class="status-line">${liveStatusBadge(status)}</div>` : ""}
     <div class="meta-footer"><a href="#/sources">Live source coverage</a><a href="${methodUrl(filters.year,filters.period)}">Calculation methodology</a></div>`);
}
function coverageMessage(period, cluster) {
  if (review && !connection.publicAggregates) return "";
  const result = calculations.get(Math.floor(period/100));
  const available = result?.coverage[period] || [];
  const status = liveStatus(period);
  if (status === "Previous ActivityInfo data") return "Showing the last successful ActivityInfo read. Check Data sources for retrieval times and refresh status.";
  if (status === "Reading ActivityInfo") return "Reading reporting forms and calculating reach.";
  if (status === "ActivityInfo offline" || status === "ActivityInfo refresh required") return "Live reach is unavailable. Check the connection on Data sources.";
  if (cluster==="Education" && Math.floor(period/100)===2022 && period<202207)
    return "The live Education form can reproduce reporting closes from July. January–June figures are available in the historical workbook comparison.";
  if (cluster && !available.includes(cluster)) return result?.rules[cluster]?.status === "Unavailable" ?
    result.rules[cluster].note : "There are no eligible live inputs for this cluster in the selected period.";
  if (!cluster && partialByPeriod.has(period)) {
    const missing = data.clusters.filter(name=>name!=="Logistics"&&!available.includes(name));
    return `Partial intersectoral estimate using ${available.length} of 8 reach clusters. Included: ${available.join(", ")}. ` +
      (missing.length ? `Missing for this period: ${missing.join(", ")}. ` : "Some reporting periods or cluster rules are provisional. ") +
      "See Reconciliation for the workbook and published controls.";
  }
  if (!cluster && !available.length) return "There are no eligible live inputs in the selected period.";
  if (period >= 202609) {
    const sources=result?.sources?.[period]?.[cluster]||[];
    if (!cluster) return "This total uses eligible reports from South Sudan 5W and the HPC County Module. See Data sources for the reporting source used by each cluster.";
    if (!sources.length) return "No eligible input in either reporting stream for this cluster in the selected month. Its cumulative reach carries forward.";
    return `Selected monthly input from ${sources.join(" and ")}.${sources.length>1 ? " Each county uses one reporting stream." : ""}`;
  }
  if (!cluster) return "";
  const qualification = result?.rules[cluster]?.status === "Provisional" ? result.rules[cluster].note : "";
  return result?.updates[period]?.includes(cluster) ? qualification :
    ["No eligible input for this cluster in the selected month. Its cumulative reach carries forward.", qualification].filter(Boolean).join(" ");
}

async function checkOverviewPlanning() {
  if (!connection.configured || route().page || filters.year!==2026 || planningPending) return;
  const interval = ["ready","snapshot"].includes(overviewPlanning.state) ? activityInfoRefreshMs : 60000;
  if (Date.now()-planningChecked < interval) return;
  planningPending=true;
  try {
    const response=await fetch("./review-data/api/planning/2026.json");
    if (response.status===404) {
      // A running local server can still serve the new UI before its Python process is restarted.
      overviewPlanning={state:"snapshot",data:overviewPlanning.data || await request("/2026-planning-activityinfo.json")};
    } else {
      if (!response.ok) throw new Error("Planning request failed");
      overviewPlanning=await response.json();
    }
  } catch {
    overviewPlanning={state:overviewPlanning.data?"stale":"unavailable",data:overviewPlanning.data};
  } finally {
    planningChecked=Date.now();
    planningPending=false;
  }
  if (!route().page && filters.year===2026) render();
}

function rankBars(field, levels, counties, reached) {
  const locationsByRank=group(new Set([...counties.keys(),...reached.keys()]),key=>counties.get(key)?.[field] ?? "Unranked");
  const groups=[...new Set([...levels,...[...locationsByRank.keys()].filter(Number.isFinite)])].sort((a,b)=>a-b);
  if (locationsByRank.has("Unranked")) groups.push("Unranked");
  return groups.map(level=>{
    const locations=locationsByRank.get(level)||[];
    const reported=locations.filter(key=>reached.has(key));
    return [level,reported.length ? sum(reported.map(key=>reached.get(key))) : null,locations.length];
  });
}
function rankChart(heading, bars, maximum) {
  const scale=[0,25,50,75,100].map(tick=>`<span style="--tick:${tick}%">${chartNumber.format(maximum*tick/100)}</span>`).join("");
  return `<section class="card planning-rank${/severity/i.test(heading) ? " severity" : ""}">
    <h2>${heading}</h2>
    <p class="subtle">People reached</p>
    <div class="planning-plot">
      <div class="planning-axis" aria-hidden="true">${scale}</div>
      <ul class="planning-columns" aria-label="${heading}">
        ${bars.map(([level,value,count])=>{
          const reach=value===null?"Reach unavailable":fmt(value)+" people reached";
          const locations=`${count} ${count===1?"county":"counties"}`;
          return `<li tabindex="0" data-level="${escape(level)}" aria-label="${level}. ${reach}. ${locations}.">
            <span class="planning-column" style="--bar-height:${(value??0)/maximum*100}%"><strong>${value===null?"—":chartNumber.format(value)}</strong><i aria-hidden="true"></i></span>
            <span class="planning-level">${level}</span>
            <span class="planning-chart-tip" aria-hidden="true">${reach}<br>${locations}</span>
          </li>`;
        }).join("")}
      </ul>
    </div></section>`;
}

function planningTargets(counties, planRows, active) {
  if (active.length > 1) return null;
  return active.length ? new Map(planRows.map(row => [row.location, row.prioritized]))
    : new Map([...counties].map(([key, county]) => [key, county.peoplePrioritized]));
}

function totalPlanningTarget(locations, targets) {
  const values = targets && [...locations].map(key => targets.get(key));
  return values?.length && values.every(Number.isFinite) ? sum(values) : null;
}

function statePlanningChart(reached, counties, planRows, active, locations) {
  const targets=planningTargets(counties,planRows,active);
  const statesByLocation=group(locations,key=>labelLocation(key)[0]);
  const rows=[...statesByLocation].map(([state,keys])=>{
    const reporting=keys.filter(key=>reached.has(key));
    const reach=reporting.length ? sum(reporting.map(key=>reached.get(key))) : null;
    const target=totalPlanningTarget(keys,targets);
    return [state,reach,target];
  }).sort((a,b)=>(b[1]??-1)-(a[1]??-1)||(b[2]??-1)-(a[2]??-1)||a[0].localeCompare(b[0]));
  const peak=Math.max(0,...rows.flatMap(([,reach,target])=>[reach??0,target??0]));
  const step=chartAxisMaximum(peak,1)/4;
  const intervals=Math.max(1,Math.ceil(peak/step));
  const maximum=step*intervals;
  const ticks=Array.from({length:intervals+1},(_,index)=>
    `<span style="--tick:${index/intervals*100}%">${chartNumber.format(step*index)}</span>`).join("");
  const chart=`<div class="planning-state-chart" style="--state-tick-spacing:${100/intervals}%">
    <div class="planning-state-axis" aria-hidden="true"><span>State</span><div class="planning-state-ticks">${ticks}</div></div>
    <ul class="planning-states" aria-label="People by state">${rows.map(([state,reach,target])=>`<li>
      <span class="planning-state-name">${escape(state)}</span><div class="planning-state-series">
        ${(targets ? [["reached",reach],["prioritized",target]] : [["reached",reach]]).map(([label,value])=>{
          const exact=value===null?`${label==="reached"?"Reach":"Prioritized target"} unavailable`:`${fmt(value)} ${label}`;
          return `<span class="planning-state-mark ${label}" role="img" aria-label="${escape(exact)}" title="${escape(exact)}" style="--bar-width:${(value??0)/maximum*100}%">
            <i aria-hidden="true"></i><span aria-hidden="true">${value===null?"—":short.format(value)}</span>
          </span>`;
        }).join("")}
      </div></li>`).join("")}</ul>
    </div>`;
  return card(targets?"Reach vs. prioritized by state":"People reached by state",
    `<div class="planning-legend"><span><i></i>Reached</span>${targets?'<span><i class="prioritized"></i>Prioritized</span>':""}</div>${chart}`,
    targets ? (active.length?active[0]+" prioritized target":"Intersectoral prioritized target") : "Select one cluster or All clusters for a prioritized target.");
}

function clusterPlanningTable(planRows, locations, clusterTotals, active) {
  const byCluster=group(planRows,row=>row.cluster);
  const fundingFormat=new Intl.NumberFormat("en",{style:"currency",currency:"USD",maximumFractionDigits:0});
  const rows=data.clusters.filter(name=>name!=="Logistics"&&matches(active,name)).map(name=>{
    const records=byCluster.get(name)||[];
    const total=field=>locations.size && records.length===locations.size && records.every(row=>row[field]!=null)
      ? sum(records.map(row=>row[field])) : null;
    const reached=clusterTotals.get(name)??null;
    const target=total("prioritized");
    const share=target>0&&reached!==null ? reached/target : null;
    const coverage=share===null?"—":`<span class="planning-coverage"><span class="planning-coverage-track" aria-hidden="true"><i style="width:${Math.min(share,1)*100}%"></i></span><strong>${percent.format(share)}</strong></span>`;
    const requirement=total("requirement");
    return {share,cells:[`<span class="planning-cluster-name">${clusterIcon(name)}${escape(name==="SNFI"?"S/NFI":name)}</span>`,
      fmt(total("pin")),fmt(total("target")),fmt(target),requirement===null?"—":fundingFormat.format(requirement),fmt(reached),coverage]};
  }).sort((a,b)=>(b.share??-1)-(a.share??-1));
  return `<details class="card planning-progress"${clusterProgressOpen?" open":""}>
    <summary><h2>Cluster progress</h2><span class="subtle">${escape(titleMonth(filters.period))} reach against 2026 planning figures</span></summary>
    ${table(["Cluster","People in need","Targeted","Prioritized","Prioritized requirement (USD)","People reached","Reach / prioritized"],
      rows.map(row=>row.cells),"planning-table")}
    <p class="subtle planning-note">People reached divided by each cluster’s prioritized target. People can be reached by more than one cluster.</p>
  </details>`;
}

function overviewPlanningLayout(map, ranked, active, clusterTotals, {ageCard, supplementary, fallback}) {
  const plan=overviewPlanning.data;
  if (!plan) {
    const message=!connection.configured ? "Connect ActivityInfo to load the 2026 planning figures."
      : overviewPlanning.state==="loading" ? "Loading 2026 planning figures from ActivityInfo…"
      : "The 2026 planning figures are temporarily unavailable.";
    return `${card("2026 response planning",`<p role="status" class="subtle">${escape(message)}</p>`)}${fallback}`;
  }
  const counties=shown(Object.entries(plan.counties));
  const reached=new Map(ranked);
  // Leave unmatched reach in the rank charts and state totals instead of dropping it.
  const locations=new Set(features.filter(feature=>feature.key&&locationMatches(feature.key)).map(feature=>feature.key));
  const planRows=plan.clusters.filter(row=>locations.has(row.location)&&matches(active,row.cluster));
  const stateLocations=new Set([...locations,...reached.keys()]);
  const priority=rankBars("priority",[1,2,3,4,5],counties,reached);
  const severity=rankBars("severity",[3,4,5],counties,reached);
  const peak=Math.max(0,...[...priority,...severity].map(([,value])=>value??0));
  const maximum=chartAxisMaximum(peak,1);
  const rankSlots=Math.max(priority.length,severity.length);
  const rank=`<div class="planning-ranks" style="--rank-slots:${rankSlots}">${rankChart("Reach by priority rank",priority,maximum)}
    ${rankChart("Reach by severity",severity,maximum)}</div>`;
  return `<div class="grid overview-grid planning-grid">${map}<div class="stack planning-charts">
      ${rank}${ageCard}
    </div></div>
    <div class="planning-state-comparison">${statePlanningChart(reached,counties,planRows,active,stateLocations)}</div>
    ${clusterPlanningTable(planRows,locations,clusterTotals,active)}
    <p class="subtle planning-source">${["stale","snapshot"].includes(overviewPlanning.state)?`Planning data retrieved ${escape(sourceDate(plan.updated))}. `:""}
      <a href="${formLink(plan.form,2026)}" target="_blank" rel="noreferrer">ActivityInfo 2026 planning figures and county rankings</a>
    </p>${supplementary}`;
}

function overviewTarget(active, locations) {
  if (active.length > 1) return null;
  if (filters.year === 2026) {
    const plan = overviewPlanning.data;
    if (!plan) return null;
    const targets = planningTargets(Object.entries(plan.counties),
      plan.clusters.filter(row => row.cluster === active[0]), active);
    return totalPlanningTarget(locations, targets);
  }
  const plan = historicalHpcTargets[filters.year]?.targets[active[0] || "Overall"];
  if (!plan) return null;
  if (!filters.state.length && !filters.county.length) return plan.national;
  return totalPlanningTarget(locations, new Map(Object.entries(plan.counties)));
}

function overviewKeyFigures(reachLabel, scoped, ranked, active, clusterTotals) {
  const locations = new Set(features.map(feature => feature.key).filter(key => key && locationMatches(key)));
  const reachedLocations = ranked.filter(([, amount]) => amount > 0).map(([key]) => key);
  const reached = scoped.length ? sum(scoped.map(row => row[3])) : null;
  const target = overviewTarget(active, new Set([...locations, ...reachedLocations]));
  const share = target > 0 && reached !== null ? reached / target : null;
  const prioritized = filters.year === 2026;
  const targetName = prioritized ? "prioritized target" : "annual HPC target";
  const targetStatus = active.length > 1 ? "Select one cluster or All clusters for a target."
    : target === 0 ? `No people ${prioritized ? "prioritized" : "targeted"} in this selection.`
    : prioritized && overviewPlanning.state === "loading" && connection.configured ? "Loading prioritized target…"
    : `${filters.year} ${targetName} unavailable for this selection.`;
  const targetDetail = target > 0 ? prioritized ? `of ${fmt(target)} prioritized` : `Annual HPC target · ${fmt(target)}` : targetStatus;
  const bar = ratio => `<span class="overview-kpi-track" aria-hidden="true"><span style="--completion:${Math.min(Math.max(ratio, 0), 1) * 100}%"></span></span>`;
  const covered = scoped.length ? reachedLocations.filter(key => locations.has(key)).length : null;
  const available = data.clusters.filter(name => matches(active, name) && clusterTotals.has(name));
  return `<div class="overview-kpi overview-kpi-reach">
      <span class="overview-kpi-label">${escape(reachLabel)}</span>
      <strong class="overview-kpi-value">${fmt(reached)}</strong>
      ${share === null ? "" : bar(share)}
      <div class="overview-kpi-detail">
        <span>${escape(targetDetail)}</span>
        ${share === null ? "" : `<strong aria-label="${percent.format(share)} of the ${targetName}">${percent.format(share)}</strong>`}
      </div>
    </div>
    <div class="overview-kpi">
      <span class="overview-kpi-label">Counties with reported reach</span>
      <strong class="overview-kpi-value">${fmt(covered)}${locations.size ? ` <span>of ${fmt(locations.size)}</span>` : ""}</strong>
      ${covered !== null && locations.size ? bar(covered / locations.size) : ""}
    </div>
    <div class="overview-kpi">
      <span class="overview-kpi-label">Reach clusters available</span>
      <strong class="overview-kpi-value">${available.length || "—"}</strong>
      ${available.length ? `<ul class="overview-kpi-icons" aria-label="Available clusters">${available.map(name =>
        `<li aria-label="${escape(name)}" title="${escape(name)}">${clusterIcon(name)}</li>`).join("")}</ul>` : ""}
    </div>`;
}

/* Frosted-glass Overview hero: dials for reach, county coverage, clusters and FTS funding. */
const compactUsd = value => value == null || !Number.isFinite(value) ? "—" :
  value >= 1e9 ? `$${(value/1e9).toFixed(2)}B` : `$${(value/1e6).toFixed(1)}M`;
const countSpan = (value, format, text) =>
  `<span data-count="${value ?? ""}" data-format="${format}">${escape(text)}</span>`;
function dialMarkup({id, pct, aria, classes = "", style = "", core}) {
  const p = pct == null || !Number.isFinite(pct) ? 0 : Math.max(0, Math.min(100, pct));
  return `<div class="dial ${classes}" role="img" aria-label="${escape(aria)}" data-dial="${id}" data-pct="${p}"
    style="--p:${p};${style}"${pct == null ? " data-empty" : ""}><div class="dial-well"></div><div class="dial-core">${core}</div></div>`;
}
function miniDial(dial, caption, detail) {
  return `<div class="ov-mini">${dial}<div class="ov-mini-cap"><strong>${escape(caption)}</strong><span>${escape(detail)}</span></div></div>`;
}
function overviewHero(title, description, status, reachLabel, scoped, ranked, active, clusterTotals) {
  const locations = new Set(features.map(feature => feature.key).filter(key => key && locationMatches(key)));
  const reachedLocations = ranked.filter(([, amount]) => amount > 0).map(([key]) => key);
  const reached = scoped.length ? sum(scoped.map(row => row[3])) : null;
  const target = overviewTarget(active, new Set([...locations, ...reachedLocations]));
  const share = target > 0 && reached !== null ? reached / target : null;
  const prioritized = filters.year === 2026;
  const targetName = prioritized ? "prioritized target" : "annual HPC target";
  const targetStatus = active.length > 1 ? "Select one cluster or All clusters for a target."
    : target === 0 ? `No people ${prioritized ? "prioritized" : "targeted"} in this selection.`
    : prioritized && overviewPlanning.state === "loading" && connection.configured ? "Loading prioritized target…"
    : `${filters.year} ${targetName} unavailable for this selection.`;
  const targetDetail = target > 0 ? prioritized ? `of ${fmt(target)} prioritized` : `of ${fmt(target)} annual HPC target` : targetStatus;
  const covered = scoped.length ? reachedLocations.filter(key => locations.has(key)).length : null;
  const pool = data.clusters.filter(name => name !== "Logistics" && matches(active, name));
  const available = pool.filter(name => clusterTotals.has(name));

  progressRequest("funding");
  const funding = progressResults.get("funding");
  const plan = funding?.value?.plans?.find(item => item.year === filters.year);
  const fundShare = plan && plan.requirements > 0 && plan.funded >= 0 ? plan.funded / plan.requirements : null;

  const big = dialMarkup({
    id: "reach", classes: "dial-lg", pct: share == null ? null : share * 100,
    aria: share == null ? `${fmt(reached)} ${reachLabel.toLowerCase()}. ${targetDetail}`
      : `${percent.format(share)} of the ${targetName} reached: ${fmt(reached)} ${targetDetail}`,
    core: `<div class="dial-label">${escape(reachLabel)}</div>` +
      (share == null
        ? `<div class="dial-fig dial-fig-only">${countSpan(reached, "int", fmt(reached))}</div>`
        : `<div class="dial-fig">${countSpan(share, "pct", percent.format(share))}</div>
           <div class="dial-num">${countSpan(reached, "int", fmt(reached))}</div>`) +
      `<div class="dial-rule"></div><div class="dial-sub">${escape(targetDetail)}</div>`,
  });
  const counties = miniDial(dialMarkup({
    id: "counties", pct: covered != null && locations.size ? covered / locations.size * 100 : null,
    aria: `${fmt(covered)} of ${fmt(locations.size)} counties with reported reach`,
    core: `<div class="dial-fig">${countSpan(covered, "int", fmt(covered))}</div><div class="dial-sub">of ${fmt(locations.size)} counties</div>`,
  }), "Counties with reported reach", covered != null && covered === locations.size ? "Full county coverage" : areaLabel());
  const clusters = miniDial(dialMarkup({
    id: "clusters", classes: "dial-seg", style: `--segs:${Math.max(pool.length, 1)}`,
    pct: pool.length ? available.length / pool.length * 100 : null,
    aria: `${available.length} of ${pool.length} reach clusters available`,
    core: `<div class="dial-fig">${countSpan(available.length || null, "int", available.length ? fmt(available.length) : "—")}</div><div class="dial-sub">of ${fmt(pool.length)} clusters</div>`,
  }), "Reach clusters available", "One ring segment per cluster");
  const fundingState = plan ? "" : !funding ? "Loading FTS…" : "FTS unavailable";
  const money = miniDial(dialMarkup({
    id: "funding", classes: "dial-money", pct: fundShare == null ? null : fundShare * 100,
    aria: fundShare == null ? `FTS funding: ${fundingState || "requirements unavailable"}`
      : `${percent.format(fundShare)} of ${filters.year} plan requirements funded: ${compactUsd(plan.funded)} of ${compactUsd(plan.requirements)}`,
    core: fundShare == null
      ? `<div class="dial-fig">—</div><div class="dial-sub">${escape(fundingState || "No requirements")}</div>`
      : `<div class="dial-fig">${countSpan(fundShare, "pct", percent.format(fundShare))}</div>
         <div class="dial-sub">${countSpan(plan.funded, "usd", compactUsd(plan.funded))} of ${compactUsd(plan.requirements)}</div>`,
  }), "FTS funding received", `${filters.year} plan · national`);

  return `<section class="ov-hero${heroCompact ? " is-compact" : ""}" aria-labelledby="ov-title">
    <button type="button" class="ov-replay" data-action="replay-dials" aria-label="Replay animation" title="Replay animation">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></button>
    <div class="ov-hero-text">
      <div>
        <div class="ov-eyebrow">Overview</div>
        <div class="titleline"><h1 id="ov-title">${escape(title)}</h1>${status}</div>
        <p class="description">${escape(description)}</p>
      </div>
      <div class="ov-minis">${counties}${clusters}${money}</div>
    </div>
    <div class="ov-hero-main">${big}<div class="ov-main-cap"><strong>${escape(reachLabel)}</strong><span>${fmt(reached)}</span></div></div>
  </section>`;
}

/* Overview hero collapses into a pinned bar while scrolling down and expands at the top.
   Collapsing shifts the scroll position by the height it saves, so the content does not jump. */
let heroCompact = false;
let heroLock = 0;
let lastScrollY = window.scrollY;
function setHeroCompact(compact) {
  const hero = main.querySelector(".ov-hero");
  if (!hero || compact === heroCompact) return;
  const before = hero.offsetHeight;
  heroCompact = compact;
  hero.classList.toggle("is-compact", compact);
  heroLock = performance.now() + 450;
  if (compact) window.scrollBy(0, -Math.min(before - hero.offsetHeight, window.scrollY));
  lastScrollY = window.scrollY;
}
const onOverview = () => route().page === "" && performance.now() >= heroLock;
window.addEventListener("scroll", () => {
  const y = window.scrollY, down = y > lastScrollY;
  lastScrollY = y;
  if (!onOverview()) return;
  if (!heroCompact && down && y > 40) setHeroCompact(true);
  else if (heroCompact && !down && y < 24) setHeroCompact(false);
}, {passive: true});
window.addEventListener("wheel", event => {
  if (heroCompact && event.deltaY < 0 && window.scrollY <= 0 && onOverview()) setHeroCompact(false);
}, {passive: true});
let touchStartY = null;
window.addEventListener("touchstart", event => { touchStartY = event.touches[0]?.clientY ?? null; }, {passive: true});
window.addEventListener("touchmove", event => {
  const y = event.touches[0]?.clientY;
  if (heroCompact && touchStartY !== null && y - touchStartY > 30 && window.scrollY <= 0 && onOverview()) setHeroCompact(false);
}, {passive: true});
window.addEventListener("keydown", event => {
  if (heroCompact && ["Home", "PageUp", "ArrowUp"].includes(event.key) && window.scrollY <= 0 && onOverview()) setHeroCompact(false);
});
main.addEventListener("click", event => {
  const hero = event.target.closest(".ov-hero.is-compact");
  if (!hero || event.target.closest("a, button, select, input")) return;
  setHeroCompact(false);
  window.scrollTo({top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
});

const dialMemory = new Map();
let dialRun = 0;
function playDials(force = false) {
  const run = ++dialRun;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const formats = {int: value => fmt(Math.round(value)), pct: value => percent.format(value), usd: compactUsd};
  const numeric = element => element.dataset.count !== "" && Number.isFinite(Number(element.dataset.count));
  const items = [];
  const consider = (id, counts, dial, pct, delay) => {
    const key = `${pct}|${counts.map(element => element.dataset.count).join("|")}`;
    const changed = force || (dialMemory.get(id) !== key && !playback);
    dialMemory.set(id, key);
    if (changed && !reduce) items.push({dial, pct, counts, delay});
  };
  main.querySelectorAll(".dial[data-dial]").forEach((dial, index) =>
    consider(dial.dataset.dial, [...dial.querySelectorAll("[data-count]")].filter(numeric), dial, Number(dial.dataset.pct), index * 150));
  main.querySelectorAll(".cluster-filter .tile-figure[data-count]").forEach((figure, index) => {
    if (numeric(figure)) consider(`chip-${index}`, [figure], null, 0, 260 + index * 60);
  });
  if (!items.length) return;
  const duration = 1600;
  const ease = t => 1 - Math.pow(1 - t, 4);
  const paint = (item, t) => {
    const k = ease(t);
    if (item.dial) item.dial.style.setProperty("--p", item.pct * k);
    for (const element of item.counts) element.textContent = formats[element.dataset.format](Number(element.dataset.count) * k);
  };
  items.forEach(item => paint(item, 0));
  const start = performance.now();
  const frame = now => {
    if (run !== dialRun) return;
    let running = false;
    for (const item of items) {
      const t = Math.min(1, Math.max(0, (now - start - item.delay) / duration));
      paint(item, t);
      if (t < 1) running = true;
    }
    if (running) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function renderReach(page, cluster = "") {
  const active = reachClusters(cluster);
  const rows = reachRows(filters.period,active);
  const scoped = rows.filter(row=>locationMatches(row[1]));
  const ranked = countyReport(scoped);
  const county = filters.county.length===1 ? labelLocation(filters.county[0])[1] : "";
  const area = areaLabel();
  const status = liveStatus(filters.period);
  const reachLabel = active.length>1 ? "Selected-cluster reach" :
    !active.length && partialByPeriod.has(filters.period) ? "Partial intersectoral reach" : "People reached";
  const layerPresence = !cluster && filters.layer==="presence";
  const partnerPeriod = monthsForPartners(filters.year).filter(p=>p<=filters.period).at(-1);
  const localPresence = spanPartners(partnerPeriod).filter(row=>row[0]===partnerPeriod && matches(active,row[2]));
  const organizationValues = new Map([...group(localPresence,row=>row[1])].map(([key,items])=>[key,new Set(items.map(row=>row[3])).size]));
  const mapValues = layerPresence ? shown(organizationValues) : new Map(ranked);
  const title = cluster ? `${cluster} response` : page==="geography" ? "County profiles" : "Response reach";
  const demo = data.demographics.map(name=>[name,sum(scoped.filter(row=>row[2]===name).map(row=>row[3]))]);
  const message = active.length>1 ? selectedReachNote(active,filters.period) : coverageMessage(filters.period,active[0]);
  const coverageNotice = message ? `<p class="notice reach-notice"><span>${escape(message)}</span><a href="${methodUrl(filters.year,filters.period,cluster||"")}">How it is calculated</a></p>` : "";
  const ageChart=page ? `<div class="age-sex">${barRows(demo)}</div>` : populationPyramid(demo);
  const ageCard=card(`Age and sex · ${area}`,scoped.length ? ageChart : '<p class="empty">No reach estimate for this selection.</p>');
  const namesAction=`<div class="meta-footer">${button("View partner presence","county-partners","",cluster)}<span>${partnerPeriod?`3W view · ${titleMonth(partnerPeriod)}`:"No compatible live 3W records"}</span></div>`;
  const clusterTotals = new Map(clusterMetrics().map(item=>[item.name,item.total]));
  const clusterBreakdown=card("Reach by cluster",barRows([...clusterTotals].filter(([name])=>matches(active,name))),
    "People may be reached by more than one cluster.",'<a class="button small" href="#/clusters">View clusters</a>');
  const allReach = active.length ? reachRows(filters.period,[]).filter(row=>locationMatches(row[1])) : scoped;
  if (allReach.length) clusterTotals.set("",sum(allReach.map(row=>row[3])));
  const map=mapCard({presence:layerPresence,toggle:!cluster,period:partnerPeriod});
  let layout;
  if (page==="geography" || cluster) {
    const list=layerPresence?[...mapValues].filter(([key])=>labelLocation(key)[1]).sort((a,b)=>b[1]-a[1]):ranked;
    const focus=county ? card(county,
      `<div class="county-profile"><strong>${scoped.length?fmt(sum(scoped.map(row=>row[3]))):"—"}</strong><span>${reachLabel}</span></div>${namesAction}`,
      `${labelLocation(filters.county[0])[0]} · ${titleMonth(filters.period)}`) : "";
    layout=`<div class="grid geography-grid"><div class="stack">${map}${reportingCard()}</div><div class="stack">
      ${focus}${card(layerPresence?"Counties by partner presence":"Counties by people reached",
      ranking(list,layerPresence?"Organizations":reachLabel) + (focus?"":namesAction),
      layerPresence && partnerPeriod ? `Partner presence · ${titleMonth(partnerPeriod)}` : titleMonth(filters.period))}
      ${ageCard}</div></div>`;
  } else {
    const stateVolumes=[...group(scoped,row=>labelLocation(row[1])[0])].map(([state,items])=>[state,sum(items.map(row=>row[3]))])
      .sort((a,b)=>b[1]-a[1]);
    layout=`<div class="grid overview-grid"><div class="stack">${map}${reportingCard()}</div><div class="stack">
      ${card(county?`County snapshot · ${county}`:"Reach by state",barRows(stateVolumes),
      titleMonth(filters.period),`<a class="button small" href="#/geography">Explore counties</a>`)}
      ${filters.county.length?namesAction:""}${ageCard}</div></div><div class="full">${clusterBreakdown}</div>`;
    if (!page && filters.year===2026) {
      checkOverviewPlanning();
      const supplementary=`<div class="stack planning-supplementary">${reportingCard()}${filters.county.length?namesAction:""}</div>`;
      layout=overviewPlanningLayout(map,ranked,active,clusterTotals,{ageCard,supplementary,fallback:layout});
    }
  }
  const overview = !page && !cluster;
  const metrics = overview ? "" :
    metric(scoped.length?fmt(sum(scoped.map(row=>row[3]))):"—",reachLabel) +
    metric(scoped.length?fmt(new Set(scoped.filter(row=>row[3]>0).map(row=>row[1])).size):"—","Counties with reported reach") +
    (active.length?"":metric((calculations.get(filters.year)?.coverage[filters.period]?.length)||"—","Reach clusters available"));
  const heading = `${area} · Cumulative through ${titleMonth(filters.period)}`;
  main.innerHTML = (overview
    ? overviewHero(title, heading, liveStatusBadge(status), reachLabel, scoped, ranked, active, clusterTotals)
    : top(title, heading, metrics, liveStatusBadge(status))) +
    scopeFilters({clusters:active}) +
    (cluster ? clusterLinks(cluster) : clusterFilters(active,false,page===""?clusterTotals:null)) + coverageNotice + layout +
    (cluster?`<div class="full">${card("Cluster reporting", clusterDetails(cluster))}</div>`:"");
  setupMap(mapValues, layerPresence, reachLabel.toLowerCase());
  if (overview) playDials(viewEntering);
}
function selectedReachNote(clusters, period) {
  const available = calculations.get(Math.floor(period/100))?.coverage[period] || [];
  const missing = clusters.filter(cluster=>!available.includes(cluster));
  return "The combined estimate takes the highest selected-cluster value for each county and age-sex group." +
    (missing.length ? ` Reach data unavailable for ${missing.join(", ")}.` : "");
}
function clusterLinks(active = "") {
  return `<div class="cluster-links">${data.clusters.map(name=>`<a class="${name===active?"active":""}" href="#/clusters/${clusterSlug(name)}">${clusterIcon(name)}${escape(name)}</a>`).join("")}</div>`;
}
function clusterMetrics() {
  const scoped=(reachByPeriod.get(filters.period)||[]).filter(row=>locationMatches(row[1]));
  return [...group(scoped,row=>row[2])].map(([name,rows])=>({
    name, total:sum(rows.map(row=>row[4])),
    counties:new Set(rows.filter(row=>row[4]>0).map(row=>row[1])).size,
  })).sort((a,b)=>b.total-a.total);
}
function renderClusters() {
  const items=clusterMetrics();
  const counties=features.filter(feature=>locationMatches(feature.key)).length;
  const period=filters.period;
  const previous=period%100>1 && reachByPeriod.has(period-1) ? 
    group((reachByPeriod.get(period-1)||[]).filter(row=>locationMatches(row[1])),row=>row[2]) : null;
  const max=items[0]?.total||1;
  const logistics=spanPartners(period).filter(row=>row[2]==="Logistics"&&locationMatches(row[1]));
  const cards=items.map(({name,total,counties:covered})=>{
    const before=previous?.get(name);
    const change=before?Math.round(total-sum(before.map(row=>row[4]))):null;
    return `<a class="cluster-card" href="#/clusters/${clusterSlug(name)}">
      <div class="cluster-card-head"><span class="cluster-symbol">${clusterIcon(name)}</span><h2>${escape(name)}</h2><span aria-hidden="true">↗</span></div>
      <div class="cluster-card-value"><strong>${fmt(total)}</strong><span>People reached</span></div>
      <div class="bar"><b style="width:${Math.max(0,total/max*100)}%"></b></div>
      <div class="cluster-card-foot"><span>${fmt(covered)} of ${fmt(counties)} counties</span>
        ${change===null?"":`<span title="Change in cumulative reach from the previous month">${change>0?"+":""}${fmt(change)} vs ${titleMonth(period-1).split(" ")[0]}</span>`}</div>
    </a>`;
  }).join("");
  const stateCounts=[...group((reachByPeriod.get(period)||[]).filter(row=>locationMatches(row[1])&&row[4]>0),
      row=>labelLocation(row[1])[0])].sort(([a],[b])=>a.localeCompare(b)).map(([state,rows])=>
      [state,...items.map(({name})=>new Set(rows.filter(row=>row[2]===name).map(row=>row[1])).size)]);
  const maxCoverage=Math.max(1,...stateCounts.flatMap(row=>row.slice(1)));
  main.innerHTML=top("Cluster analysis","Explore how reach and geographic coverage vary across clusters.", "",liveStatusBadge(liveStatus(period))) +
    scopeFilters()+`<div class="cluster-board">${cards}${data.clusters.filter(name=>name!=="Logistics"&&!items.some(item=>item.name===name)).map(name=>
      `<a class="cluster-card" href="#/clusters/${clusterSlug(name)}"><div class="cluster-card-head"><span class="cluster-symbol">${clusterIcon(name)}</span><h2>${escape(name)}</h2></div><div class="cluster-card-foot"><span>Live figures unavailable</span></div></a>`
    ).join("")}
      <a class="cluster-card logistics-card" href="#/clusters/logistics">
       <div class="cluster-card-head"><span class="cluster-symbol">${clusterIcon("Logistics")}</span><h2>Logistics</h2><span aria-hidden="true">↗</span></div>
       <div class="cluster-card-value"><strong>${logistics.length?fmt(new Set(logistics.map(row=>row[3])).size):"—"}</strong><span>Organizations in 3W</span></div>
       <div class="cluster-card-foot"><span>${logistics.length?"Reported operational presence":"No Logistics records for this selection"}</span></div>
      </a></div><p class="description">Bars compare cluster reach. A person may appear in more than one cluster.</p>
      <div class="full">${card("Geographic coverage by cluster",
        table(["State",...items.map(item=>item.name)],stateCounts.map(([state,...counts])=>[`<strong>${escape(state)}</strong>`,
          ...counts.map(value=>heatCell(value,maxCoverage))]),"partner-table matrix-table"),"Number of counties with positive reported reach in each state.")}</div>`;
}
function clusterDetails(name) {
  const rule = calculations.get(filters.year)?.rules[name];
  const method = publicMethod(name,filters.year);
  const forms = data.forms.filter(([year,cluster])=>year===filters.year && cluster===name);
  if (filters.year===2026) forms.push(...data.forms.filter(row=>row[2]===hpcId));
  return `<div class="notes"><p>${escape(method)}</p>
    ${rule?`<p>${escape(rule.note)}</p>`:""}
    ${filters.year===2026&&data.hpcGaps[name]?`<p>HPC qualification · ${escape(data.hpcGaps[name])}</p>`:""}
    <div class="meta-footer">${forms.map(row=>`<a href="${formLink(row[2],row[0])}" target="_blank" rel="noreferrer">${row[2]===hpcId?"HPC County Module":`ActivityInfo ${escape(row[3])} form`}</a>`).join("")}
    <a href="${methodUrl(filters.year,filters.period,name)}">Calculation methodology</a>
    ${button(`View ${name} agencies`,"county-partners","small",name)}</div></div>`;
}

function clusterTag(cluster) {
  return `<span class="cluster-tag ${clusterSlug(cluster)}">${clusterIcon(cluster)}${escape(cluster)}</span>`;
}
function roleTag(role) {
  return `<span class="role-tag ${norm(role)}">${escape(role)}</span>`;
}
function heatCell(value,max) {
  const level=value?Math.max(1,Math.ceil(value/Math.max(1,max)*4)):0;
  return `<span class="heat-value heat-${level}">${fmt(value)}</span>`;
}
function partnerActivityPoints(rows, periods, cumulative) {
  if (!periods.length) return [];
  const byMonth = group(rows,row=>row[0]);
  const reported = new Set(periods);
  const throughMonth = new Set();
  return Array.from({length:periods.at(-1)-periods[0]+1},(_,index)=>{
    const period = periods[0]+index;
    if (!reported.has(period)) return [period,null];
    const agencies = new Set((byMonth.get(period)||[]).map(row=>row[3]));
    if (cumulative) for (const agency of agencies) throughMonth.add(agency);
    return [period,cumulative?throughMonth.size:agencies.size];
  });
}
function partnerActivityChart(points, cumulative, rangeStart=0) {
  const title=cumulative?"Cumulative agencies by month":"Agencies by month";
  const highest=Math.max(1,...points.map(([,value])=>value ?? 0));
  return card(title,points.length ?
    `<ul class="agency-bars" role="list" aria-label="${title}" style="--period-count:${points.length}">
      ${points.map(([period,value])=>`<li aria-label="${titleMonth(period)}, ${value===null?"no reporting data":`${fmt(value)} distinct agencies`}">
        <span class="agency-bar-track"><i style="height:${85*(value ?? 0)/highest}%"><strong>${fmt(value)}</strong></i></span>
        <span>${trendMonths[period%100-1]}</span>
      </li>`).join("")}
    </ul><details class="trend-figures"><summary>Monthly agency figures</summary>${
      table(["Reporting month","Distinct agencies"],points.map(([period,value])=>[titleMonth(period),fmt(value)]),"progress-table")}</details>`
    : '<p class="empty">No partner reporting months are available.</p>',
    cumulative?`Each agency is counted once from ${rangeStart ? titleMonth(rangeStart) : "January"} through each month.`:
      "Each bar counts distinct agencies in that month.");
}
function agencyRing(slices, total) {
  const radius = 102;
  const radians = Math.PI / 180;
  const circumference = 2 * Math.PI * radius;
  let angle = 120;
  const arcs = slices.map(([type,key,count])=>{
    const sweep = 300 * count / total;
    const gap = Math.min(3.6,sweep / 2);
    const length = (sweep - gap) * radians * radius;
    // Reduce the stroke for tiny slices so the rounded caps fit inside their share.
    const stroke = Math.min(16,length * .95);
    const start = angle + gap / 2 + (stroke / 2) / (radius * radians);
    angle += sweep;
    return `<circle data-type="${key}" cx="120" cy="120" r="${radius}" fill="none" style="--segment-stroke:${stroke}px"
      stroke="url(#agency-ring-${key})" stroke-linecap="round" stroke-dasharray="${length-stroke} ${circumference}"
      transform="rotate(${start} 120 120)"><title>${type} · ${fmt(count)} ${count===1?"agency":"agencies"} · ${formatShare(count/total)}</title></circle>`;
  }).join("");
  return `<div class="agency-donut">
    <svg viewBox="0 0 240 218" aria-hidden="true">
      <defs>${slices.map(([,key])=>`<linearGradient id="agency-ring-${key}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--agency-${key})"></stop><stop offset="100%" stop-color="var(--agency-${key}-shade,var(--agency-${key}))"></stop>
      </linearGradient>`).join("")}</defs>${arcs}
    </svg>
    <div class="agency-donut-total"><strong>${fmt(total)}</strong><span>Distinct ${total===1?"agency":"agencies"}</span></div>
  </div>`;
}

function partnerTypeChart(organizations, periodLabel) {
  const total = organizations.length;
  if (!total) return card("Agencies by type",'<p class="empty">No agencies match the selected filters.</p>',periodLabel);
  const majorTypes = new Map([["NNGO","nngo"],["INGO","ingo"],["UN","un"]]);
  const grouped = group(organizations,org=>org.type);
  const other = [...grouped].filter(([type])=>!majorTypes.has(type)).sort(([a],[b])=>a.localeCompare(b));
  const slices = [...[...majorTypes].map(([type,key])=>[type,key,grouped.get(type)?.length || 0]),
    ["Other types","other",sum(other.map(([,orgs])=>orgs.length))]].filter(([, , count])=>count>0);
  const legend = slices.map(([type,key,count])=>{
    const tile = `<i aria-hidden="true"></i>
      <span class="agency-type-name"><strong>${type}${key==="other"?uiIcon("chevron"):""}</strong><span>${fmt(count)} ${count===1?"agency":"agencies"}</span></span>
      <strong class="agency-type-share">${formatShare(count/total)}</strong>`;
    return `<li class="agency-type-tile agency-type-${key}">${key==="other" ? `<details>
      <summary class="agency-type-tile-body">${tile}</summary>
      <ul class="agency-type-breakdown">${other.map(([name,orgs])=>`<li><span>${escape(name)}</span><strong>${fmt(orgs.length)}</strong></li>`).join("")}</ul>
      ${grouped.has("Unclassified")?'<p class="agency-type-note">Unclassified agencies have no confirmed organization type.</p>':""}
    </details>` : `<div class="agency-type-tile-body">${tile}</div>`}</li>`;
  }).join("");
  return card("Agencies by type",`<div class="agency-type-visual">${agencyRing(slices,total)}
    <ul class="agency-type-legend" role="list">${legend}</ul></div>`,periodLabel);
}
const matrixClusterLabels = {
  CCCM:"Camp Coordination and Camp Management (CCCM)",
  FSL:"Food Security and Livelihoods (FSL)",
  SNFI:"Shelter and Non-Food Items (S/NFI)",
  WASH:"Water, Sanitation and Hygiene (WASH)",
};

function matrixClusterHeader(cluster) {
  const label = escape(matrixClusterLabels[cluster] || cluster);
  return `<span class="matrix-cluster-icon" tabindex="0" role="img" aria-label="${label}" title="${label}">
    ${clusterIcon(cluster)}<span class="matrix-cluster-tooltip" aria-hidden="true">${label}</span>
  </span>`;
}

function partnerCountyCounts(rows) {
  return new Map([...group(rows,row=>row[1])].filter(([key])=>labelLocation(key)[1])
    .map(([key,items])=>[key,new Set(items.map(row=>row[3])).size]));
}

function renderPartnerClusterMaps(rows, clusters, periodLabel) {
  const clusterRows=group(rows,row=>row[2]);
  const maps=data.clusters.filter(cluster=>matches(clusters,cluster)).sort().map(cluster=>{
    const items=clusterRows.get(cluster)||[];
    return {cluster, total:new Set(items.map(row=>row[3])).size, counties:partnerCountyCounts(items)};
  });
  const cards=maps.map(({cluster,total,counties})=>{
    const name=cluster==="SNFI" ? "S/NFI" : cluster;
    const label=`${name} organizations by county. Use the county filter to select a county with the keyboard.`;
    return `<article class="partner-cluster-map card" data-cluster-map="${escape(cluster)}">
      <header><span class="cluster-symbol">${clusterIcon(cluster)}</span><h3>${escape(name)}</h3></header>
      <div class="map-viewport"><canvas class="map" role="img" aria-label="${escape(label)}"></canvas>
        <div class="map-tooltip" hidden><strong></strong><span></span></div></div>
      <div class="partner-cluster-total"><strong>${fmt(total || null)}</strong><span>${total ? "Distinct organizations" : "No matching reports"}</span></div>
      ${total && !counties.size ? '<p class="subtle">No county-level reports</p>' : ""}
    </article>`;
  }).join("");
  main.insertAdjacentHTML("beforeend",`<section class="partner-cluster-maps" aria-labelledby="cluster-maps-title">
    <div class="partner-cluster-maps-header"><div><h2 id="cluster-maps-title">Organizations by county and cluster</h2>
      <p class="subtle">${escape(periodLabel)} · Distinct organizations per county</p></div>${mapLegend(presenceBins)}</div>
    <div class="partner-cluster-map-grid">${cards}</div>
    <p class="map-note">Click a county to filter all maps. Hold Ctrl or Cmd to select multiple counties. Cluster totals count each organization once and include state-level reports.</p>
    ${countyMapSource()}
  </section>`);
  const view={labels:false,zoom:1};
  for (const [index,tile] of [...main.querySelectorAll("[data-cluster-map]")].entries()) {
    setupCountyMap(tile.querySelector("canvas"),tile.querySelector(".map-tooltip"),maps[index].counties,true,view);
  }
}

function renderPartners(forcedCluster = "") {
  if (connection.publicAggregates) filters.tab = "matrix";
  const showClusterMaps=!forcedCluster && route().detail==="maps";
  const clusters = forcedCluster ? [forcedCluster] : filters.cluster;
  const sourceRows = partners();
  const organizationOptions = [...new Set([...filters.organization,...sourceRows.map(row=>row[4]).filter(Boolean)])]
    .sort((a,b)=>a.localeCompare(b)).map(name=>option(name,name));
  const cumulative = filters.presenceMode==="cumulative";
  const selected = filters.period;
  const availablePeriods = monthsForPartners(filters.year);
  const range = filters.presenceMode==="range" ? partnerRange(availablePeriods) : null;
  const withinRange = period=>period>=range.start && period<=range.end;
  const yearMatches = period=>Math.floor(period/100)===filters.year && inReportingWindow(period);
  const scopeMatches = period=>yearMatches(period) &&
    (range ? withinRange(period) : !selected || (cumulative ? period<=selected : period===selected));
  const history = applyPartnerFilters(sourceRows.filter(row=>yearMatches(row[0])),clusters);
  const all = history.filter(row=>scopeMatches(row[0]));
  const orgs = organizationGroups(all);
  const named = orgs.filter(org=>org.name);
  const coverage = filters.year===2022 ? "2022 ActivityInfo coverage is limited to Education and Health." :
    filters.year<=2025 ? "Some Logistics records are state level. Unmatched state labels appear under Unverified state." : "";
  const periods = availablePeriods.filter(period=>range ? withinRange(period) : !selected || period<=selected);
  const aggregate = range ? (range.start ? `${titleMonth(range.start)} – ${titleMonth(range.end)}` : "No reporting months available") :
    cumulative && periods.length ? `January through ${titleMonth(selected || periods.at(-1))}` :
      selected ? titleMonth(selected) : `${filters.year} · All available months`;
  const hasPresence = live.has(String(filters.year)) || (filters.year===2026 && live.has("hpc"));
  const status = hasPresence ? "Review preview" : liveStatus(filters.year*100+1);
  const location = areaLabel();
  const sourceNote = filters.year===2026 ? "South Sudan 5W and the HPC County Module supply partner records. Each cluster and location uses one reporting stream per month. Cross-module organization identities are provisional." :
    coverage;
  const countyCounts=partnerCountyCounts(all);
  const agencySearch=connection.publicAggregates ? "" : `<label class="field partner-search"><span>Agency search</span><input type="search" class="control" data-filter="agency" value="${escape(filters.agency)}" placeholder="Search agency name"></label>`;
  const views=forcedCluster ? clusterLinks(forcedCluster) : `<nav class="partner-view-tabs" aria-label="3W views">
    <a class="button small" href="#/partners"${showClusterMaps?"":' aria-current="page"'}>Summary</a>
    <a class="button small" href="#/partners/maps"${showClusterMaps?' aria-current="page"':""}>Cluster maps</a>
  </nav>`;
  const header=top(forcedCluster?`${forcedCluster} operational presence`:"Partner presence",`${location} · ${aggregate}`,
    metric(fmt(hasPresence?orgs.length:null),cumulative?"Cumulative organizations":"Distinct organizations")+
    metric(fmt(hasPresence?new Set(all.map(row=>row[2])).size:null),"Clusters")+metric(fmt(hasPresence?countyCounts.size:null),"Counties"),
    badge(status)) + views +
    scopeFilters({partnersPage:true,organizationOptions,range,clusters,periodCaption:aggregate,
      before:`<div class="partner-mode toolbar" role="group" aria-label="Organization count mode">${tabs([["monthly","Monthly"],["cumulative","Cumulative"],["range","Month range"]],filters.presenceMode,"partner-mode")}</div>`,
      after:showClusterMaps?agencySearch:"",
      actions:!review && filters.year===2026 ? `<a class="button small" href="${partnerAuditUrl}">3W reconciliation log</a>` : "",
    }) + (forcedCluster?"":clusterFilters(clusters,true)) +
    (sourceNote?`<p class="notice">${escape(sourceNote)}</p>`:"");
  if (showClusterMaps) {
    main.innerHTML=header;
    renderPartnerClusterMaps(all,clusters,aggregate);
    return;
  }
  let detail;
  if (filters.tab==="matrix") {
    const columns = data.clusters.filter(c=>matches(clusters,c));
    const rows = [...group(all,row=>row[1]).entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,items])=>{
      const [state,county]=labelLocation(key);
      return [state,county || "State only",...columns.map(c=>new Set(items.filter(row=>row[2]===c).map(row=>row[3])).size),
        new Set(items.map(row=>row[3])).size];
    });
    downloadable = {filename:"county-by-cluster.csv", rows:[["State","County / level",...columns,"Distinct total"],...rows]};
    const max=Math.max(1,...rows.flatMap(row=>row.slice(2,-1)));
    detail = `<div class="matrix-key"><span>Organizations per cluster</span>${[0,1,2,3,4].map(level=>`<i class="heat-${level}"></i>`).join("")}<span>Higher counts</span></div>
      <div class="county-cluster-matrix" style="--matrix-count-columns:${columns.length+1}">` +
      table(["Location",...columns,"Distinct total"],rows.map(([state,county,...counts])=>[
        `<strong>${escape(county==="State only"?state:county)}</strong>`,
        ...counts.slice(0,-1).map(value=>heatCell(value,max)),`<strong>${fmt(counts.at(-1))}</strong>`,
      ]),"partner-table matrix-table",(column,index)=>index>0&&index<=columns.length ? matrixClusterHeader(column) : escape(column)) +
      "</div>";
  } else if (filters.tab==="activities") {
    const legacy = live.get(String(filters.year))?.activities || [];
    const rows = [...legacy,...(filters.year===2026?live.get("hpc")?.activities||[]:[])]
      .filter(row=>scopeMatches(row[0])&&locationMatches(row[1])&&agencyMatches(row[3])&&matches(clusters,row[2])&&matches(filters.role,row[7]))
      .map(row=>[titleMonth(row[0]),row[3],row[2],row[4],row[5],row[6]||"State only",row[7],row[8]]);
    downloadable = {filename:"reported-activities.csv", rows:[["Period","Agency","Cluster","Activity","State","County / level","Role","Source coverage"],...rows]};
    detail = `<p class="notice">Activities appear when the form reports both an activity label and a named agency.</p>` +
      table(["Activity & agency","Cluster","Location","Role","Period"],rows.map(([period,agency,cluster,activity,state,county,role])=>[
        `<strong>${escape(activity)}</strong><small>${escape(agency)}</small>`,clusterTag(cluster),
        `<strong>${escape(county==="State only"?state:county)}</strong><small>${escape(county==="State only"?county:state)}</small>`,roleTag(role),escape(period),
      ]),"partner-table activity-table");
  } else {
    const rows = named.map(org=>[org.name,org.clusters.join(", "),org.roles.join(" / "),
      [...new Set(org.items.map(row=>labelLocation(row[1])[1]||labelLocation(row[1])[0]+" (state only)"))].join(", "),org.type]);
    const columns = ["Agency name","Cluster","Role","Locations"];
    downloadable = {filename:"agency-names.csv", rows:[[...columns,"Organization type"],...rows]};
    detail = table(columns,named.map((org,index)=>[
      `<strong>${escape(org.name)}</strong><small>${escape(org.type)}</small>`,`<div class="pill-list">${org.clusters.map(clusterTag).join("")}</div>`,
      `<div class="pill-list">${org.roles.map(roleTag).join("")}</div>`,escape(rows[index][3]),
    ]),"partner-table names-table");
  }
  const points = partnerActivityPoints(range ? all : history,periods,cumulative || Boolean(range));
  main.innerHTML = header +
    partnerActivityChart(points,cumulative || Boolean(range),range?.start) +
    `<div class="full grid partner-coverage">${mapCard({presence:true,period:selected,periodLabel:aggregate})}${partnerTypeChart(orgs,aggregate)}</div>` +
    `<div class="full partner-directory">${card(connection.publicAggregates ? "Organizations by county and cluster" : "Agency directory",
       `${agencySearch}
       ${connection.publicAggregates ? "" : `<div class="full">${tabs([["names","Agency names"],["activities","Reported activities"],["matrix","County × cluster"]],filters.tab,"partner-tab")}</div>`}${detail}
       <div class="meta-footer"><span>${connection.publicAggregates ? `${fmt(orgs.length)} distinct organizations` : `${fmt(named.length)} named organizations${orgs.length>named.length?` · ${fmt(orgs.length-named.length)} identities need review`:""}`}</span><a href="#/sources">Live sources and coverage</a></div>`,
       "Reporting and implementing partners in this review dataset.",
       `<div class="partner-directory-actions"><a class="button small" href="#/sources">Data sources</a>
         ${button(connection.publicAggregates ? "Download county totals" : "Download list","download","primary small")}</div>`)}</div>` +
    (forcedCluster?`<div class="full">${card("Cluster reporting",clusterDetails(forcedCluster))}</div>`:"");
  setupMap(countyCounts,true);
}

const methodNotes = {
  2022:"Live Education covers the July–December reporting closes. Health has reconciled November and December scopes and provisional July and October scopes. Historical workbook controls are available in Reconciliation.",
  2023:"Nutrition uses January–November bulk-import records. Protection uses different weights by area and its reporting scope is provisional.",
  2024:"Protection combines its five areas with equal weight. Education has verified reporting scopes for ten months. See Data sources for monthly coverage.",
  2025:"Education uses the highest eligible monthly count. The current Health form and the annual master use different December scopes. See Reconciliation for the comparison.",
  2026:"January–August use the South Sudan 5W forms. From September, the dashboard uses eligible submissions from South Sudan 5W or the HPC County Module by cluster and location. The combined estimates remain provisional.",
};
function reportingTransitionCard() { return ""; }
function partnerPresenceAuditCard() { return ""; }
function transitionCountyCard() { return ""; }
const protectionMethods = [
  "Add monthly counts across the five Protection areas, then apply a 66% weight.",
  "Add monthly counts by Protection area. Apply a 50% weight to Child Protection and 60% to each of the other four areas, then combine.",
  "Add monthly counts within each of the five Protection areas, then combine their totals.",
  "Add monthly counts within each of the five Protection areas, then combine their totals.",
  "Add monthly figures for indicators measured in people affected across the Protection areas.",
];
const washMethods = [
  "Add monthly counts for water, sanitation and hygiene separately, then average the three totals.",
  "Add monthly counts for water, sanitation and hygiene, then combine them.",
  "Add monthly counts for water, sanitation and hygiene, then combine them.",
  "Add the monthly reach counts recorded for WASH.",
  "Add monthly reach counts for eligible safe-water activities.",
];
function publicMethod(cluster,year) {
  switch (cluster) {
    case "Health": return "Add monthly consultation counts, then divide by three to estimate people reached.";
    case "Nutrition": return year===2023 ? "Add monthly reported counts for boys, girls, adult men and adult women in the January–November bulk import." :
      "Add monthly counts of people receiving eligible nutrition treatment.";
    case "Protection": return protectionMethods[year-2022];
    case "WASH": return washMethods[year-2022];
    case "Education": return year<2025 ? "Add the monthly counts of people reached." :
      year===2025 ? "Use the highest monthly count recorded up to the selected month." : "Use the highest monthly count for eligible activities that report new beneficiaries.";
    case "SNFI": if (year===2022) return "Use the highest month for children and adults. For older people, add monthly counts except in Abyei, Juba, Kajo-Keji and Lainya, which use the highest month.";
      break;
    case "Logistics": return "Report operational presence and activity indicators in their own units.";
  }
  return "Use the highest monthly count recorded up to the selected month.";
}
function methodUrl(year, period, cluster="", example="") {
  const month = period % 100 || (defaultReportingPeriod(reachPeriods(year),reportingDay) || year*100+12) % 100;
  return `#/methodology/${year}/${String(month).padStart(2,"0")}/${cluster ? clusterSlug(cluster) : "all"}${example ? `/${encodeURIComponent(example)}` : ""}`;
}
function methodSelection() {
  const {detail,month,measure,example}=route();
  const year=years.includes(Number(detail)) ? Number(detail) : filters.year;
  const requested = /^(0[1-9]|1[0-2])$/.test(month) ? year*100+Number(month) :
    year===filters.year ? filters.period : 0;
  const period = requested && reachPeriodVisible(requested) ? requested :
    defaultReportingPeriod(reachPeriods(year),reportingDay);
  return {year,period,cluster:data.clusters.find(name=>clusterSlug(name)===measure)||"",example};
}
function methodNumbers(year,period,cluster) {
  const calc=calculations.get(year);
  const rows=reachRows(period,cluster ? [cluster] : []);
  const monthly=calc?.monthly.filter(row=>row[0]===period&&row[2]===cluster)||[];
  let organizations=null, presence=[];
  if (cluster==="Logistics") {
    const partners=[...(live.get(String(year))?.partners||[]),...(year===2026?live.get("hpc")?.partners||[]:[])];
    presence=partners.filter(row=>row[0]===period&&row[2]===cluster);
    const ids=new Set(presence.map(row=>row[3]));
    organizations=ids.size||null;
  }
  const latest=liveStatus(period);
  let status=latest;
  if (calc && !latest.startsWith("Refresh failed")) {
    if (cluster==="Logistics") status=organizations===null ? "No live presence returned" : "Live operational presence";
    else if (cluster) status=!rows.length ? "No eligible input" : !monthly.length ? "Carried forward" :
      period>=202609 ? "Provisional · " + (calc.sources?.[period]?.[cluster]||[]).join(" + ") :
      calc.rules[cluster]?.status==="Provisional" ? "Provisional method" : "Reported input";
    else if (rows.length && partialByPeriod.has(period)) status="Partial estimate";
  }
  return {rows,status,input:monthly.length ? sum(monthly.flatMap(row=>row[3])) : null,
    cumulative:rows.length ? sum(rows.map(row=>row[3])) : null,organizations,presence,
    included:calc?.coverage[period]||[],updated:calc?.updates[period]||[]};
}
function methodMarkup(text) {
  return escape(text).replace(/`([^`]+)`/g,"<code>$1</code>");
}
function methodFilters(method,period,legacySelected=false) {
  const closing=method?.closing[period];
  const fields=Object.entries(closing?.selectors || (period<202609 || legacySelected ? method?.selectors : null) || {});
  if (!fields.length) return "";
  const pills=fields.map(([name,values])=>`<div><dt>${escape(name)}</dt><dd><ul>${values.map(value=>`<li>${escape(value)}</li>`).join("")}</ul></dd></div>`).join("");
  return `<details class="method-selectors"><summary>Exact eligibility selections</summary>
    ${closing ? `<p class="subtle">Workbook ${escape(closing.workbook)} · Pivot ${escape(closing.pivot)}</p>` : ""}
    <dl>${pills}</dl></details>`;
}
function exampleLocationName(key) {
  const [state,county]=labelLocation(key);
  return county && county!==state ? `${county}, ${state}` : county || `${state} (state only)`;
}
function chooseExample(records, selection, label="Example county") {
  const chosen=records.find(row=>encodeURIComponent(row.key)===selection)||records[0];
  const options=records.map(row=>option(row.key,exampleLocationName(row.key))).sort((a,b)=>a[1].localeCompare(b[1]));
  return {chosen, picker:select("methodExample",label,options,chosen.key)};
}
function clusterCalculation(cell, rule) {
  if (cell.input===null) return `Carry forward ${fmtWorking(cell.result)}`;
  const prior=fmtWorking(cell.prior??0);
  const input=fmtWorking(cell.input);
  if (rule==="max") return `MAX(${prior}, ${input})`;
  const addition=`${prior} ${cell.input<0 ? `− ${fmtWorking(-cell.input)}` : `+ ${input}`}`;
  return rule==="consultations" ? `(${addition}) ÷ 3` : addition;
}
function exampleReachTotals(counties, county, stats, hasInputs) {
  const rest=counties.filter(row=>row.key!==county.key);
  const totals=[
    [exampleLocationName(county.key),county.input,county.reach],
    [`Other counties (${rest.length})`,rest.some(row=>row.input!=null) ? sum(rest.map(row=>row.input??0)) : null,sum(rest.map(row=>row.reach))],
    ["South Sudan",stats.input,stats.cumulative],
  ];
  return `<h3>County to national total</h3>${table(["Geography",...(hasInputs?["Eligible input this month"]:[]),"Cumulative reach"],
    totals.map(([name,input,reach])=>[escape(name),...(hasInputs?[fmtWorking(input)]:[]),fmtWorking(reach)]),"example-totals")}
    <p class="subtle">The dashboard adds the unrounded county and age-sex results before rounding the national figure.</p>`;
}
function reachWorkedExample({year,period,cluster,example}, stats) {
  const calculation=calculations.get(year);
  const previous=calculation.periods.findLast(p=>p<period);
  const {counties,rule}=clusterExample(period,cluster,data.demographics,calculation.monthly,reachRows(previous,[cluster]),stats.rows);
  const {chosen,picker}=chooseExample(counties,example);
  const sourceUnit=rule==="consultations" ? "consultations" : "eligible count";
  const previousLabel=previous ? `Prior · ${titleMonth(previous)}` : "At start of year";
  const inputNote=chosen.input===null ? "This county has no eligible input for the selected month. Its prior result carries forward." :
    "The monthly column adds the eligible values reported in ActivityInfo for each age-sex group.";
  const ruleNote=cluster==="Protection"&&year===2023 ? "Protection inputs include the area-specific weights." : "";
  const header=["Age-sex group",`${previousLabel}${rule==="consultations"?" consultations":""}`,
    `${titleMonth(period)} ${sourceUnit}`,"Calculation","Cumulative reach"];
  return card("Worked example",`<p class="subtle">${escape(inputNote)} ${escape(ruleNote)} Working values show up to three decimals.</p>
    ${table(header,chosen.cells.map(cell=>[escape(cell.age),fmtWorking(cell.prior),fmtWorking(cell.input),
      escape(clusterCalculation(cell,rule)),fmtWorking(cell.result)]),"example-cells")}
    ${exampleReachTotals(counties,chosen,stats,true)}`,`${cluster} · ${titleMonth(period)}`,picker);
}
function intersectoralWorkedExample(period, example, stats) {
  const counties=intersectoralExample(data.demographics,reachByPeriod.get(period)||[],stats.rows);
  const {chosen,picker}=chooseExample(counties,example);
  const cells=chosen.cells.map(({age,result,candidates})=>{
    const leaders=candidates.filter(row=>result>0 && row.amount===result).map(row=>row.name).join(", ");
    const details=`<details><summary>Compare cluster values</summary>${candidates.map(({name,amount})=>
      `<div>${escape(name)} · ${fmtWorking(amount)}</div>`).join("")}</details>`;
    return [escape(age),details,escape(leaders||"No positive value"),fmtWorking(result)];
  });
  return card("Worked example",`<p class="subtle">Take the highest cumulative cluster value for each age-sex group in the county. Expand the cluster values to see the comparison. Select a cluster above to trace its monthly inputs.</p>
    ${table(["Age-sex group","Cumulative cluster values","Cluster at maximum","Cumulative reach"],cells,"example-cells")}
    ${exampleReachTotals(counties,chosen,stats,false)}`,`Intersectoral reach · ${titleMonth(period)}`,picker);
}
function logisticsWorkedExample(period, example, stats) {
  const locations=[...group(stats.presence,row=>row[1])].map(([key,rows])=>
    ({key,rows,count:new Set(rows.map(row=>row[3])).size})).sort((a,b)=>b.count-a.count);
  const {chosen,picker}=chooseExample(locations,example,"Example location");
  const roles=[...new Set(chosen.rows.flatMap(rolesOf))].sort().map(role=>
    [escape(role),fmt(new Set(chosen.rows.filter(row=>rolesOf(row).includes(role)).map(row=>row[3])).size)]);
  return card("Worked example",`<p class="subtle">Count each organization once within each role and once across roles in the selected location. Logistics tracks operational presence.</p>
    ${table(["Role","Distinct organizations"],[...roles,["Selected location · across all roles",fmt(chosen.count)]],"example-cells")}
    <h3>Location to national total</h3>
    ${table(["Calculation step","Count"],[["Sum of distinct counts across locations",fmt(sum(locations.map(row=>row.count)))],
      ["South Sudan · distinct organizations across all locations",fmt(stats.organizations)]],"example-totals")}
    <p class="subtle">An organization that reports in multiple locations counts once in the national figure.</p>`,
    `Logistics · ${titleMonth(period)}`,picker);
}
function workedExample(selection, stats) {
  const {cluster,period,example}=selection;
  if (stats.presence.length) return logisticsWorkedExample(period,example,stats);
  if (stats.rows.length) return cluster ? reachWorkedExample(selection,stats) : intersectoralWorkedExample(period,example,stats);
  const message=stats.status==="Reading ActivityInfo" ? "Reading ActivityInfo for this reporting period." :
    "No live ActivityInfo results are available for this selection.";
  return card("Worked example",`<p class="empty" role="status">${escape(message)}</p>`,titleMonth(period));
}
function renderMethodology() {
  const selection=methodSelection();
  const {year,period,cluster}=selection;
  const focus=document.activeElement?.dataset.filter;
  if (!methodologyRegisters.has(year)) {
    methodologyRegisters.set(year,null);
    request(`/api/methodology/${year}`).then(value=>methodologyRegisters.set(year,value)).catch(()=>{
      methodologyRegisters.set(year,false);
    }).finally(()=>{if(route().page==="methodology" && methodSelection().year===year) render();});
  }
  const register=methodologyRegisters.get(year);
  const method=register?.[cluster];
  const stats=methodNumbers(year,period,cluster);
  const legacySelected=calculations.get(year)?.sources?.[period]?.[cluster]?.includes("South Sudan 5W");
  const available = reachPeriods(year);
  const scope=filterPanel(`<div class="filters">
    ${select("methodYear","Year",yearsForPartners(),year)}
    ${select("methodPeriod","Month",reportingMonths(year).map(p=>option(p,available.includes(p)?reportingLabel(p):titleMonth(p))),period)}
    ${select("methodCluster","Cluster",[["","All clusters · Intersectoral"],...data.clusters.map(name=>option(name,name))],cluster)}</div>`,
    [period ? titleMonth(period) : year,cluster || "All clusters"],{
      actions:'<a class="button small" href="./evidence/methodology-guide.zip" download>Download full guide (ZIP)</a>',
    });
  const isLogistics=cluster==="Logistics";
  const unit=cluster==="Health" ? "Monthly consultations" : "Eligible monthly input";
  const figures=isLogistics ? metric(fmt(stats.organizations),"Distinct organizations") :
    (cluster ? metric(fmt(stats.input),unit) : "") + metric(fmt(stats.cumulative),"Cumulative people reached");
  const calculation=cluster ? publicMethod(cluster,year) :
    "For each county and age-sex group, take the highest cumulative reach across eligible clusters. Add the resulting values across groups and counties.";
  const periodNote=coverageMessage(period,cluster);
  const note=isLogistics ? "Presence uses distinct organization identities for this reporting month." : periodNote;
  const closeNote=method?.exceptions[period%100];
  const formula=`<p class="method-formula">${escape(calculation)}</p>`+
    (cluster && !isLogistics ? `<p class="subtle">Apply the rule within each county and age-sex group, then add the results. The monthly national input is shown to explain the reporting scope.</p>` : "");
  const details=cluster ? `
    ${method?.paragraphs.map(p=>`<p>${methodMarkup(p)}</p>`).join("")||""}${methodFilters(method,period,legacySelected)}` :
    `<p>${escape(methodNotes[year])}</p>${stats.included.length ? `<p><strong>Clusters included</strong> ${escape(stats.included.join(", "))}.</p>` : ""}
     ${stats.updated.length ? `<p><strong>New inputs this month</strong> ${escape(stats.updated.join(", "))}.</p>` : ""}`;
  const links=data.forms.filter(([y,name])=>y===year&&name===cluster);
  if (year===2026 && period>=202609) links.push(data.forms.find(row=>row[2]===hpcId));
  const sources=links.filter(Boolean).map(row=>`<a href="${formLink(row[2],row[0])}" target="_blank" rel="noreferrer">${row[2]===hpcId ? "HPC County Module" : `${escape(row[1])} · ${escape(row[3])} form`}</a>`).join("");
  const methodCard=card(cluster ? `${cluster} calculation` : "Intersectoral calculation",`${formula}
    ${note ? `<p class="notice">${escape(note)}</p>` : ""}
    ${closeNote ? `<p class="subtle"><strong>Recorded month-close note</strong> ${escape(closeNote)}</p>` : ""}
    <div class="notes">${details}</div>
    ${method ? `<p class="subtle">Guide figures reflect the documented verification snapshot. The figures above use the ActivityInfo review snapshot.</p>` : ""}
    ${cluster && !register ? `<p class="subtle" role="status">${register===false ? "The detailed register is unavailable. Use the guide download for the recorded rules." : "Loading the detailed register…"}</p>` : ""}
    ${sources ? `<div class="meta-footer">${sources}</div>` : ""}`);
  const supporting=isLogistics ? card("What this figure counts",`<div class="notes"><p>An organization can report in several locations. The national total counts each source identity once for the month.</p></div>`) :
    cluster ? card("Age and sex",stats.rows.length ? barRows(data.demographics.map(name=>
    [name,sum(stats.rows.filter(row=>row[2]===name).map(row=>row[3]))])) :
    `<p class="empty">No eligible reach breakdown for this selection.</p>`,`Cumulative · ${titleMonth(period)}`) :
    card("Calculation by cluster",table(["Cluster","Monthly coverage","Cumulative rule"],data.clusters.map(name=>[
      `<a href="${methodUrl(year,period,name)}">${escape(name)}</a>`,escape(methodNumbers(year,period,name).status),
      escape(publicMethod(name,year)),
    ]),"method-table"));
  main.innerHTML=top("Methodology",`${titleMonth(period)} · ActivityInfo national figures`,figures,
    stats.status ? badge(stats.status,!['Reported input','Live ActivityInfo','Live operational presence'].includes(stats.status)) : "") + scope +
    reportingNotice(period,available) +
    (year===2026 && (!cluster || (period>=202609 && ["SNFI","Protection"].includes(cluster)))
      ? `<div class="method-worked-example">${reportingTransitionCard()}</div>` : "") +
    `<div class="method-worked-example">${workedExample(selection,stats)}</div>` +
    `<div class="grid methodology-grid ${cluster ? "method-detail" : ""}">${methodCard}${supporting}</div>` +
    (year===2026 && (!cluster || ["Nutrition","Protection"].includes(cluster))
      ? `<div class="full">${partnerPresenceAuditCard(true)}</div>` : "");
  if (focus?.startsWith("method")) main.querySelector(`[data-filter="${focus}"]`)?.focus({preventScroll:true});
}
function monthlyReconciliation(report, year) {
  const mode = filters.auditMode || "input";
  const measure = filters.auditMeasure || "";
  const period = filters.auditPeriod || "";
  const months = reportingMonths(year);
  const measures = [...data.clusters,"Intersectoral reach"];
  const sourceRows = report?.rows || [];
  const matching = sourceRows.filter(row=>reachPeriodVisible(row[0]) && (!measure || row[1]===measure) &&
    (!period || row[0]%100===Number(period)));
  const columns = ["Month","Measure","Unit","ActivityInfo","Workbook","Difference","County / age-sex cells","Status","Detail"];
  const rows = matching.map(row=>{
    const [p,name,unit,liveInput,workbookInput,inputDelta,liveClose,workbookClose,closeDelta,
      inputCells,closeCells,status,scope,note] = row;
    const cumulative = mode==="close";
    const operational = name==="Logistics";
    const liveValue = cumulative && !operational ? liveClose : liveInput;
    const control = cumulative ? workbookClose : workbookInput;
    const difference = cumulative ? closeDelta : inputDelta;
    const changed = cumulative ? closeCells : inputCells;
    const current = cumulative && liveValue!=null && control!=null && changed!==null &&
      !status.startsWith("Provisional") && !status.includes("carries forward") ?
      changed===0 ? "Cumulative matched" : "Cumulative differs" : status;
    const displayStatus = current==="Provisional combined estimate" ? "Subject to revision" : current;
    const detail = operational ? "—" :
      `<a aria-label="Download county detail for ${escape(name)} in ${titleMonth(p)}" href="/api/monthly-audit/detail/${p}.csv?measure=${encodeURIComponent(name)}">CSV</a>`;
    return [titleMonth(p),escape(name),escape(cumulative && !operational ? "People" : unit),
      fmt(liveValue),fmt(control),fmt(difference),fmt(changed),
      `<span title="${escape([scope,note].filter(Boolean).join(" "))}">${badge(displayStatus,!/^(Monthly input matched|Cumulative matched|Live operational presence)$/.test(current))}</span>`,detail];
  });
  const downloads = `<a class="button small" href="/api/monthly-audit/${year}.csv">Download ${year}</a>
    <a class="button small" href="/api/monthly-audit/all.csv">Download all five years</a>`;
  const controls=filterPanel(`<div class="filters">
      ${select("auditMode","Comparison",[option("input","Monthly inputs"),option("close","Cumulative reach")],mode)}
      ${select("auditMeasure","Measure",[option("","All measures"),...measures.map(name=>option(name,name))],measure)}
      ${select("auditPeriod","Month",[option("","All months"),...months.map(p=>option(p%100,titleMonth(p)))],period)}
    </div>`,[mode==="close"?"Cumulative reach":"Monthly inputs",measure || "All measures",period ? titleMonth(year*100+Number(period)) : "All months"],
    {label:"Comparison filters",section:"monthly-reconciliation",actions:downloads});
  return card("Monthly reconciliation",
    `${controls}
    <p class="subtle">Health inputs are consultations. Logistics shows distinct organizations. Intersectoral reach is available in the cumulative view. Open the county CSV for age-sex differences and hover over a status for source context.</p>
    ${table(columns,rows,"audit-table")}`,
    "ActivityInfo and workbook controls by reporting month. Earlier workbook closes can be reconstructed.");
}
function renderReconciliation() {
  if (route().detail==="3w") {
    main.innerHTML = top("3W reconciliation log","ActivityInfo and published Power BI operational presence.") +
      partnerPresenceAuditCard() +
      `<div class="meta-footer"><a href="#/partners">Partner presence</a><a href="#/reconciliation">Reach reconciliation</a></div>`;
    return;
  }
  const year = filters.year;
  if (!audits.has(year) && !auditPending.has(year)) {
    auditPending.add(year);
    request(`/api/reconciliation/${year}`).then(value=>audits.set(year,value)).catch(()=>{
      audits.set(year,{published:[],live:{rows:[]},error:"The reconciliation controls could not be loaded."});
    }).finally(()=>{auditPending.delete(year);if(route().page==="reconciliation") render();});
  }
  const audit = audits.get(year);
  const available = audit?.published || [];
  const rows = available.filter(row=>!filters.qa||row[7]===filters.qa);
  const columns=["Year","Period","Scope","Measure","Workbook","Published","Difference","Status","Reference"];
  downloadable = {filename:`reconciliation-${filters.year}.csv`,rows:[columns,...rows]};
  const controls=filterPanel(`<div class="filters">${select("year","Year",yearsForPartners())}
    ${select("qa","Status",[option("","All statuses"),...[...new Set(available.map(row=>row[7]))].sort().map(x=>option(x,x))])}</div>`,
    [year,filters.qa || "All statuses"],{actions:`${button("Download published comparison","download","small")}
    ${year===2026 ? `<a class="button small" href="${partnerAuditUrl}">3W reconciliation log</a>` : ""}
    ${audit?.live.rows.length ? button("Download live comparison","download-live","small") : ""}`});
  main.innerHTML = top("Reconciliation","Internal comparison of ActivityInfo results, workbook controls and published figures.") + controls +
    (year===2026 ? `<div class="full">${reportingTransitionCard(true)}</div><div class="full">${transitionCountyCard()}</div>` : "") +
    monthlyReconciliation(audit?.monthly,year) + `<div class="full">${card("ActivityInfo and workbook controls",audit?.error ? `<p class="notice">${escape(audit.error)}</p>` :
      table(audit?.live.columns || [],(audit?.live.rows || []).map(([period,measure,liveValue,workbook,delta])=>
        [titleMonth(period),escape(measure),fmt(liveValue),fmt(workbook),fmt(delta)])),
      "Live minus workbook. A dash means an ActivityInfo calculation was unavailable.")}</div>` +
    `<div class="full">${card("Workbook and published comparisons",table(columns,rows.map(row=>row.map((value,i)=>{
      if(i===8) return typeof value==="string" && value.startsWith("https://") ? `<a target="_blank" rel="noreferrer" href="${escape(value)}">Benchmark</a>` : "—";
      return i===7?badge(value,/Provisional|pending|resolve/i.test(value)):escape(value ?? "—");
    }))),"Workbook minus published. Figures are shown at their published precision.")}</div>` + `<div class="full">${reportingCard()}</div>`;
}
const progressEndpoints = {funding:"/api/funding", indicators:"/api/hpc-indicators"};
const progressLoadingTitles = {funding:"Loading FTS snapshot…", indicators:"Loading HPC indicator snapshot…"};
const progressResults = new Map();
const progressPending = new Set();
const percent = new Intl.NumberFormat("en", {style:"percent", maximumFractionDigits:1});
const dollars = new Intl.NumberFormat("en", {style:"currency", currency:"USD", maximumFractionDigits:0});
const compactDollars = new Intl.NumberFormat("en", {style:"currency", currency:"USD", notation:"compact", maximumFractionDigits:2});
const usd = value => value == null ? "—" : dollars.format(value);
const fundedShare = (actual, target) => actual != null && target > 0 ? actual / target : null;
const formatShare = value => value == null ? "—" : percent.format(value);
const ftsLink = id => `https://fts.unocha.org/plans/${id}/summary`;
const cmLink = id => `https://3w.humanitarianaction.info/app#form/${id}/table`;
const sourceLink = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(label)}</a>`;

function progressRequest(page, force = false) {
  const previous = progressResults.get(page);
  if (progressPending.has(page) || (!force && previous && Date.now() - previous.checked < 900000)) return;
  progressPending.add(page);
  request(progressEndpoints[page]).then(value => {
    progressResults.set(page, {value, checked:Date.now()});
  }).catch(() => {
    progressResults.set(page, {value:previous?.value, checked:Date.now(), failed:true});
  }).finally(() => {
    progressPending.delete(page);
    if (route().page === page || (page === "funding" && route().page === "")) render();
  });
}

function showsMonthlyFunding() {
  return !filters.fundingCluster && filters.fundingInterval==="monthly";
}

function checkFundingUpdates() {
  if (route().page!=="funding" || document.visibilityState!=="visible") return;
  const result = progressResults.get("funding");
  const plans = new Map((result?.value?.plans || []).map(plan=>[plan.year,plan]));
  const expectedYears = [Number(filters.fundingYear),...filters.fundingCompare];
  const incomplete = result?.failed || expectedYears.some(year=>!plans.has(year) || plans.get(year).stale) ||
    (showsMonthlyFunding() && filters.fundingCompare.some(year=>!plans.get(year)?.monthly || plans.get(year).monthlyStale));
  const retry = incomplete && result && Date.now()-result.checked>=60000;
  progressRequest("funding",Boolean(retry));
}

function shareBar(share) {
  if (share == null) return "—";
  const filled = Math.max(0, Math.min(1, share));
  return `<div class="funded-share"><span>${formatShare(share)}</span><span class="bar" aria-hidden="true"><b style="width:${filled * 100}%"></b></span></div>`;
}

const trendMonths = Array.from({length:12},(_,i)=>new Date(Date.UTC(2000,i,1)).toLocaleString("en",{month:"short",timeZone:"UTC"}));
const trendMonthTitle = index=>new Date(Date.UTC(2000,index,1)).toLocaleString("en",{month:"long",timeZone:"UTC"});

function yearChecks(key, selected) {
  return `<fieldset class="trend-years"><legend>Years shown</legend>${[...years].reverse().map(year=>{
    const checked=selected.includes(year);
    return `<label class="trend-year${checked?" active":""}"><input type="checkbox" data-year-list="${key}" value="${year}"${checked?" checked":""}>
      <i style="--line-color:${trendYearColors[year]}" aria-hidden="true"></i>${year}</label>`;
  }).join("")}</fieldset>`;
}

function trendSeries(year, values) {
  return {year,color:trendYearColors[year],fillColor:trendYearFills[year],values};
}

function trendChart(id, label, unit) {
  return `<div class="trend-chart-unit">${escape(unit)}</div>
    <div class="trend-plot">
      <canvas id="${id}-chart" class="chart-canvas" tabindex="0" aria-label="${escape(label)}. Use the arrow keys to explore figures."></canvas>
      <div id="${id}-tooltip" class="trend-tooltip" role="status" hidden></div>
    </div>`;
}

function trendTooltipRow(label, value, color) {
  const key=color ? ` class="trend-tooltip-series" style="--line-color:${color}"` : "";
  return `<div><span${key}>${escape(label)}</span><b>${escape(value)}</b></div>`;
}

function observeSize(element, draw) {
  let size="";
  function redraw() {
    const {width,height}=element.getBoundingClientRect();
    if (!width || !height) return;
    const next=`${width}:${height}:${devicePixelRatio}`;
    if (size===next) return;
    size=next;
    draw();
  }
  redraw();
  const observer=new ResizeObserver(redraw);
  resizeObservers.push(observer);
  observer.observe(element);
}

function setupTrend(id, series, labels, format, {content, selected, pinSelected = false, minimumStep}) {
  const canvas=document.getElementById(`${id}-chart`);
  if (!canvas) return;
  const tooltip=document.getElementById(`${id}-tooltip`);
  let cancelMotion;
  observeSize(canvas,()=>{
    cancelMotion?.();
    tooltip.hidden=true;
    cancelMotion=drawTrend(canvas,series,labels,format,{
      selected,pinSelected,minimumStep,
      onPoint(index,x,width,markerBottom) {
        tooltip.hidden=index===null;
        if (index===null) return;
        tooltip.innerHTML=content(index);
        const gap=14;
        const right=x+gap;
        const left=x-gap-tooltip.offsetWidth;
        tooltip.style.left=`${right+tooltip.offsetWidth<=width ? right : Math.max(0,left)}px`;
        tooltip.style.top=`${Math.max(8,Math.min(markerBottom+10,canvas.clientHeight-tooltip.offsetHeight-38))}px`;
      },
    });
    if (document.activeElement===canvas) canvas.onfocus();
  });
}

function fundingBreakdown(title, total, entries) {
  const complete = total != null && entries.every(({amount})=>amount != null);
  const plotted = complete && entries.reduce((sum, {amount})=>sum + amount, 0);
  const displayAmount = value => value == null ? "—" : compactDollars.format(value);
  return `<div class="funding-panel">
    <h3>${escape(title)}</h3>
    <strong class="funding-total" title="${usd(total)}">${displayAmount(total)}</strong>
    <div class="funding-track" aria-hidden="true">${plotted ? entries.map(({amount,tone})=>
      `<span class="funding-segment ${tone}" style="flex-basis:${amount / plotted * 100}%"></span>`).join("") : ""}</div>
    <dl class="funding-breakdown">${entries.map(({label,amount,tone})=>`<div>
      <dt><span class="funding-key ${tone}" aria-hidden="true"></span>${escape(label)}</dt>
      <dd title="${usd(amount)}"><strong>${displayAmount(amount)}</strong>${complete && total > 0 ?
        `<span class="funding-percent">${formatShare(fundedShare(amount,total))}</span>` : ""}</dd>
    </div>`).join("")}</dl>
  </div>`;
}

function fundingSnapshot(plan) {
  const amount = value => Number.isFinite(value) && value >= 0 ? value : null;
  const required = amount(plan.requirements), funded = amount(plan.funded), outside = amount(plan.outsidePlan);
  const gap = required != null && funded != null ? Math.max(0,required-funded) : null;
  const total = funded != null && outside != null ? funded+outside : null;
  const throughPlan = {label:"Through this plan",amount:funded,tone:"funded"};
  return `<section class="card funding-snapshot" aria-labelledby="funding-snapshot-title">
    <div class="card-header"><h2 id="funding-snapshot-title">${plan.year} funding snapshot</h2>
      ${sourceLink(ftsLink(plan.planId), "View FTS plan summary ↗")}</div>
    <div class="funding-panels">
      ${fundingBreakdown("Revised plan requirements",required,[throughPlan,{label:"Unmet requirements",amount:gap,tone:"gap"}])}
      ${fundingBreakdown("Total funding to South Sudan",total,[throughPlan,{label:"Outside this plan",amount:outside,tone:"outside"}])}
    </div>
    <p class="funding-snapshot-note">USD · Retrieved ${escape(sourceDate(plan.retrieved))}</p>
  </section>`;
}

function progressRefreshButton(page) {
  if (review) return "";
  if (!progressPending.has(page)) return button("Check for updates","progress-refresh","small",page);
  return `<button class="button small" type="button" disabled>
    <span class="progress-spinner" aria-hidden="true"></span>${progressLoadingTitles[page]}</button>`;
}

function progressLoading(page, description) {
  const placeholders = `<div class="funding-panel progress-placeholder">
      <span></span><span></span><span></span><span></span>
    </div>`;
  return `<section class="card progress-loading">
    <div class="progress-loading-header" role="status"><span class="progress-spinner" aria-hidden="true"></span>
      <div><h2>${progressLoadingTitles[page]}</h2><p class="subtle">${escape(description)}</p></div>
    </div>
    <div class="funding-panels" aria-hidden="true">${placeholders.repeat(2)}</div>
  </section>`;
}

function renderFunding() {
  progressRequest("funding");
  const result = progressResults.get("funding");
  const plans = result?.value?.plans || [];
  const chosenYear = Number(filters.fundingYear);
  const plan = plans.find(item => item.year === chosenYear);
  const choices = new Map();
  for (const item of plans) for (const cluster of item.clusters) choices.set(cluster.code, cluster.name);
  const clusterCode = filters.fundingCluster;
  const monthly = showsMonthlyFunding();
  const comparedYears = [...years].reverse().filter(year=>filters.fundingCompare.includes(year));
  const forYear = year => {
    const annual = plans.find(item => item.year === year);
    return clusterCode ? annual?.clusters.find(cluster => cluster.code === clusterCode) : annual;
  };
  const headline = top("Financial Tracking Service", `South Sudan · ${chosenYear} response plan funding · USD`);
  if (!result || (!result.value && progressPending.has("funding"))) {
    main.innerHTML = headline + progressLoading("funding","Retrieving plan totals and monthly funding from OCHA.");
    return;
  }

  const missingMonths = comparedYears.filter(year=>!forYear(year)?.monthly);
  const staleMonths = comparedYears.filter(year=>forYear(year)?.monthly && forYear(year).monthlyStale);
  const status = [
    result.failed ? (plans.length ? "FTS could not be reached. Showing the last available figures." : "FTS could not be reached. Use Check for updates to try again.") : "",
    result.value?.unavailable?.length ? `FTS data unavailable for ${result.value.unavailable.join(", ")}.` : "",
    plans.some(item => item.stale) ? `Showing the last successful annual retrieval for ${plans.filter(item => item.stale).map(item => item.year).join(", ")}.` : "",
    monthly && staleMonths.length ? `Showing the last successful monthly retrieval for ${staleMonths.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
  const fields = `<div class="filters progress-filters">${select("fundingYear","Plan year",years.map(year=>option(year, year)))}
    ${select("fundingCluster","Trend scope",[option("","Overall plan"), ...[...choices].sort((a,b)=>a[1].localeCompare(b[1])).map(([code,name])=>option(code,name))])}</div>`;
  const clusterRows = plan ? [...plan.clusters].sort((a,b)=>(b.requirements ?? 0)-(a.requirements ?? 0)).map(row=>[
    escape(row.name), usd(row.requirements), usd(row.funded), shareBar(fundedShare(row.funded,row.requirements)),
    usd(row.requirements == null || row.funded == null ? null : Math.max(0,row.requirements-row.funded)),
  ]).concat(plan.other.map(row=>[escape(row.name),"—",usd(row.funded),"—","—"])) : [];
  const labels = monthly ? trendMonths : [...comparedYears].sort((a,b)=>a-b).map(String);
  const series = monthly ? comparedYears.map(year=>{
    const annual = forYear(year);
    return trendSeries(year,labels.map((_,index)=>fundedShare(annual?.monthly?.points[index]?.funded,annual?.requirements)));
  }) : [trendSeries(years.at(-1),labels.map(label=>{
    const row = forYear(Number(label));
    return fundedShare(row?.funded,row?.requirements);
  }))];
  const plotted = series.filter(line=>line.values.some(Number.isFinite));
  const latestMonth = monthly && plotted.length ? plotted[0].values.findLastIndex(Number.isFinite) : -1;
  const annualRows = [...years].reverse().map(year=>{
    const row = forYear(year);
    return [String(year),usd(row?.requirements),usd(row?.funded),formatShare(fundedShare(row?.funded,row?.requirements))];
  });
  const annualTable = table(["Year","Revised requirements","Funding inside plan","Covered"],annualRows,"progress-table");
  const monthTable = monthly && plotted.length ? `<details class="trend-figures"><summary>Monthly funding figures</summary>` +
    table(["Month",...comparedYears],labels.map((label,index)=>[label,...comparedYears.map(year=>{
      const annual = forYear(year);
      const point = annual?.monthly?.points[index];
      return point ? `<strong>${formatShare(fundedShare(point.funded,annual.requirements))}</strong><small class="progress-code">${usd(point.funded)} cumulative</small>` : "—";
    })]),"progress-table") + `</details>` : "";
  const trendName = clusterCode ? choices.get(clusterCode) || "Selected cluster" : "Overall plan";
  const note = monthly ?
    "Cumulative paid contributions and commitments by FTS flow date, divided by the latest revised requirements for each plan. January includes funding dated before the plan year." :
    "Latest available FTS totals for each appeal year. Cluster trends use FTS cluster reference codes.";
  const interval = clusterCode ? "" : tabs([["monthly","Monthly"],["annual","Annual"]],filters.fundingInterval,"funding-interval");
  const controls = filterPanel(fields+interval+yearChecks("fundingCompare",comparedYears),
    [chosenYear,trendName,monthly ? "Monthly" : "Annual"],{
      actions:progressRefreshButton("funding"),
    });
  const legend=monthly && plotted.length ? `<div class="chart-legend reach-chart-legend">${plotted.map(({year})=>
    `<span><i style="--line-color:${trendYearColors[year]}"></i>${year}</span>`).join("")}</div>` : "";
  const chartMessage = !comparedYears.length ? "Select one or more years to view the chart." :
    progressPending.has("funding") ? "Loading FTS snapshot…" : monthly ?
      "Monthly funding figures are temporarily unavailable. The dashboard will check again while this page is open." :
      "Annual funding figures are unavailable for the selected years.";
  const partialMessage = monthly && missingMonths.length ?
    `<p class="notice" role="status">Monthly data unavailable for ${missingMonths.join(", ")}.</p>` : "";
  const chart = plotted.length ?
    partialMessage + trendChart("fts",monthly?"Monthly cumulative FTS coverage":"Annual FTS coverage","Share of funding requirements covered") :
    `<p class="notice" role="status">${chartMessage}</p>`;
  main.innerHTML = headline + controls + (status ? `<p class="notice" role="status">${escape(status)}</p>` : "") +
    (plan ? fundingSnapshot(plan) : "") +
    card(`Funding coverage · ${trendName}`, chart + monthTable +
      `<p class="subtle progress-note">${monthly ? "Monthly figures reflect current FTS records. Later-dated flows and flows without a usable date can appear in the official totals below." : ""}</p>`,
      note, legend) +
    `<div class="full">${card("Official annual figures",annualTable)}</div>
    <div class="full">${card(`Funding by cluster · ${chosenYear}`, plan ? table(["Plan cluster","Revised requirements","Funding","Covered","Funding gap"],clusterRows,"progress-table") :
      `<p class="empty">FTS has returned no figures for this plan year.</p>`, "Overall funding uses the official plan total. FTS lists shared and unspecified funding separately in its cluster breakdown.")}</div>`;
  setupTrend("fts",series,labels,formatShare,{
    selected:monthly ? latestMonth : labels.indexOf(String(chosenYear)),
    pinSelected:latestMonth>=0,
    minimumStep:.25,
    content(index) {
      if (!monthly) {
        const annual=forYear(Number(labels[index]));
        return `<strong>${labels[index]}</strong>${trendTooltipRow("Coverage",formatShare(series[0].values[index]))}
          ${trendTooltipRow("Funded",usd(annual?.funded))}${trendTooltipRow("Required",usd(annual?.requirements))}`;
      }
      return `<strong>${trendMonthTitle(index)}</strong>`+series.map(line=>{
        const point=forYear(line.year)?.monthly?.points[index];
        return trendTooltipRow(`${line.year} · ${formatShare(line.values[index])}`,usd(point?.funded),line.color)+
          (point ? `<small>${usd(point.added)} dated this month</small>` : "");
      }).join("");
    },
  });
}

const sourceDate = value => new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Juba"}).format(new Date(value)) + " Juba time";

function indicatorBasis(values, legacyForm) {
  if (!values) return "No result";
  if (values.basis==="5w") return `${legacyForm ? sourceLink(cmLink(legacyForm),"ActivityInfo 5W") : "ActivityInfo 5W"} · ${fmt(values.records)} reports`;
  if (values.basis==="national") return "County Module · National monitoring total";
  if (values.basis==="ambiguous") return "County Module · Multiple national totals";
  if (values.basis==="individual") return "County Module · Aggregation unavailable";
  return `County Module · Project reports · ${fmt(values.cumulativeRecords)}/${fmt(values.records)} with cumulative value`;
}

function indicatorSync(retrieved) {
  if (review) return "";
  const timestamp = Number.isFinite(Date.parse(retrieved)) ?
    `Last updated <time datetime="${escape(retrieved)}">${escape(sourceDate(retrieved))}</time>` : "Awaiting a successful read";
  const loading = progressPending.has("indicators");
  const label = loading ? "Refreshing indicator data…" : "Refresh indicator data";
  return `<div class="indicator-sync">
    <div class="indicator-sync-status" role="status">
      <strong>${loading ? label : "ActivityInfo · County Module"}</strong>
      <span>${timestamp}</span>
    </div>
    <button class="icon-button indicator-refresh" id="indicator-refresh" type="button" data-action="progress-refresh"
      data-value="indicators" title="${label}" aria-label="${label}" aria-disabled="${loading}">
      ${loading ? '<span class="progress-spinner" aria-hidden="true"></span>' : uiIcon("refresh")}
    </button>
  </div>`;
}

function renderIndicators() {
  progressRequest("indicators");
  const result = progressResults.get("indicators");
  const payload = result?.value?.data;
  const intro = "2026 logframe targets and results from South Sudan 5W and the HPC County Module.";
  const links = `<div class="meta-footer"><span>ActivityInfo County Module</span><div class="toolbar">
    ${sourceLink(cmLink("cnrcn6ympgp61n9z96"),"Indicator logframe")}
    ${sourceLink(cmLink("cujhom0mpgp61n9z8m"),"Caseload logframe")}
    ${sourceLink(cmLink(hpcId),"Project reporting")}</div></div>`;
  if (!payload) {
    const headline = top("HPC indicator progress",intro);
    if (progressPending.has("indicators")) {
      main.innerHTML = headline + progressLoading("indicators","Retrieving logframe targets and reported results from ActivityInfo.");
      return;
    }
    const message = result?.value?.state==="offline" ? "Start the dashboard with ActivityInfo connected to load targets and progress." :
      "The ActivityInfo progress forms are temporarily unavailable.";
    main.innerHTML = headline + card("ActivityInfo",`<p class="notice" role="status">${message}</p>` + links,
      "",indicatorSync());
    return;
  }
  const periods = payload.periods.filter(inReportingWindow);
  const selectedPeriod = Number(filters.indicatorPeriod);
  const period = periods.includes(selectedPeriod) ? selectedPeriod : defaultReportingPeriod(periods, reportingDay) || 0;
  const clusters = [...new Set(payload.indicators.map(row=>row.cluster))].sort();
  const search = filters.indicatorSearch.trim().toLowerCase();
  const reviewing = route().detail === "ytd";
  const legacy = new Map((payload.legacyMatches || []).map(match=>[match.code,match]));
  const clusterRows = payload.indicators.filter(row=>matches(filters.indicatorCluster,row.cluster) &&
    (!search || `${row.code} ${row.name}`.toLowerCase().includes(search)));
  const indicators = clusterRows.filter(row=>{
    if (filters.indicatorSource==="matched") return legacy.has(row.code);
    if (filters.indicatorSource==="5w") return row.periods[period]?.basis==="5w";
    if (filters.indicatorSource==="hpc") return row.periods[period] && row.periods[period].basis!=="5w";
    return true;
  });
  const withTargets = indicators.filter(row=>row.target != null).length;
  const withFigures = indicators.filter(row=>row.periods[period]?.monthly != null || row.periods[period]?.cumulative != null).length;
  const withNational = indicators.filter(row=>row.periods[period]?.basis==="national").length;
  const scopeKey = reviewing ? "ytdScope" : "indicatorSource";
  const scopes = reviewing ? [option("","All matched indicators"),option("both","Both sources and a positive target"),option("additive","Potentially additive outputs")] :
    [option("","All indicators"),option("matched","Matched to Jan–Aug 5W"),option("5w","5W this month"),option("hpc","County Module this month")];
  const controls = filterPanel(`<div class="filters progress-filters">
    ${select("indicatorPeriod","Reporting period",[option("","Latest closed period"), ...periods.map(p=>option(p,titleMonth(p)))],periods.includes(selectedPeriod) ? selectedPeriod : "")}
    ${facet("indicatorCluster","Cluster","All clusters",clusters.map(name=>option(name,name)),"clusters")}
    <label class="field">Indicator<input class="control" type="search" data-filter="indicatorSearch" placeholder="Search name or code" value="${escape(filters.indicatorSearch)}"></label>
    ${select(scopeKey,reviewing?"Review filter":"Results filter",scopes)}</div>`,
    [period ? titleMonth(period) : "Latest closed period",selectionCaption(filters.indicatorCluster,"clusters"),
      scopes.find(([value])=>value===filters[scopeKey])?.[1],search ? "Indicator search applied" : ""],{
      actions:indicatorSync(payload.retrieved),
    });
  const columns = ["Indicator","Cluster","Unit","Annual target","Reported this month","Source cumulative","% of target from source","Result source"];
  const rows = indicators.map(row=>{
    const values = row.periods[period];
    const complete = values?.basis==="national" || values?.basis==="project" && values.cumulativeRecords===values.records;
    const share = complete ? fundedShare(values?.cumulative,row.target) : null;
    return [`<strong>${escape(row.name)}</strong><small class="progress-code">${escape(row.code)}${row.method ? " · "+escape(row.method) : ""}</small>
      ${button("Monthly history","indicator-history","link-button",row.code)}`,
      escape(row.cluster), escape(row.unit || "—"), fmtWorking(row.target), fmtWorking(values?.monthly), fmtWorking(values?.cumulative),
      shareBar(share),indicatorBasis(values,legacy.get(row.code)?.form)];
  });
  const caseloads = payload.caseloads.filter(row=>row.cluster==="Plan-wide" || matches(filters.indicatorCluster,row.cluster)).map(row=>{
    const values = row.periods[period];
    return [escape(row.name),fmt(row.target),fmt(values?.cumulative),shareBar(fundedShare(values?.cumulative,row.target))];
  });
  const notes = [
    result.failed || result.value?.state==="stale" ? "Showing the last successful ActivityInfo retrieval." : "",
    payload.legacyState==="loading" && !payload.legacyUpdated ? "Reading the January–August 5W forms." : "",
    payload.legacyState!=="loading" && payload.legacyUnavailable?.length ? `5W data unavailable for ${payload.legacyUnavailable.join(", ")}.` : "",
    !reviewing && period >= 202609 && !withNational && !filters.indicatorCluster.length && !search && !filters.indicatorSource ?
      `No national indicator monitoring results were available for ${titleMonth(period)}. The table shows County Module project figures where available.` : "",
  ].filter(Boolean).join(" ");
  const focused = payload.indicators.find(row=>row.code===filters.indicatorHistory);
  const history = focused ? `<div id="indicator-history" class="full" tabindex="-1">${card(
    "Monthly history",table(["Reporting month","Reported this month","Reported cumulative","Result source"],periods.map(p=>{
      const values = focused.periods[p];
      return [titleMonth(p),fmtWorking(values?.monthly),fmtWorking(values?.cumulative),indicatorBasis(values,legacy.get(focused.code)?.form)];
    }),"progress-table"), `${focused.code} · ${focused.name} · ${focused.unit || "Unit unavailable"}`,
    button("Close history","indicator-history","small")
  )}</div>` : "";
  const reportingNotes = reportingNotice(period,periods) + (notes ? `<p class="notice" role="status">${escape(notes)}</p>` : "");
  if (reviewing) {
    renderIndicatorYtd(clusterRows.filter(row=>legacy.has(row.code)), period, controls, reportingNotes, history, links);
    return;
  }
  const ytdLink = `<div class="notice indicator-ytd-link"><span>Review which indicators can be combined across 5W and the County Module.</span>
    <a class="button small" href="#/indicators/ytd">Combined year-to-date review</a></div>`;
  main.innerHTML = top("HPC indicator progress",period ? `${intro} ${titleMonth(period)}.` : intro,
    metric(fmt(indicators.length),"Logframe indicators") + metric(fmt(withTargets),"With annual target") +
    metric(fmt(withFigures),"With reported figures") + metric(fmt(clusterRows.filter(row=>legacy.has(row.code)).length),"Matched to Jan–Aug 5W")) +
    controls + reportingNotes + ytdLink + history + card("Indicator targets and results",table(columns,rows,"progress-table indicator-table") +
      `<p class="subtle progress-note">The percentage compares the displayed source cumulative result with the annual target. A result from County Module projects can include overlap between partners. See the combined year-to-date review for the checks across 5W and the County Module.</p>` + links,
      "County Module national totals take priority when available. A dash means no comparable figure is available.") +
    `<div class="full">${card("People targeted by caseload",table(["Caseload","Annual people targeted","Cumulative people reached","% of target"],caseloads,"progress-table"),
      "Plan and cluster caseloads overlap. Reach appears when the County Module has a published caseload monitoring total.")}</div>` +
    (payload.legacyUpdated ? `<p class="subtle progress-note">5W inputs retrieved ${escape(sourceDate(payload.legacyUpdated))}.</p>` : "");
}

function renderIndicatorYtd(indicators, period, controls, notes, history, links) {
  const reviewed = indicators.map(row=>({row, ...reviewIndicator(row,period)}));
  const verified = reviewed.filter(result=>!result.blockers.length);
  const both = reviewed.filter(result=>result.bothSources && result.positiveTarget);
  const candidates = reviewed.filter(result=>result.candidate);
  const shown = filters.ytdScope==="both" ? both : filters.ytdScope==="additive" ? candidates : reviewed;
  const monthCount = (reported, expected) => expected ? `${fmt(reported)} of ${fmt(expected)}` : "—";
  const checked = table(["Indicator","Annual target","5W months","County Module months","Review findings"],shown.map(result=>{
    const {row} = result;
    return [
      `<strong>${escape(row.name)}</strong><small class="progress-code">${escape(row.code)} · ${escape(row.cluster)}</small>
      ${button("Monthly history","indicator-history","link-button",row.code)}`,
      `${fmtWorking(row.target)}<small class="progress-code">${escape(row.unit || "Unit unavailable")}</small>`,
      monthCount(result.legacyMonths,result.expectedLegacy),
      monthCount(result.moduleMonths,result.expectedModule),
      `<ul class="ytd-checks">${result.blockers.map(reason=>`<li>${escape(reason)}</li>`).join("")}</ul>`,
    ];
  }),"progress-table indicator-table");
  main.innerHTML = top("Combined year-to-date review",period ? `2026 logframe indicators reviewed through ${titleMonth(period)}.` : "2026 logframe indicators reviewed.",
    metric(fmt(reviewed.length),"Matched 5W indicators") + metric(fmt(both.length),"Both sources and a positive target") +
    metric(fmt(candidates.length),"Potentially additive outputs") + metric(fmt(verified.length),"Verified combined totals")) +
    `<p class="subtle progress-note"><a href="#/indicators">Back to HPC indicator progress</a></p>` +
    controls + notes + history +
    card("Indicator review",checked + `<p class="subtle progress-note">The review uses 5W monthly amounts from January to August and County Module periodic amounts from September through the selected cutoff. A month counts when a usable amount was reported, including an explicit zero. Cumulative fields may already include earlier months. Both forms store aggregate reports, so duplicate recipients, assets or events cannot be reconciled using a common identifier.</p>` + links,
      "A positive target and results from both sources are the first checks. Combined progress also needs a compatible aggregation rule, full period coverage and evidence that reports count distinct outputs.");
}

function renderTrends(cluster = "") {
  const active = reachClusters(cluster);
  const defaults = years.filter(year=>year===filters.year || year===filters.year-1);
  const comparedYears = [...years].reverse().filter(year=>(filters.trendYears ?? defaults).includes(year));
  const comparison = yearChecks("trendYears", comparedYears);
  const partialAt = (year,index)=>{
    const period=year*100+index+1;
    const covered=calculations.get(year)?.coverage[period] || [];
    return active.length>1 ? active.some(cluster=>!covered.includes(cluster)) :
      !active.length && partialByPeriod.has(period);
  };
  const available = comparedYears.map(year=>{
    const values=trendMonths.map((_,index)=>{
      const scoped=reachRows(year*100+index+1,active).filter(row=>locationMatches(row[1]));
      return scoped.length ? sum(scoped.map(row=>row[3])) : null;
    });
    return {...trendSeries(year,values),provisionalFrom:year===2026?8:undefined};
  });
  const selectedMonth = filters.period%100-1;
  const plottedPeriods = [...available].reverse().flatMap(line=>line.values.flatMap((value,index)=>
    Number.isFinite(value) ? [line.year*100+index+1] : []));
  const highlightedPeriod = periodChosen && available.some(line=>Number.isFinite(line.values[selectedMonth])) ?
    filters.period : defaultReportingPeriod(plottedPeriods,reportingDay);
  const closes = [...years].reverse().map(year=>{
    const eligible=calculations.get(year)?.periods.filter(p=>reachRows(p,active).some(row=>locationMatches(row[1])))||[];
    const period=defaultReportingPeriod(eligible,reportingDay);
    const rows=reachRows(period,active).filter(row=>locationMatches(row[1]));
    const amount = rows.length ? fmt(sum(rows.map(row=>row[3]))) : "—";
    return [year,titleMonth(period),amount+(rows.length && partialAt(year,period%100-1)?" · Partial":"")];
  });
  const labels=trendMonths;
  const legend=available.map(line=>`<span><i style="--line-color:${line.color}"></i>${line.year}${line.values.some((value,i)=>value!==null&&partialAt(line.year,i))?" · Partial reach":""}</span>`);
  if (available.some(line=>line.year===2026 && line.values.slice(8).some(Number.isFinite))) legend.push(`<span><i class="dashed" style="--line-color:${trendYearColors[2026]}"></i>2026 Sep onward · Provisional</span>`);
  const loading = comparedYears.filter(year=>connection.runs?.[year]==="loading");
  const caveats = available.flatMap(line=>active.flatMap(cluster=>{
    const rule = calculations.get(line.year)?.rules[cluster];
    return rule?.status==="Provisional" ? [`${line.year} · ${cluster} · ${rule.note}`] : [];
  }));
  const sourceNote = loading.length ? `Reading ActivityInfo for ${loading.join(" and ")}.` :
    active.length>1 ? [selectedReachNote(active,filters.period), ...caveats].join(" ") :
    active.length ? caveats.join(" ") || "A dash indicates that live reach is unavailable for the selected month and cluster." :
    "Partial points use the clusters available in ActivityInfo for that reporting period. Coverage can differ between months and years. Full published controls are in Reconciliation.";
  main.innerHTML = top("Reach trends","Compare cumulative reach by reporting month.") +
    scopeFilters({clusters:active,after:comparison}) + clusterFilters(active) + card("Monthly cumulative reach",`
    ${available.length ? trendChart("trend","Cumulative monthly reach","People reached") :
      `<p class="notice" role="status">Select one or more years to view the chart.</p>`}${sourceNote?`<p class="subtle">${escape(sourceNote)}</p>`:""}`,
    "",legend.length ? `<div class="chart-legend reach-chart-legend">${legend.join("")}</div>` : "") +
    `<div class="full grid equal">${card("Latest figures by year",table(["Year","Reporting month","People reached"],closes.map(r=>r.map(escape)),"trend-latest"))}
    ${available.length ? card("Monthly figures",table(["Month",...comparedYears],labels.map((label,i)=>[label,...available.map(line=>fmt(line.values[i])+(line.values[i]!==null&&partialAt(line.year,i)?" · Partial":"")) ].map(escape)),"trend-monthly")) : ""}</div>`;
  setupTrend("trend",available,labels,value=>short.format(value),{
    selected:highlightedPeriod ? highlightedPeriod%100-1 : selectedMonth,
    pinSelected:Boolean(highlightedPeriod),
    content(index) {
      return `<strong>${trendMonthTitle(index)}</strong>`+available.map(line=>{
        const covered = calculations.get(line.year)?.coverage[line.year*100+index+1] || [];
        const count = active.length ? active.filter(cluster=>covered.includes(cluster)).length : covered.length;
        const partialLabel=active.length ? ` · Partial (${count}/${active.length} clusters)` : " · Partial reach";
        const qualifier = line.values[index]===null ? "" : reportingOpen(line.year*100+index+1,reportingDay) ? " · Submissions open" :
          partialAt(line.year,index) ? partialLabel : line.year===2026&&index>=8 ? " · Provisional" : "";
        return trendTooltipRow(`${line.year}${qualifier}`,fmt(line.values[index]),line.color);
      }).join("");
    },
  });
}
const coverageLabels = {
  legacy:["5W","South Sudan 5W"],
  hpc:["HPC","HPC County Module"],
  mixed:["5W + HPC","Both reporting sources"],
  input:["Input","New input for the month"],
  carried:["Carry","Previous cumulative value carried forward"],
  missing:["—","Coverage unavailable"],
  full:["Full","All reach clusters covered"],
  partial:["Partial","Partial reach coverage"],
};

function coverageMarker(type, label, description) {
  const [shortLabel,fullLabel]=coverageLabels[type];
  return `<span class="coverage-mark coverage-${type}" title="${escape(description || fullLabel)}">${escape(label || shortLabel)}</span>`;
}

function monthlySourceCoverage(reach, clusters) {
  const legendTypes=new Set();
  const marker=(type,label,description)=>{
    legendTypes.add(type);
    return coverageMarker(type,label,description);
  };
  const rows=reportingMonths(filters.year).map(period=>{
    const open=reach?.periods.includes(period) && reportingOpen(period,reportingDay);
    const covered=reach?.coverage[period] || [];
    const updated=reach?.updates[period] || [];
    const cells=clusters.map(cluster=>{
      if (!updated.includes(cluster)) return marker(covered.includes(cluster)?"carried":"missing");
      const sources=reach?.sources?.[period]?.[cluster] || [];
      const legacy=sources.includes("South Sudan 5W");
      const hpc=sources.includes("HPC County Module");
      if (sources.length===2 && legacy && hpc) return marker("mixed");
      if (sources.length===1 && legacy) return marker("legacy");
      if (sources.length===1 && hpc) return marker("hpc");
      return marker("input",undefined,sources.join(" + "));
    });
    const intersectoral=countyByPeriod.has(period) ? marker("full") : partialByPeriod.has(period) ?
      marker("partial",`${covered.length}/${clusters.length}`,`Partial reach coverage · ${covered.length} of ${clusters.length} clusters`) : marker("missing");
    return `<tr><th scope="row"><span>${titleMonth(period)}</span>${open?'<small>Submissions open</small>':""}</th>
      ${[...cells,intersectoral].map(cell=>`<td>${cell}</td>`).join("")}</tr>`;
  });
  const legend=Object.entries(coverageLabels).filter(([type])=>legendTypes.has(type)).map(([type,[,label]])=>
    `<li>${coverageMarker(type)}<span>${escape(label)}</span></li>`).join("");
  const columns=["Month",...clusters.map(cluster=>cluster==="SNFI"?"S/NFI":cluster),"Intersectoral"];
  return card("Reporting coverage by month",`<ul class="coverage-legend" aria-label="Reporting coverage legend">${legend}</ul>
    <div class="table-wrap source-coverage-table" role="region" aria-label="Monthly reporting coverage" tabindex="0">
      <table aria-label="Reporting coverage by month"><thead><tr>${columns.map(column=>`<th scope="col">${escape(column)}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("")}</tbody></table>
    </div>`,"Source used for the reach estimate in each month and cluster.");
}

function renderSources() {
  const checks=[...live.values()].flatMap(result=>result.checks||[]);
  const counts=new Map(checks.map(row=>[row.id,row.count]));
  const rows=data.forms.filter(row=>row[0]===filters.year).map(([year,cluster,id,type,coverage])=>[
    String(year),escape(cluster),escape(type),escape(coverage), counts.has(id)?counts.get(id)===null?"Unavailable":fmt(counts.get(id)):"—",
    `<a href="${formLink(id,year)}" target="_blank" rel="noreferrer">Open form</a>`
  ]);
  const dispatch = activityInfoKeys(filters.year);
  const refreshButtons = review ? "" : dispatch.map(key=>button(connection.runs?.[key]==="loading"?"Reading forms…":key==="hpc"?"Refresh HPC County Module":`Refresh ${key} forms`,"refresh","primary small",key)).join(" ");
  const dailyTime = connection.nextDailyRefresh && new Intl.DateTimeFormat("en-GB",
    {timeZone:"Africa/Juba",hour:"2-digit",minute:"2-digit"}).format(new Date(connection.nextDailyRefresh));
  const updates = dispatch.map(key=>{
    const result=live.get(key);
    const state=connection.runs?.[key];
    const periods=key==="hpc" ? Object.entries(result?.periods || {}) : [];
    const stamp=result?.updated ? new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Juba",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(result.updated)) : "";
    const status=!connection.configured ? "Offline" : state==="ready" ? "Ready" : state==="loading" ? "Refreshing…" :
      !state || state==="idle" ? "Awaiting ActivityInfo" : state;
    return `<div class="source-stream"><div class="source-stream-heading"><h3>${key==="hpc"?"HPC County Module":`South Sudan 5W · ${key}`}</h3>
      <span class="source-stream-status${state==="ready"?" ready":""}">${escape(status)}</span></div>
      <p class="subtle">${stamp?`Last retrieved ${escape(stamp)} Juba`:"Awaiting first successful retrieval"}</p>
      ${periods.length?`<dl class="source-stream-periods">${periods.map(([period,count])=>`<div><dt>${titleMonth(Number(period.replace("-","")))}</dt><dd>${fmt(count)} rows</dd></div>`).join("")}</dl>`:""}
    </div>`;
  }).join("");
  const indicators = filters.year===2026 ? live.get("hpc")?.indicators : null;
  const reach = calculations.get(filters.year);
  const rules = Object.entries(reach?.rules || {}).map(([cluster,rule])=>[
    escape(cluster),badge(rule.status,rule.status!=="Mapped"),fmt(rule.accepted),escape(rule.note),
  ]);
  const hpcRules = Object.entries(reach?.hpcRules || {}).map(([cluster,rule])=>[
    escape(cluster),badge(rule.status,true),fmt(rule.accepted),escape(rule.note),
  ]);
  const openSections=new Set([...main.querySelectorAll(".source-detail[open]")].map(section=>section.id));
  const sourceDetail=(id,title,description,content)=>`<details id="${id}" class="card source-detail"${openSections.has(id)?" open":""}>
    <summary><span><h2>${title}</h2><span class="subtle">${description}</span></span>${uiIcon("chevron")}</summary>
    <div class="source-detail-body">${content}</div>
  </details>`;
  main.innerHTML = top("Data sources","Check what data is included in this read-only review copy.", "",badge(connection.configured?"Static review data":"Review data unavailable")) +
    filterPanel(`<div class="filters">${select("year","Form year",yearsForPartners())}</div>`,[filters.year],{actions:refreshButtons}) +
    reportingNotice(filters.period,reachPeriods(filters.year)) +
    `<div class="stack">${card("Review dataset",`<div class="source-streams">${updates}</div>
      <div class="source-connection-footer">
        ${dailyTime && filters.year===2026 ? `<p>Daily sync at ${dailyTime} Juba time while the server is running. Both sources also sync every ${activityInfoRefreshMinutes} minutes while the dashboard is visible.</p>` : ""}
        ${connection.configured?"":'<p>Start the server with <code>--connect</code> to enter a read-only ActivityInfo token.</p>'}
        <a href="./evidence/live">Download calculation and coverage notes</a>
      </div>`) }
    ${monthlySourceCoverage(reach,data.clusters.filter(cluster=>cluster!=="Logistics"))}
    ${sourceDetail("reach-mapping","Reach mapping and eligibility","Review eligible rows and mapping notes by reporting source.",
      `<h3>South Sudan 5W</h3>${table(["Cluster","Mapping status","Eligible rows","Coverage note"],rules,"source-detail-table")}
      ${hpcRules.length?`<h3>HPC County Module</h3>${table(["Cluster","Mapping status","Eligible rows","Coverage note"],hpcRules,"source-detail-table")}`:""}`)}
    ${sourceDetail("form-inventory","ActivityInfo form inventory",`${fmt(rows.length)} registered forms for ${filters.year}.`,
      table(["Year","Cluster","Form type","Coverage","Live rows","Form"],rows,"source-detail-table"))}
    ${indicators?.length?sourceDetail("indicator-crosswalk","HPC indicator crosswalk",`${fmt(indicators.length)} indicator, unit and period combinations.`,
      `<p class="subtle">Indicator and unit checks are shown here. Demographic, geography and value checks are applied during reach reconciliation.</p>
      ${table(["Period","Cluster or sector","Indicator","Unit","Indicator crosswalk","Input rows"],indicators.map(row=>row.map(escape)),"source-detail-table")}`):""}
    </div>`;
}

function setupMap(values,presence,reachLabel="people reached") {
  const canvas=document.getElementById("county-map");
  if (!canvas) return;
  setupCountyMap(canvas,document.getElementById("map-tooltip"),values,presence,mapView,reachLabel);
}

function selectMapCounty(key,additive) {
  pickCounty(key,additive);
  if (!filters.county.length) mapView.zoom=1;
  render();
}

function setupCountyMap(canvas,tip,values,presence,view,reachLabel="people reached", {
  bins=presence?presenceBins:reachBins, selected=filters.county, onSelect=selectMapCounty,
}={}) {
  const [name,figure]=tip.children;
  observeSize(canvas,()=>drawMap(canvas,features,selected,values,bins,view,
    feature=>{
      tip.hidden=!feature;
      if (!feature) return;
      const value=feature && values.get(feature.key);
      name.textContent=feature.name;
      figure.textContent=value===undefined?"No data":fmt(value)+(presence?(value===1?" organization":" organizations"):` ${reachLabel}`);
    },onSelect));
}

function renderCash() {
  const mappable = features.filter(feature=>feature.key);
  const byCode = new Map(mappable.map(feature=>[norm(feature.properties.adm2_pcode),feature.key]));
  const byName = new Map(mappable.map(feature=>[norm(feature.name),feature.key]));
  byName.set("abyeiadministrativearea",byName.get("abyei") ?? byName.get("abyeiadministrativearea"));
  const countyKey = (name, code) => byCode.get(norm(code)) ?? byName.get(norm(name));
  const countyOptions = mappable.map(feature=>option(feature.key,feature.name)).sort((a,b)=>a[1].localeCompare(b[1]));
  const values = new Map();
  let selectedCounty = "";

  function renderMap(rows, householdTotal, county) {
    selectedCounty = county;
    for (const row of rows) for (const [name,code,count] of row.county_households || []) {
      const key = countyKey(name,code);
      if (key) values.set(key,(values.get(key) ?? 0)+count);
    }
    const unmapped = Math.round((householdTotal ?? 0)-sum([...values.values()]));
    const mapped = mappable.filter(feature=>values.has(feature.key));
    mapped.sort((a,b)=>values.get(b.key)-values.get(a.key) || a.name.localeCompare(b.name));
    const coverage = !values.size ? '<p class="map-note">No county household figures for this selection.</p>'
      : unmapped>0 ? `<p class="map-note">${fmt(unmapped)} reported households could not be assigned to a county.</p>` : "";
    const figures = mapped.length ? `<details class="trend-figures"><summary>County household figures</summary>
      ${table(["County","Households reached"],mapped.map(feature=>[escape(feature.name),fmt(values.get(feature.key))]),"cash-county-table")}
      </details>` : "";
    return `<div class="cash-map">${card("Households reached by county",
      countyMapFrame(cashMapView,cashHouseholdBins,"Households reached by county. Use the county filter to select a county with the keyboard.") +
      coverage + countyMapSource() + figures)}</div>`;
  }

  main.innerHTML=renderCashPage({request, rerender:()=>{if (route().page==="cash") render();},
    select, option, facet, filterPanel, head:top, metric, table, card, escape, titleMonth, countyKey, countyOptions, renderMap});
  const canvas=document.getElementById("county-map");
  if (canvas) setupCountyMap(canvas,document.getElementById("map-tooltip"),values,false,cashMapView,"households reached",{
    bins:cashHouseholdBins, selected:selectedCounty?[selectedCounty]:[], onSelect:key=>{
      const county=key===selectedCounty?"":key;
      if (!county) cashMapView.zoom=1;
      setCashFilter("county",county);
      render();
    },
  });
}

/* Entrance animation: plays when a page is opened or a filter, cluster or county changes.
   Background refreshes and timeline playback re-render quietly. */
let lastViewSignature = "";
let viewEntering = false;
let entranceTimer = 0;
let figureRun = 0;
function viewSignature(page, detail) {
  return JSON.stringify([page, detail, filters, page === "cash" ? cashFilterSignature() : ""], (key, value) =>
    /search|agency|indicatorHistory/i.test(key) ? undefined : value);
}
/* Each card, KPI tile and chip bar waits out of sight and animates the first time it scrolls into view. */
const revealUnits = ".head, .cluster-filter, .metric, .cluster-card, .card";
const figureSelector = ".metric strong, .cluster-card-value strong, .county-profile strong, .agency-donut-total strong, .planning-column strong, .agency-bar-track strong, .trend-latest td:last-child, .trend-monthly td:not(:first-child)";
let revealObserver = null;
let revealedKeys = new Set();
let revealActive = false;
function unitKeys(units) {
  const seen = new Map();
  return units.map(unit => {
    const label = unit.matches(".metric") ? unit.querySelector(":scope > span")?.textContent : unit.querySelector("h1, h2")?.textContent;
    const base = `${unit.classList[0]}|${label || ""}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return `${base}|${count}`;
  });
}
function figureItems(elements) {
  return elements.filter(element => !element.children.length && !element.closest(".dial")).map(element => {
    const text = element.textContent;
    const match = text.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/);
    if (!match) return null;
    const decimals = (match[2].split(".")[1] || "").length;
    const format = new Intl.NumberFormat("en", {minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: match[2].includes(",")});
    return {element, text, before: match[1], after: match[3], value: Number(match[2].replace(/,/g, "")), format};
  }).filter(Boolean);
}
function paintFigures(items, t) {
  const k = 1 - Math.pow(1 - t, 4);
  for (const item of items) item.element.textContent = t >= 1 ? item.text : item.before + item.format.format(item.value * k) + item.after;
}
function countUp(items) {
  if (!items.length) return;
  const duration = 1400, start = performance.now();
  const frame = now => {
    if (!items[0].element.isConnected) return;
    const t = Math.min(1, (now - start) / duration);
    paintFigures(items, t);
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function animateEntrance(reset = true) {
  revealObserver?.disconnect();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  if (reset) { revealedKeys = new Set(); revealActive = true; }
  if (!revealActive) return;
  const allUnits = [...main.querySelectorAll(revealUnits)];
  const keys = new Map(unitKeys(allUnits).map((key, index) => [allUnits[index], key]));
  const units = allUnits.filter(unit => !revealedKeys.has(keys.get(unit)));
  const figures = new Map(units.map(unit => [unit, []]));
  for (const item of figureItems([...main.querySelectorAll(figureSelector)])) figures.get(item.element.closest(revealUnits))?.push(item);
  revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const unit = entry.target;
      revealObserver.unobserve(unit);
      revealedKeys.add(keys.get(unit));
      unit.classList.remove("reveal-wait");
      unit.classList.add("in-view");
      countUp(figures.get(unit));
      setTimeout(() => unit.classList.remove("in-view"), 2600);
    }
  }, {rootMargin: "0px 0px -8% 0px"});
  for (const unit of units) {
    unit.classList.add("reveal-wait");
    paintFigures(figures.get(unit), 0);
    revealObserver.observe(unit);
  }
}

/* Colour layer: tag cluster icons, rows and bars with each cluster's colour (palette in glass.css). */
const colourSlugs = new Set(["cccm","education","fsl","health","nutrition","protection","snfi","wash","logistics","clusters"]);
const colourNames = new Map([
  ["cccm","cccm"],["camp coordination and camp management","cccm"],["education","education"],["fsl","fsl"],
  ["food security","fsl"],["food security and livelihoods","fsl"],["health","health"],["nutrition","nutrition"],
  ["protection","protection"],["snfi","snfi"],["s/nfi","snfi"],["shelter and non-food items","snfi"],["wash","wash"],
  ["water, sanitation and hygiene","wash"],["logistics","logistics"],["mpca","mpca"],
  ["emergency shelter and non-food items","snfi"],["water, sanitation, and hygiene (wash)","wash"],
  ["water, sanitation, and hygiene","wash"],["multi-purpose cash","mpca"],["multipurpose cash","mpca"],
  ["camp coordination/camp management","cccm"],
]);
/* Table styling helpers: mark numeric, percentage and change columns, and cluster names, for glass.css. */
const numericCell = /^[+\-−]?(?:USD |SSP |\$)?\d[\d,]*(?:\.\d+)?\s?(?:%|[KMB])?(?: · .+)?$/;
const labelNumber = /^(?:19|20)\d{2}(?:\d{2})?$/;
function decorateTables(root) {
  for (const table of root.querySelectorAll(".table-wrap table")) {
    if (table.closest(".source-coverage-table, .matrix-table, .county-cluster-matrix") || table.dataset.styled) continue;
    table.dataset.styled = "1";
    const rows = [...table.tBodies[0]?.rows || []];
    const headers = [...(table.tHead?.rows[0]?.cells || [])];
    headers.forEach((header, index) => {
      if (index === 0) return;
      const cells = rows.map(row => row.cells[index]).filter(Boolean);
      const texts = cells.map(cell => cell.textContent.trim()).filter(text => text && text !== "—");
      if (!texts.length) return;
      const numeric = texts.filter(text => numericCell.test(text) && !labelNumber.test(text));
      if (numeric.length / texts.length < 0.6) return;
      const percent = numeric.every(text => /%(?: · .+)?$/.test(text));
      const delta = /change|difference/i.test(header.textContent);
      header.classList.add("is-num");
      for (const cell of cells) {
        const text = cell.textContent.trim();
        cell.classList.add("is-num");
        if (text === "—" || !text) cell.classList.add("is-empty");
        if (percent && !cell.children.length && numericCell.test(text)) {
          cell.classList.add("is-pct");
          cell.style.setProperty("--pct", `${Math.max(0, Math.min(100, parseFloat(text.replace(/,/g, ""))))}%`);
        }
        if (delta && /^\+\d/.test(text)) cell.classList.add("delta-up");
        if (delta && /^[\-−]\d/.test(text)) cell.classList.add("delta-down");
      }
    });
    for (const cell of table.querySelectorAll("tbody td")) {
      if (cell.querySelector("img")) continue;
      const slug = colourNames.get(cell.textContent.trim().toLowerCase());
      if (slug) {
        cell.classList.add("cl-cell");
        cell.style.setProperty("--cl", `var(--cl-${slug})`);
        if (cell.cellIndex === 0) {
          cell.parentElement.style.setProperty("--cl", `var(--cl-${slug})`);
          cell.parentElement.classList.add("cl-tint");
        }
      }
    }
  }
}
function colourize(root = main) {
  for (const img of root.querySelectorAll('img[src*="icons/"]:not(.nav-icon)')) {
    const source = img.getAttribute("src");
    const slug = source.match(/icons\/([^/.]+)\.svg/)?.[1];
    if (!colourSlugs.has(slug)) continue;
    img.classList.add("cl-img");
    img.style.setProperty("--cl-icon", `url("${source}")`);
    img.style.setProperty("--cl", `var(--cl-${slug})`);
    const owner = img.closest(".cluster-filter button, .cluster-card, .cluster-tag, .cluster-links a, .matrix-cluster-icon, tr, li") || img.parentElement;
    owner.style.setProperty("--cl", `var(--cl-${slug})`);
    owner.classList.add("cl-tint");
  }
  decorateTables(root);
  for (const label of root.querySelectorAll(".chart-row > span:first-child, .cash-breakdown-list li > span:first-child")) {
    const slug = colourNames.get(label.textContent.trim().toLowerCase());
    if (!slug) continue;
    label.parentElement.style.setProperty("--cl", `var(--cl-${slug})`);
    label.parentElement.classList.add("cl-tint");
  }
}

function render() {
  if (!data) return;
  const active=document.activeElement;
  const focusedPanel=active?.matches(".filter-panel > summary") ? active.parentElement.dataset.filterPanel : undefined;
  const focusedIndicatorRefresh=active?.id==="indicator-refresh";
  const focusedCashFilter=active?.dataset.filter?.startsWith("cash-") ? active.dataset.filter : "";
  const focusedClusterProgress=active?.matches(".planning-progress > summary");
  for (const panel of main.querySelectorAll("details[data-filter-panel]")) rememberFilterPanel(panel);
  reportingDay=jubaDay();
  for (const observer of resizeObservers.splice(0)) observer.disconnect();
  downloadable=null;
  const {page,detail}=route();
  const cluster=page==="clusters" ? data.clusters.find(c=>clusterSlug(c)===detail) : "";
  const partnerMode=page==="partners" || cluster==="Logistics";
  const viewYear = page==="methodology" ? methodSelection().year : filters.year;
  const changedPage=previousPage!==page;
  const options=partnerMode ? monthsForPartners(filters.year) : reachPeriods(filters.year);
  const defaultPeriod=defaultReportingPeriod(options,reportingDay);
  if (!periodChosen) filters.period=defaultPeriod||0;
  else if (!options.includes(filters.period) && (!partnerMode || filters.period || changedPage)) {
    filters.period=options.filter(p=>p<=filters.period).at(-1) || defaultPeriod || 0;
  }
  previousPage=page;
  const signature=viewSignature(page,detail);
  viewEntering=signature!==lastViewSignature && !playback;
  if (changedPage) heroCompact=false;
  lastViewSignature=signature;
  if (connection.configured) {
    const keys = new Set(activityInfoKeys(viewYear));
    if (page==="trends") years.forEach(year=>keys.add(String(year)));
    for (const key of keys) if (!pending.has(key) && !connection.runs?.[key]) refreshScope(key);
  }
  updateShell(page,connection,viewYear,activityInfoRefreshMinutes);
  if (page==="partners" || cluster==="Logistics") renderPartners(cluster || "");
  else if (page==="methodology") renderMethodology();
  else if (page==="sources") renderSources();
  else if (page==="reconciliation") main.innerHTML=top("Reconciliation","Internal review tools are available on the connected dashboard.");
  else if (page==="trends") renderTrends();
  else if (page==="funding") renderFunding();
  else if (page==="cash") renderCash();
  else if (page==="indicators") renderIndicators();
  else if (page==="clusters" && !cluster) renderClusters();
  else renderReach(page,cluster);
  colourize();
  animateEntrance(viewEntering);
  if (focusedPanel) {
    const panel=[...main.querySelectorAll("details[data-filter-panel]")].find(item=>item.dataset.filterPanel===focusedPanel);
    panel?.firstElementChild?.focus({preventScroll:true});
  }
  if (focusedIndicatorRefresh) document.getElementById("indicator-refresh")?.focus({preventScroll:true});
  if (focusedCashFilter) main.querySelector(`[data-filter="${focusedCashFilter}"]`)?.focus({preventScroll:true});
  if (focusedClusterProgress) main.querySelector(".planning-progress > summary")?.focus({preventScroll:true});
}
main.addEventListener("toggle",event=>{
  const panel=event.target;
  if (panel.isConnected && panel.matches(".planning-progress")) clusterProgressOpen=panel.open;
  if (!panel.isConnected || panel.dataset?.filterPanel===undefined) return;
  rememberFilterPanel(panel);
  if (!panel.open && playback && panel.querySelector(".reporting-timeline")) {
    stopTimeline();
    render();
  }
},true);
function resetFilters() {
  stopTimeline();
  const latestReach=defaultReportingPeriod(reachPeriods(2026),reportingDay);
  periodChosen=false;
  selectTimelinePeriod(latestReach);
  Object.assign(filters,{state:[],county:[],cluster:[],agency:"",organization:[],role:[],qa:"",layer:"reach",presenceMode:"monthly",rangeStart:0,rangeEnd:0,trendYears:null});
  mapView.zoom=1;
}
function syncFacet(form) {
  const search = form.querySelector("[data-facet-search]")?.value.trim().toLowerCase() || "";
  const options = [...form.querySelectorAll('input[name="selection"]')];
  let visible=0;
  let checked=0;
  for (const item of options) {
    const option = item.closest("label");
    option.hidden = !option.textContent.toLowerCase().includes(search);
    if (!option.hidden) visible++;
    if (item.checked) checked++;
  }
  form.querySelector("[data-facet-empty]").hidden = visible > 0;
  form.querySelector("[data-facet-all]").checked = !checked;
  form.querySelector("[data-facet-count]").textContent = checked ? `${checked} selected` :
    search ? `${visible} of ${options.length} shown` : `${options.length} available`;
}

document.addEventListener("beforetoggle",event=>{
  const form = event.target;
  if (event.newState!=="open" || !form.dataset?.facet) return;
  const trigger = document.getElementById(form.id+"-trigger");
  const rect = trigger.getBoundingClientRect();
  const width = Math.min(340,window.innerWidth-24);
  const below = window.innerHeight-rect.bottom-16;
  const above = rect.top-16;
  const opensUp = below<280 && above>below;
  form.style.left = `${Math.max(12,Math.min(rect.left,window.innerWidth-width-12))}px`;
  form.style.top = opensUp ? "auto" : `${rect.bottom+6}px`;
  form.style.bottom = opensUp ? `${window.innerHeight-rect.top+6}px` : "auto";
  form.style.maxHeight = `${Math.max(115,opensUp ? above : below)}px`;
  form.reset();
  syncFacet(form);
},true);

document.addEventListener("submit",event=>{
  const form = event.target;
  const key = form.dataset.facet;
  if (!key) return;
  event.preventDefault();
  const id = form.id+"-trigger";
  const selected = new FormData(form).getAll("selection");
  if (key==="cash-donor") setCashFilter("donor",selected);
  else filters[key]=selected;
  if (key==="state") filters.county=filters.county.filter(stateMatches);
  stopTimeline();
  form.hidePopover();
  render();
  document.getElementById(id)?.focus({preventScroll:true});
});
function activityInfoKeys(year) {
  return year===2026 ? dailySources : [String(year)];
}
function refreshScope(key) {
  if (review) return;
  const label=key==="hpc"?"HPC":key;
  if (!connection.configured) {
    const element=document.createElement("p");
    element.className="page-error"; element.setAttribute("role","status");
    element.textContent="Start the local server with --connect to enable ActivityInfo.";
    main.prepend(element);
    return;
  }
  if (pending.has(key)) return;
  if (dailySources.includes(key)) nextForegroundRefresh = Date.now() + activityInfoRefreshMs;
  pending.add(key);
  connection.runs ||= {};
  connection.runs[key]="loading";
  request(`/api/live/${key}`,{method:"POST"}).then(()=>poll(key)).catch(error=>{
    connection.runs[key]=`${label} · ${error.message}`;pending.delete(key);render();
  });
}
async function poll(key) {
  try {
    const response=await request(`/api/live/${key}`);
    if(response.data && response.state!=="loading") {
      live.set(key,{...response.data,partners:normalizePresence(response.data.partners)});
      connection.updated ||= {};
      connection.updated[key] = response.data.updated;
      const year = key==="hpc" ? 2026 : Number(key);
      if (year===2026) {
        const other=key==="hpc"?"2026":"hpc";
        const related=await request(`/api/live/${other}`);
        if (related.data && related.state!=="loading") live.set(other,{...related.data,partners:normalizePresence(related.data.partners)});
      }
      const calculation = await request(`/api/reach/${year}`);
      if (calculation) {
        calculations.set(year,calculation);
        audits.delete(year);
        reachByPeriod = group([...calculations.values()].flatMap(value=>value.reach),row=>row[0]);
        countyByPeriod = group([...calculations.values()].flatMap(value=>value.intersectoral),row=>row[0]);
        partialByPeriod = group([...calculations.values()].flatMap(value=>value.partialIntersectoral||[]),row=>row[0]);
        if (year===2026) {
          const latest = Math.max(202610,...calculation.periods);
          yearsReach.set(2026,Array.from({length:latest%100},(_,index)=>202601+index));
        }
      }
    }
    connection.runs[key]=response.state;
    if(response.state==="loading") {
      window.setTimeout(()=>poll(key),3000);
      return;
    }
  } catch {
    connection.runs[key]="The local connection could not be reached.";
  }
  pending.delete(key);
  if (key==="2026") {
    const result=progressResults.get("indicators");
    if (result) result.checked=0;
  }
  render();
}
async function checkActivityInfo() {
  if (review) return;
  if (!connection.configured || dailySources.some(key=>pending.has(key))) return;
  let status;
  try {
    status = await request("/api/connection");
  } catch {
    // Keep the last displayed figures and check again on the next tick.
    return;
  }
  if (dailySources.some(key=>pending.has(key))) return;
  connection.nextDailyRefresh = status.nextDailyRefresh;
  for (const key of dailySources) {
    const state = status.runs?.[key];
    if (!state || pending.has(key)) continue;
    if (state !== connection.runs[key] || status.updated?.[key] !== (live.get(key)?.updated ?? null)) {
      pending.add(key);
      await poll(key);
    }
  }
  const now = Date.now();
  if (document.visibilityState!=="visible" || now<nextForegroundRefresh || dailySources.some(key=>pending.has(key))) return;
  const oldest = Math.min(...dailySources.map(key=>Date.parse(status.updated?.[key])));
  if (now-oldest<activityInfoRefreshMs) {
    nextForegroundRefresh = oldest + activityInfoRefreshMs;
    return;
  }
  dailySources.forEach(refreshScope);
  render();
}
function csvValue(value) {
  const text=String(value ?? "");
  const safelyQuoted=/^[=+@-]/.test(text) && !/^[-+]?[\d,.]+$/.test(text) ? "'"+text : text;
  return '"'+safelyQuoted.replace(/"/g,'""')+'"';
}
function download(dataset = downloadable) {
  if(!dataset) return;
  const text=dataset.rows.map(row=>row.map(csvValue).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob(["\ufeff",text],{type:"text/csv;charset=utf-8"}));
  const a=Object.assign(document.createElement("a"),{href:url,download:dataset.filename});
  a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener("change", event=>{
  if (event.target.dataset.yearList) {
    const fieldset = event.target.closest("fieldset");
    const key = event.target.dataset.yearList;
    const year = event.target.value;
    filters[key] = [...fieldset.querySelectorAll("input:checked")].map(input=>Number(input.value));
    render();
    main.querySelector(`[data-year-list="${key}"][value="${year}"]`)?.focus({preventScroll:true});
    return;
  }
  const facetForm=event.target.closest("[data-facet]");
  if (facetForm) {
    if (event.target.hasAttribute("data-facet-all"))
      facetForm.querySelectorAll('input[name="selection"]:checked').forEach(option=>{option.checked=false;});
    syncFacet(facetForm);
    return;
  }
  if (event.target.dataset.scrub) {
    stopTimeline();
    periodChosen=true;
    selectTimelinePeriod(timelinePeriods(event.target.dataset.scrub==="partners")[Number(event.target.value)]);
    render();
    document.getElementById("period-scrub")?.focus({preventScroll:true});
    return;
  }
  const key=event.target.dataset.filter;
  if (!key) return;
  if (key.startsWith("cash-")) {
    setCashFilter(key.slice(5),event.target.value);
    render();
    return;
  }
  if (key==="rangeStart" || key==="rangeEnd") {
    const months = monthsForPartners(filters.year);
    const value = Number(event.target.value);
    if (!months.includes(value)) return;
    const {start,end} = partnerRange(months);
    filters.rangeStart=key==="rangeStart" ? value : Math.min(start,value);
    filters.rangeEnd=key==="rangeEnd" ? value : Math.max(end,value);
    render();
    main.querySelector(`[data-filter="${key}"]`)?.focus({preventScroll:true});
    return;
  }
  if (key.startsWith("method")) {
    const selection=methodSelection();
    let example="";
    if (key==="methodYear") {
      selection.year=Number(event.target.value);
      selection.period=defaultReportingPeriod(reachPeriods(selection.year),reportingDay);
    } else if (key==="methodPeriod") selection.period=Number(event.target.value);
    else if (key==="methodExample") example=event.target.value;
    else selection.cluster=event.target.value;
    history.pushState(null,"",methodUrl(selection.year,selection.period,selection.cluster,example));
    render();
    return;
  }
  if (key==="year"||key==="period") {stopTimeline();periodChosen=key==="period";}
  filters[key]=["year","period"].includes(key)?Number(event.target.value):event.target.value;
  if (key==="year") {
    filters.period=0; filters.qa="";
    Object.assign(filters,{organization:[],rangeStart:0,rangeEnd:0});
  }
  render();
  main.querySelector(`[data-filter="${key}"]`)?.focus({preventScroll:true});
});
let searchTimer;
document.addEventListener("input", event=>{
  if (event.target.hasAttribute("data-facet-search")) {
    syncFacet(event.target.form);
    return;
  }
  if (event.target.dataset.scrub) {
    const period=timelinePeriods(event.target.dataset.scrub==="partners")[Number(event.target.value)];
    if (period) {
      event.target.setAttribute("aria-valuetext",titleMonth(period));
      main.querySelector(".timeline-title span").textContent=titleMonth(period);
    }
    return;
  }
  const key=event.target.dataset.filter;
  if(key!=="agency" && key!=="indicatorSearch") return;
  filters[key]=event.target.value;
  clearTimeout(searchTimer);
  searchTimer=window.setTimeout(()=>{
    const pos=event.target.selectionStart;
    render();
    const input=main.querySelector(`[data-filter="${key}"]`);
    input?.focus({preventScroll:true});
    if (input && pos!==null) input.setSelectionRange(pos,pos);
  },180);
});
document.addEventListener("click",event=>{
  const target=event.target.closest("[data-action]");
  if (!target) return;
  const action=target.dataset.action,value=target.dataset.value;
  if(action==="replay-dials") { playDials(true); return; }
  if(action==="download") { download(); return; }
  if(action==="download-live") {
    const audit = audits.get(filters.year)?.live;
    if (audit) download({filename:`activityinfo-workbook-${filters.year}.csv`,rows:[audit.columns,...audit.rows]});
    return;
  }
  if(action==="source-refresh") {
    activityInfoKeys(Number(value)).forEach(refreshScope);
    render();
    return;
  }
  if(action==="refresh") { refreshScope(value); render(); return; }
  if(action==="progress-refresh") {
    if (progressPending.has(value)) return;
    progressRequest(value,true);
    render();
    return;
  }
  if(action==="indicator-history") {
    filters.indicatorHistory=value;
    render();
    if (value) document.getElementById("indicator-history")?.focus();
    else main.querySelector('[data-filter="indicatorSearch"]')?.focus();
    return;
  }
  if(action==="reset") resetFilters();
  if(action==="cash-reset") {
    setCashFilter("year",2026);
    cashMapView.zoom=1;
    render();
    main.querySelector(".filter-panel > summary")?.focus({preventScroll:true});
    return;
  }
  const currentMap = route().page==="cash" ? cashMapView : mapView;
  if(action==="map-reset") {
    if (currentMap===mapView) { filters.state=[]; filters.county=[]; }
    else setCashFilter("county","");
    currentMap.zoom=1;
  }
  if(action==="map-labels") currentMap.labels=!currentMap.labels;
  if(action==="map-zoom") currentMap.zoom=Math.max(1,Math.min(3,currentMap.zoom+(value==="in"?.5:-.5)));
  if(action==="timeline-period" || action==="timeline-step") {
    stopTimeline();
    periodChosen=true;
    selectTimelinePeriod(Number(target.dataset.period || value));
  }
  if(action==="timeline-play") {periodChosen=true;playTimeline(value==="partners");}
  if(action==="cluster") filters.cluster=!value ? [] : filters.cluster.includes(value) ?
    filters.cluster.filter(cluster=>cluster!==value) : [...filters.cluster,value];
  if(action==="pick") pickCounty(value);
  if(action==="layer") filters.layer=value;
  if(action==="funding-interval") filters.fundingInterval=value;
  if(action==="partner-tab") filters.tab=value;
  if(action==="partner-mode") {
    stopTimeline();
    filters.presenceMode=value;
  }
  if(action==="county-partners") {
    if (value) filters.cluster=[value];
    filters.tab="names";
    location.hash="/partners";
    return;
  }
  render();
  const equivalent=[...main.querySelectorAll("[data-action]")].find(button=>button.dataset.action===action&&button.dataset.value===value);
  const focusTarget=action==="timeline-step" && equivalent?.disabled ?
    main.querySelector(".timeline-months button.active") : equivalent;
  focusTarget?.focus({preventScroll:true});
});
window.addEventListener("hashchange",()=>{
  stopTimeline();
  render();
  main.focus({preventScroll:true});
  window.scrollTo(0,0);
});
window.setInterval(()=>{
  if (jubaDay()!==reportingDay) render();
  checkActivityInfo();
  checkFundingUpdates();
  checkOverviewPlanning();
},60000);
try {
  setupShell(render);
  document.querySelector("#top-actions a[href='#/sources']")?.insertAdjacentHTML("beforebegin", explainerButton());
  [data,features,connection]=await Promise.all([request("/api/metadata"),request("/counties.geojson").then(g=>g.features),request("/api/connection")]);
  const keys=new Map(Object.entries(data.locations).filter(([,location])=>location[1]).map(([key,location])=>[norm(location[1]),key]));
  keys.set("abyei",keys.get("abyeiadministrativearea"));
  features=features.map(feature=>({...feature,name:feature.properties.adm2_name,key:keys.get(norm(feature.properties.adm2_name))}));
  states=[...new Set(features.filter(feature=>feature.key).map(feature=>labelLocation(feature.key)[0]))].sort();
  data.locations["unverified state|"]=[unknownState,"","State"];
  yearsReach=new Map(years.map(year=>[year,Array.from({length:year===2026?10:12},(_,index)=>year*100+index+1)]));
  render();
  for (const [key,state] of Object.entries(connection.runs||{})) {
    if (state==="loading" || state==="ready" || connection.updated?.[key]) {
      pending.add(key);
      poll(key);
    }
  }

} catch(error) {
  main.innerHTML=`<p class="page-error">Dashboard data failed to load. ${escape(error.message)}</p>`;
  console.error(error);
}
