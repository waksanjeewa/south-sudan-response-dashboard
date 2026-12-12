"""Build an isolated, read-only Pages copy of the dashboard from prepared review data."""

from __future__ import annotations

import argparse
import re
import shutil
from pathlib import Path


WEB = Path(__file__).resolve().parents[1] / "web"
ASSETS = ("index.html", "styles.css", "tokens.css", "glass.css", "dashboard.js", "shell.js", "map.js",
          "cash.js", "reporting-calendar.js", "method-examples.js", "indicator-ytd.js",
          "historical-hpc-targets.js", "explainer.js", "explainer-scenes.js", "counties.geojson", "assets", "icons")


def replace(text: str, old: str, new: str) -> str:
    if text.count(old) != 1:
        raise ValueError(f"Review adapter needs updating for {old[:90]!r}")
    return text.replace(old, new, 1)


def dashboard_adapter(text: str) -> str:
    text = replace(text, "const main =", "const review = true;\nconst main =")
    text = replace(text, "const response = await fetch(url, options);", """if (options?.method && options.method !== \"GET\") throw new Error(\"This review copy is read-only.\");
  const path = url.startsWith(\"/api/\") ? `./review-data${url}.json` : `.${url}`;
  const response = await fetch(path, options);""")
    text = replace(text, 'const response=await fetch("/api/planning/2026");',
                   'const response=await fetch("./review-data/api/planning/2026.json");')
    text = replace(text, "function checkActivityInfo() {", "function checkActivityInfo() {\n  if (review) return;")
    text = replace(text, "function refreshScope(key) {", "function refreshScope(key) {\n  if (review) return;")
    text = replace(text, 'else if (page==="reconciliation") renderReconciliation();',
                   'else if (page==="reconciliation") main.innerHTML=top("Reconciliation","Internal review tools are available on the connected dashboard.");')
    text = replace(text, 'const refreshButtons = dispatch.map', 'const refreshButtons = review ? "" : dispatch.map')
    text = replace(text, 'function progressRefreshButton(page) {', 'function progressRefreshButton(page) {\n  if (review) return "";')
    text = replace(text, 'function indicatorSync(retrieved) {', 'function indicatorSync(retrieved) {\n  if (review) return "";')
    text = replace(text, 'const status = hasPresence ? "Live ActivityInfo"', 'const status = hasPresence ? "Review preview"')
    text = replace(text, 'function coverageMessage(period, cluster) {',
                   'function coverageMessage(period, cluster) {\n  if (review && !connection.publicAggregates) return "";')
    text = replace(text, 'function liveStatus(period) {', 'function liveStatus(period) {\n  if (review) return "";')
    text = replace(text, 'if (filters.year===2026) forms.push(data.forms.find(row=>row[2]===hpcId));',
                   'if (filters.year===2026) forms.push(...data.forms.filter(row=>row[2]===hpcId));')
    text = replace(text, 'actions:filters.year===2026 ? `<a class="button small" href="${partnerAuditUrl}">',
                   'actions:!review && filters.year===2026 ? `<a class="button small" href="${partnerAuditUrl}">')
    text = replace(text, '${partnersPage ? facet("organization"', '${partnersPage && !connection.publicAggregates ? facet("organization"')
    text = replace(text, 'function renderPartners(forcedCluster = "") {',
                   'function renderPartners(forcedCluster = "") {\n  if (connection.publicAggregates) filters.tab = "matrix";')
    text = replace(text, 'const agencySearch=`<label', 'const agencySearch=connection.publicAggregates ? "" : `<label')
    text = replace(text, 'card("Agency directory",', 'card(connection.publicAggregates ? "Organizations by county and cluster" : "Agency directory",')
    text = replace(text, '<div class="full">${tabs([["names","Agency names"],["activities","Reported activities"],["matrix","County × cluster"]],filters.tab,"partner-tab")}</div>${detail}',
                   '${connection.publicAggregates ? "" : `<div class="full">${tabs([["names","Agency names"],["activities","Reported activities"],["matrix","County × cluster"]],filters.tab,"partner-tab")}</div>`}${detail}')
    text = replace(text, '${fmt(named.length)} named organizations${orgs.length>named.length?` · ${fmt(orgs.length-named.length)} identities need review`:""}',
                   '${connection.publicAggregates ? `${fmt(orgs.length)} distinct organizations` : `${fmt(named.length)} named organizations${orgs.length>named.length?` · ${fmt(orgs.length-named.length)} identities need review`:""}`}')
    text = replace(text, '${button("Download list","download","primary small")}',
                   '${button(connection.publicAggregates ? "Download county totals" : "Download list","download","primary small")}')
    text = text.replace('View agency names', 'View partner presence').replace('Live input', 'Reported input')
    text = re.sub(r'<a href="#/reconciliation">Reconciliation log</a>', '', text)
    text = text.replace('Live reporting and implementing partners.', 'Reporting and implementing partners in this review dataset.')
    text = text.replace('"ActivityInfo configured":"ActivityInfo offline"', '"Static review data":"Review data unavailable"')
    text = text.replace('Check where reach estimates come from and when the reporting forms last synced.',
                        'Check what data is included in this read-only review copy.')
    text = text.replace('card("ActivityInfo connection",', 'card("Review dataset",')
    text = text.replace('Loading live FTS data…', 'Loading FTS snapshot…').replace('Loading live HPC indicator data…', 'Loading HPC indicator snapshot…')
    text = text.replace('The figures above use the latest ActivityInfo read.', 'The figures above use the ActivityInfo review snapshot.')
    start = text.index("const reportingTransition =")
    end = text.index("const protectionMethods =", start)
    text = text[:start] + ('function reportingTransitionCard() { return ""; }\n'
                           'function partnerPresenceAuditCard() { return ""; }\n'
                           'function transitionCountyCard() { return ""; }\n') + text[end:]
    return text.replace('src="/icons/', 'src="./icons/').replace('href="/evidence/', 'href="./evidence/')


