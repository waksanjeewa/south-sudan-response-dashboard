/* "How the 5W works" explainer: an Overview button that opens a frosted-glass player.
   The six illustrated scenes live in explainer-scenes.js and load only when the player first opens. */

const STYLE = `
.ov-explain{display:inline-flex;align-items:center;gap:10px;margin-top:14px;padding:6px 16px 6px 6px;border-radius:999px;
  border:1px solid var(--glass-edge,rgba(255,255,255,.8));background:var(--glass-fill-strong,rgba(255,255,255,.74));
  -webkit-backdrop-filter:var(--glass-blur,blur(20px));backdrop-filter:var(--glass-blur,blur(20px));box-shadow:var(--glass-shadow,0 8px 24px rgba(18,38,82,.08));
  color:var(--ink,#0F1E33);font:inherit;font-size:.875rem;font-weight:650;cursor:pointer;transition:transform .2s ease,box-shadow .2s ease}
.ov-explain:hover{transform:translateY(-1px);box-shadow:0 12px 28px rgba(18,38,82,.14)}
.ov-explain:focus-visible{outline:2px solid var(--accent,#1F5FA8);outline-offset:3px}
.ov-explain-ic{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--accent,#1F5FA8);color:#fff;flex:none}
.ov-explain-ic svg{width:12px;height:12px;margin-left:2px;fill:currentColor}
.ov-explain small{display:block;font-size:.72rem;font-weight:500;color:var(--ink-3,#5B6B80);margin-top:1px}
.ov-hero.is-compact .ov-explain{display:none}
.xpm{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:2vh 2vw}
.xpm[hidden]{display:none}
.xpm-backdrop{position:absolute;inset:0;background:rgba(9,22,42,.26);-webkit-backdrop-filter:blur(18px) saturate(140%);backdrop-filter:blur(18px) saturate(140%);animation:xpm-in .3s ease both}
:root[data-theme="dark"] .xpm-backdrop{background:rgba(2,6,14,.5)}
.xpm-panel{position:relative;width:min(1040px,96vw,calc((96vh - 132px) * 1.6923));padding:16px 16px 12px;border-radius:28px;
  background:var(--glass-fill-strong,rgba(255,255,255,.74));border:1px solid var(--glass-edge,rgba(255,255,255,.8));
  -webkit-backdrop-filter:var(--glass-blur,blur(24px));backdrop-filter:var(--glass-blur,blur(24px));
  box-shadow:0 30px 80px rgba(8,24,52,.28);color:var(--ink,#0F1E33);animation:xpm-pop .38s cubic-bezier(.2,.9,.3,1.1) both}
.xpm-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 4px 12px}
.xpm-head h2{margin:0;font-size:1.05rem;font-weight:700;letter-spacing:-.01em}
.xpm-head span{display:block;font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3,#5B6B80)}
.xpm-btn{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:1px solid var(--glass-edge,rgba(255,255,255,.8));
  background:var(--glass-fill,rgba(255,255,255,.55));color:inherit;cursor:pointer;flex:none;transition:background .2s ease,transform .2s ease}
.xpm-btn:hover{background:var(--glass-fill-strong,rgba(255,255,255,.8));transform:scale(1.05)}
.xpm-btn:disabled{opacity:.35;cursor:default;transform:none}
.xpm-btn:focus-visible,.xpm-step:focus-visible{outline:2px solid var(--accent,#1F5FA8);outline-offset:2px}
.xpm-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.xpm-stage{position:relative;width:100%;aspect-ratio:880/520;border-radius:20px;overflow:hidden;background:#F4E6D0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.6)}
.xpm-fit{position:absolute;left:0;top:0;width:880px;height:520px;transform-origin:0 0}
.xpm-paused .xp-scene *{animation-play-state:paused!important}
.xpm-bar{display:flex;align-items:center;gap:10px;padding:12px 2px 2px}
.xpm-steps{flex:1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}
.xpm-step{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:4px 2px;border-radius:8px;min-width:0}
.xpm-step i{display:block;height:5px;border-radius:5px;background:rgba(15,30,51,.12);overflow:hidden}
:root[data-theme="dark"] .xpm-step i{background:rgba(255,255,255,.16)}
.xpm-step i b{display:block;height:100%;width:0;border-radius:inherit;background:var(--accent,#1F5FA8)}
.xpm-step span{font-size:.72rem;font-weight:600;color:var(--ink-3,#5B6B80);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xpm-step[aria-current="step"] span{color:var(--ink,#0F1E33)}
.xpm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@keyframes xpm-in{from{opacity:0}}
@keyframes xpm-pop{from{opacity:0;transform:translateY(12px) scale(.97)}}
@media (max-width:640px){.xpm-step span{display:none}.xpm-panel{padding:10px;border-radius:20px}}
@media (prefers-reduced-motion:reduce){.xpm-backdrop,.xpm-panel{animation:none}.ov-explain{transition:none}}`;

