const root = document.documentElement;

const paths = {
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  moon: '<path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  previous: '<path d="m14 6-6 6 6 6"/>',
  next: '<path d="m10 6 6 6-6 6"/>',
  filter: '<path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="2" fill="var(--surface)"/><circle cx="15" cy="12" r="2" fill="var(--surface)"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M5.6 8a7.5 7.5 0 0 1 12.1-2l2.3 3M4 15l2.3 3A7.5 7.5 0 0 0 18.4 16"/>',
};

export function uiIcon(name) {
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The preference still applies for the current page.
  }
}

const groups = [
  ["Response", [
    ["", "Overview", "overview"], ["geography", "Geography", "geography"], ["partners", "3W", "3w"],
    ["trends", "Trends", "trends"], ["clusters", "Clusters", "clusters"],
    ["cash", "Cash", "cash"], ["funding", "FTS", "funding"], ["indicators", "HPC indicators", "methodology"],
  ]],
  ["About the data", [
    ["methodology", "Methodology", "methodology"], ["sources", "Data sources", "sources"],
  ]],
];

export function setupShell(onThemeChange) {
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    document.getElementById("content").focus();
  });
  const sidebar = document.getElementById("sidebar");
  sidebar.innerHTML = `<div class="sidebar-header">
    <a class="brand" href="#/" aria-label="OCHA South Sudan dashboard overview">
      <span class="brand-mark" aria-hidden="true"></span>
      <span class="brand-copy"><strong>OCHA South Sudan</strong><small>5W response dashboard</small></span>
    </a>
    <button class="icon-button" id="nav-toggle" type="button" aria-controls="dashboard-nav">${uiIcon("sidebar")}</button>
  </div><nav class="nav" id="dashboard-nav" aria-label="Dashboard pages">${groups.map(([group, items])=>
    `<div class="nav-group"><h2>${group}</h2>${items.map(([path,label,icon])=>
      `<a href="#/${path}" data-page="${path}" title="${label}" aria-label="${label}">
        <img class="nav-icon" alt="" src="./icons/${icon}.svg"><span class="nav-label">${label}</span>
        ${path==="reconciliation"?'<span class="internal-label">IM team</span>':""}
      </a>`).join("")}</div>`).join("")}</nav>`;
  document.getElementById("source-toolbar").innerHTML = `
    <span class="source-status" id="source-status" role="status">
      <span class="source-name">Review preview<span id="source-schedule"></span></span>
      <span class="source-time" id="source-time"></span>
    </span>
    <button class="icon-button source-refresh" id="source-refresh" type="button" data-action="source-refresh"
      aria-label="Refresh ActivityInfo data" title="Refresh ActivityInfo data" disabled>${uiIcon("refresh")}</button>`;
  document.getElementById("top-actions").innerHTML = `
    <a class="button small" href="#/sources">Data sources</a>
    <button class="icon-button" type="button" id="theme-toggle"></button>`;

  const navButton = document.getElementById("nav-toggle");
  const themeButton = document.getElementById("theme-toggle");
  const narrow = matchMedia("(max-width: 760px)");

  function updateNavButton() {
    const collapsed = root.dataset.nav === "collapsed";
    navButton.setAttribute("aria-expanded", String(!collapsed));
    const description = narrow.matches ? "Show navigation labels" : "Expand sidebar";
    const collapse = narrow.matches ? "Hide navigation labels" : "Collapse sidebar";
    navButton.title = collapsed ? description : collapse;
    navButton.setAttribute("aria-label", navButton.title);
  }
  navButton.addEventListener("click", () => {
    root.dataset.nav = root.dataset.nav === "collapsed" ? "expanded" : "collapsed";
    save("ocha-dashboard-nav", root.dataset.nav);
    updateNavButton();
  });
  narrow.addEventListener("change", updateNavButton);
  updateNavButton();

  function updateThemeButton() {
    const dark = root.dataset.theme === "dark";
    themeButton.innerHTML = uiIcon(dark ? "sun" : "moon");
    themeButton.title = dark ? "Use light theme" : "Use dark theme";
    themeButton.setAttribute("aria-label", themeButton.title);
  }
  function setTheme(theme) {
    root.dataset.theme = theme;
    updateThemeButton();
    onThemeChange();
  }
  themeButton.addEventListener("click", () => {
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    save("ocha-dashboard-theme", theme);
    setTheme(theme);
  });
  updateThemeButton();
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone:"Africa/Juba", day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit",
});

export function updateShell(page, connection, year, refreshMinutes) {
  document.querySelectorAll(".nav a").forEach(link => {
    if (link.dataset.page === page) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
    link.classList.toggle("active", link.dataset.page === page);
  });
  const status = document.getElementById("source-status");
  const schedule = document.getElementById("source-schedule");
  const time = document.getElementById("source-time");
  const refresh = document.getElementById("source-refresh");
  if (connection.reviewLabel) {
    time.textContent = connection.reviewLabel;
    refresh.hidden = true;
    return;
  }
  const streams = year === 2026 ? [["South Sudan 5W","2026"],["HPC County Module","hpc"]] : [[`${year} 5W`,String(year)]];
  const states = streams.map(([,key])=>connection.runs?.[key] || "");
  const failed = states.some(state=>state && state!=="idle" && state!=="ready" && state!=="loading");
  const connecting = states.some(state=>state==="loading");
  const stamps = streams.map(([,key])=>Date.parse(connection.updated?.[key]));
  const available = stamps.filter(Number.isFinite);
  const ready = connection.configured && !failed && !connecting && available.length===streams.length;
  const stamp = Math.min(...available);
  const cadence = connection.configured && year===2026 ? ` · ${refreshMinutes}-min sync` : "";
  if (schedule.textContent!==cadence) schedule.textContent = cadence;
  const label = available.length===streams.length ? "Last synced" : "Partially synced";
  const text = available.length ? `${label} ${dateFormat.format(stamp)} Juba` :
    !connection.configured ? "Offline" : connecting ? "Syncing…" : failed ? "Awaiting successful sync" : "Awaiting first sync";
  if (time.textContent!==text) time.textContent = text;
  status.classList.toggle("stale",failed);
  status.classList.toggle("ready",ready);
  status.title = streams.map(([name,key],index)=>{
    const state = connection.runs?.[key] || "Awaiting ActivityInfo";
    const retrieved = Number.isFinite(stamps[index]) ? ` · Last retrieved ${dateFormat.format(stamps[index])} Juba` : "";
    return `${name} · ${state}${retrieved}`;
  }).concat(cadence ? [`Refreshes every ${refreshMinutes} minutes while this dashboard is visible.`] : []).join("\n");
  refresh.dataset.value = year;
  refresh.disabled = !connection.configured || connecting;
  refresh.classList.toggle("syncing",connecting);
  refresh.title = !connection.configured ? "ActivityInfo connection unavailable" : connecting ? "Syncing ActivityInfo data…" : "Refresh ActivityInfo data";
  refresh.setAttribute("aria-label",refresh.title);
}