def public_cash_adapter(text: str) -> str:
    text = re.sub(r'^    \$\{facet\("cash-donor".*\n', '', text, flags=re.MULTILINE)
    text = replace(text, '${analysisCharts(details, {card, escape})}', '')
    text = replace(text, '${metric(format(organizations.size || null), "Reporting organizations")}', '')
    text = text.replace('Some reports lack detailed breakdowns.', 'Detailed donor and partner reporting is available on the connected dashboard.')
    text = replace(text, '<p class="source-note">Reach figures sum reported counts.',
                   '<p class="source-note">County filters apply to reported households. Cash amounts and individual counts are available at the sector level. Reach figures sum reported counts.')
    return text


def shell_adapter(text: str) -> str:
    text = replace(text, '  ["Review", [["reconciliation", "Reconciliation", "reconciliation"]]],\n', '')
    text = replace(text, '<span class="source-name">ActivityInfo<span', '<span class="source-name">Review preview<span')
    text = replace(text, '  const streams = year', '''  if (connection.reviewLabel) {
    time.textContent = connection.reviewLabel;
    refresh.hidden = true;
    return;
  }
  const streams = year''')
    return text.replace('src="/icons/', 'src="./icons/')


def build(output: Path, fixtures: Path) -> None:
    if output.exists():
        raise FileExistsError(f"Choose a new build directory: {output}")
    output.mkdir(parents=True)
    for asset in ASSETS:
        source = WEB / asset
        if source.is_dir():
            shutil.copytree(source, output / asset)
        else:
            shutil.copy2(source, output / asset)
    shutil.copytree(fixtures / "api", output / "review-data" / "api")
    shutil.copytree(fixtures / "evidence", output / "evidence")
    shutil.copy2(fixtures / "cash-reference.json", output)
    adapters = [("dashboard.js", dashboard_adapter), ("shell.js", shell_adapter)]
    if '"publicAggregates":true' in (fixtures / "api" / "connection.json").read_text():
        adapters.append(("cash.js", public_cash_adapter))
    for name, adapter in adapters:
        path = output / name
        path.write_text(adapter(path.read_text()), encoding="utf-8")
    for name in ("index.html", "styles.css"):
        path = output / name
        text = path.read_text().replace('"/assets/', '"./assets/')
        if name == "index.html":
            text = re.sub(r'(href|src)="/(tokens\.css|styles\.css|glass\.css|dashboard\.js)', r'\1="./\2', text)
            text = text.replace("<title>South Sudan Humanitarian Response</title>",
                                "<title>South Sudan Humanitarian Response · Review preview</title>")
            text = text.replace('<meta name="color-scheme"', '<meta name="robots" content="noindex">\n  <meta name="color-scheme"')
        path.write_text(text, encoding="utf-8")
    (output / ".nojekyll").touch()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("fixtures", type=Path, help="Prepared, shareable payloads and notes")
    args = parser.parse_args()
    build(args.output, args.fixtures)