const ICON = {
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

export const explainerButton = () =>
  `<button type="button" class="ov-explain" data-explainer aria-haspopup="dialog">
    <span class="ov-explain-ic" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg></span>
    <span>How the 5W works<small>1-minute explainer</small></span></button>`;

const style = document.createElement("style");
style.textContent = STYLE;
document.head.append(style);

let scenesModule = null, modal = null, opener = null;
const state = {index: 0, playing: true, elapsed: 0, last: 0, frame: 0, ended: false};

async function open(trigger) {
  opener = trigger;
  if (!scenesModule) {
    trigger?.setAttribute("aria-busy", "true");
    scenesModule = await import("./explainer-scenes.js?v=20261212.1");
    trigger?.removeAttribute("aria-busy");
  }
  if (!modal) build();
  modal.hidden = false;
  document.documentElement.style.overflow = "hidden";
  state.playing = true; state.ended = false;
  show(0);
  fit();
  modal.querySelector(".xpm-close").focus({preventScroll: true});
  state.last = performance.now();
  cancelAnimationFrame(state.frame);
  state.frame = requestAnimationFrame(tick);
}

function close() {
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  cancelAnimationFrame(state.frame);
  modal.querySelector(".xpm-fit").innerHTML = "";
  document.documentElement.style.overflow = "";
  (opener?.isConnected ? opener : document.querySelector("[data-explainer]"))?.focus({preventScroll: true});
}

function build() {
  const {SCENES, CSS, DEFS} = scenesModule;
  const css = document.createElement("style");
  css.textContent = CSS;
  document.head.append(css);
  modal = document.createElement("div");
  modal.className = "xpm";
  modal.hidden = true;
  modal.innerHTML = `<div class="xpm-backdrop" data-xpm="close"></div>
    <div class="xpm-panel" role="dialog" aria-modal="true" aria-labelledby="xpm-title">
      <div class="xpm-head"><div><span>Explainer</span><h2 id="xpm-title">How the 5W works</h2></div>
        <button type="button" class="xpm-btn xpm-close" data-xpm="close" aria-label="Close explainer">${ICON.close}</button></div>
      <div class="xpm-stage"><svg width="0" height="0" style="position:absolute" aria-hidden="true">${DEFS}</svg><div class="xpm-fit"></div></div>
      <div class="xpm-bar">
        <button type="button" class="xpm-btn" data-xpm="prev" aria-label="Previous scene">${ICON.prev}</button>
        <div class="xpm-steps">${SCENES.map((scene, i) =>
          `<button type="button" class="xpm-step" data-xpm="go" data-i="${i}" aria-label="Scene ${i + 1}: ${scene.short}"><i><b></b></i><span>${scene.short}</span></button>`).join("")}</div>
        <button type="button" class="xpm-btn" data-xpm="next" aria-label="Next scene">${ICON.next}</button>
        <button type="button" class="xpm-btn xpm-play" data-xpm="play" aria-label="Pause">${ICON.pause}</button>
      </div>
      <p class="xpm-sr" aria-live="polite"></p>
    </div>`;
  document.body.append(modal);
  modal.addEventListener("click", event => {
    const target = event.target.closest("[data-xpm]");
    if (!target) return;
    const action = target.dataset.xpm;
    if (action === "close") close();
    else if (action === "prev") go(state.index - 1);
    else if (action === "next") go(state.index + 1);
    else if (action === "go") go(Number(target.dataset.i));
    else if (action === "play") togglePlay();
  });
  modal.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); close(); }
    else if (event.key === "ArrowRight") { event.preventDefault(); go(state.index + 1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); go(state.index - 1); }
    else if (event.key === " " && !event.target.closest("button")) { event.preventDefault(); togglePlay(); }
    else if (event.key === "Tab") {
      const items = [...modal.querySelectorAll("button:not(:disabled)")];
      const first = items[0], last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  new ResizeObserver(fit).observe(modal.querySelector(".xpm-stage"));
  document.addEventListener("visibilitychange", () => {
    if (!modal.hidden && document.hidden && state.playing) togglePlay();
  });
}

function fit() {
  const stage = modal?.querySelector(".xpm-stage");
  if (stage) modal.querySelector(".xpm-fit").style.transform = `scale(${stage.clientWidth / 880})`;
}

function show(index) {
  const {SCENES} = scenesModule;
  state.index = Math.max(0, Math.min(SCENES.length - 1, index));
  state.elapsed = 0;
  const scene = SCENES[state.index];
  modal.querySelector(".xpm-fit").innerHTML = scene.html;
  modal.querySelector(".xpm-sr").textContent = `Scene ${state.index + 1} of ${SCENES.length}. ${scene.caption}`;
  modal.querySelector('[data-xpm="prev"]').disabled = state.index === 0;
  modal.querySelector('[data-xpm="next"]').disabled = state.index === SCENES.length - 1;
  modal.querySelectorAll(".xpm-step").forEach((step, i) => {
    if (i === state.index) step.setAttribute("aria-current", "step"); else step.removeAttribute("aria-current");
  });
  syncPlay();
  paint();
}

function go(index) {
  const {SCENES} = scenesModule;
  if (index < 0 || index >= SCENES.length) return;
  state.ended = false;
  show(index);
}

function togglePlay() {
  if (state.ended) { state.ended = false; state.playing = true; show(0); return; }
  state.playing = !state.playing;
  state.last = performance.now();
  syncPlay();
}

function syncPlay() {
  const button = modal.querySelector(".xpm-play");
  const icon = state.ended ? "replay" : state.playing ? "pause" : "play";
  button.innerHTML = ICON[icon];
  button.setAttribute("aria-label", state.ended ? "Replay from the start" : state.playing ? "Pause" : "Play");
  modal.querySelector(".xpm-stage").classList.toggle("xpm-paused", !state.playing);
}

function paint() {
  const {SCENES} = scenesModule;
  const share = Math.min(state.elapsed / (SCENES[state.index].duration * 1000), 1);
  modal.querySelectorAll(".xpm-step b").forEach((bar, i) => {
    bar.style.width = `${i < state.index ? 100 : i === state.index ? share * 100 : 0}%`;
  });
}

function tick(now) {
  const {SCENES} = scenesModule;
  const delta = Math.min(now - state.last, 100);
  state.last = now;
  if (state.playing) {
    state.elapsed += delta;
    if (state.elapsed >= SCENES[state.index].duration * 1000) {
      if (state.index < SCENES.length - 1) show(state.index + 1);
      else { state.elapsed = SCENES[state.index].duration * 1000; state.playing = false; state.ended = true; syncPlay(); }
    }
    paint();
  }
  state.frame = requestAnimationFrame(tick);
}

document.addEventListener("click", event => {
  const trigger = event.target.closest("[data-explainer]");
  if (trigger) open(trigger);
});
