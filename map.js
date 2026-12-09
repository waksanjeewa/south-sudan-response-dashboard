export const reachBins = [50000, 100000, 200000, 300000];
export const presenceBins = [2, 5, 10, 20];

function canvasColors(canvas) {
  const style = getComputedStyle(canvas);
  return name => style.getPropertyValue(name.replace(/^var\((--[^)]+)\)$/, "$1")).trim();
}

function noDataPattern(ctx, color) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 6;
  const paint = tile.getContext("2d");
  paint.fillStyle = color("--nodata-bg");
  paint.fillRect(0,0,6,6);
  paint.strokeStyle = color("--nodata-line");
  paint.lineWidth = 0.8;
  paint.beginPath();
  paint.moveTo(-1,5); paint.lineTo(5,-1);
  paint.moveTo(1,9); paint.lineTo(9,1);
  paint.stroke();
  return ctx.createPattern(tile,"repeat");
}

export function drawMap(canvas, features, selected, values, bins, view, onHover, onSelect) {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(box.width * pixelRatio);
  canvas.height = Math.round(box.height * pixelRatio);
  const ctx = canvas.getContext("2d");
  ctx.scale(pixelRatio, pixelRatio);
  const color = canvasColors(canvas);
  const palette = Array.from({length:5}, (_,index)=>color(`--ramp-${index+1}`));
  const hatch = noDataPattern(ctx,color);

  const rings = features.map(feature => ({
    ...feature,
    polygons: feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates,
  }));
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const feature of rings) for (const polygon of feature.polygons) for (const ring of polygon) {
    for (const [x, y] of ring) {
      west = Math.min(west, x); east = Math.max(east, x);
      south = Math.min(south, y); north = Math.max(north, y);
    }
  }
  const scale = Math.min((box.width - 32) / (east - west), (box.height - 24) / (north - south)) * view.zoom;
  const selection = new Set(selected);
  const focus = selected.length===1 ? features.find(feature => feature.key === selected[0])?.properties : null;
  const lon = view.zoom > 1 && focus ? focus.center_lon : (west + east) / 2;
  const lat = view.zoom > 1 && focus ? focus.center_lat : (south + north) / 2;
  const project = (x, y) => [box.width / 2 + (x - lon) * scale, box.height / 2 + (lat - y) * scale];
  const shapes = rings.map(feature => {
    const path = new Path2D();
    for (const polygon of feature.polygons) for (const ring of polygon) {
      ring.forEach(([x, y], index) => {
        path[index ? "lineTo" : "moveTo"](...project(x, y));
      });
      path.closePath();
    }
    const value = values.get(feature.key);
    return {path, feature, band:value===undefined?-1:bins.filter(bin=>value>=bin).length};
  });
  const land = new Path2D();
  shapes.forEach(({path})=>land.addPath(path));
  ctx.save();
  ctx.fillStyle = color("--map-outline");
  ctx.shadowColor = color("--map-shadow");
  ctx.shadowBlur = 10 * pixelRatio;
  ctx.shadowOffsetY = 4 * pixelRatio;
  ctx.fill(land,"evenodd");
  ctx.restore();
  const active = [];
  for (const {path, feature, band} of shapes) {
    ctx.fillStyle = band<0 ? hatch : palette[band];
    ctx.fill(path, "evenodd");
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = color("--map-border");
    ctx.stroke(path);
    if (selection.has(feature.key)) active.push(path);
  }
  if (active.length) {
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = color("--ink");
    active.forEach(path=>ctx.stroke(path));
  }
  if (view.labels || selection.size) {
    const eligible = shapes.filter(({feature}) => selection.has(feature.key) || view.labels);
    const ordered = eligible.sort(({feature:a}, {feature:b}) => Number(selection.has(b.key))-Number(selection.has(a.key)) ||
      b.properties.area_sqkm - a.properties.area_sqkm);
    const occupied = [];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const {feature,band} of ordered) {
      const isSelected = selection.has(feature.key);
      const [x, y] = project(feature.properties.center_lon, feature.properties.center_lat);
      const name = feature.name;
      ctx.font = `${isSelected ? "700 12" : "600 10"}px Inter, system-ui`;
      const w = ctx.measureText(name).width + 9;
      const rect = [x-w/2,y-7,x+w/2,y+7];
      if (rect[0]<0 || rect[1]<0 || rect[2]>box.width || rect[3]>box.height) continue;
      if (occupied.some(([l,t,r,b])=>rect[0]<r&&rect[2]>l&&rect[1]<b&&rect[3]>t)) continue;
      occupied.push(rect);
      ctx.lineWidth = isSelected ? 4 : 3;
      ctx.lineJoin = "round";
      ctx.strokeStyle = band>=0 ? palette[band] : color("--nodata-bg");
      ctx.strokeText(name,x,y);
      ctx.fillStyle = color(band>=3 ? "--ramp-label-light" : "--ramp-label-dark");
      ctx.fillText(name,x,y);
    }
  }

  function shapeAt(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * pixelRatio;
    const y = (event.clientY - bounds.top) * pixelRatio;
    return shapes.find(({path}) => ctx.isPointInPath(path, x, y, "evenodd"))?.feature;
  }
  canvas.onpointermove = event => onHover(shapeAt(event));
  canvas.onpointerleave = () => onHover(null);
  canvas.onclick = event => {
    const feature = shapeAt(event);
    if (feature?.key) onSelect(feature.key, event.ctrlKey || event.metaKey);
  };
}

function trendRuns(values, x, y) {
  const runs = [];
  let run;
  values.forEach((value,index)=>{
    if (!Number.isFinite(value)) {
      run = undefined;
      return;
    }
    if (!run) {
      run = [];
      runs.push(run);
    }
    run.push({x:x(index), y:y(value), index});
  });
  return runs;
}

function traceTrend(ctx, points, first, last) {
  ctx.moveTo(points[first].x, points[first].y);
  const slope = index => points[index+1].y - points[index].y;
  // Limit each tangent so the curve stays between its reported month-end values.
  const tangent = index => {
    if (index===0) return slope(0);
    if (index===points.length-1) return slope(index-1);
    const before = slope(index-1), after = slope(index);
    return before*after>0 ? 2*before*after/(before+after) : 0;
  };
  for (let index=first+1;index<=last;index++) {
    const previous = points[index-1], point = points[index];
    const third = (point.x-previous.x)/3;
    ctx.bezierCurveTo(previous.x+third,previous.y+tangent(index-1)/3,
      point.x-third,point.y-tangent(index)/3,point.x,point.y);
  }
}

export function chartAxisMaximum(max, minimumStep) {
  const step = Math.max(minimumStep,max/4);
  const magnitude = 10**Math.floor(Math.log10(step));
  const multiple = [1,2,2.5,5,10].find(candidate=>candidate>=step/magnitude) ?? 10;
  return 4*multiple*magnitude;
}

export function drawTrend(canvas, series, labels, format, {selected, pinSelected = false, onPoint, minimumStep = 1}) {
  const bounds = canvas.getBoundingClientRect();
  const width = bounds.width, height = bounds.height;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  const token = canvasColors(canvas);
  const labelColor = token("--ink-2");
  const gridline = token("--gridline");
  const surface = token("--surface");
  const monthFill = token("--accent-soft");
  const monthInk = token("--accent-ink");
  const padding = {left: 62, right: 20, top: 15, bottom: 36};
  const span = height - padding.top - padding.bottom;
  const values = series.flatMap(line => line.values.filter(Number.isFinite));
  const max = chartAxisMaximum(Math.max(0,...values),minimumStep);
  const baseline = height-padding.bottom;
  ctx.font = "12px Inter, system-ui";
  const plotWidth = width-padding.left-padding.right;
  const x = index => padding.left+plotWidth*(labels.length===1 ? .5 : index/(labels.length-1));
  const y = value => padding.top+(1-value/max)*span;
  const lines = series.map(line=>({...line,color:token(line.color),
    fillColor:token(line.fillColor || line.color),runs:trendRuns(line.values,x,y)}));
  function fillRun(run, color) {
    const last = run.at(-1);
    const top = Math.min(...run.map(point=>point.y));
    if (run.length<2 || top>=baseline) return;
    const gradient = ctx.createLinearGradient(0,top,0,baseline);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,/^#[0-9a-f]{6}$/i.test(color) ? color+"00" : "transparent");
    ctx.save();
    ctx.globalAlpha = lines.length>2 ? .13 : .22;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    traceTrend(ctx,run,0,run.length-1);
    ctx.lineTo(last.x,baseline);
    ctx.lineTo(run[0].x,baseline);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function strokeRun(run, first, last, dashed) {
    if (first>=last) return;
    ctx.setLineDash(dashed ? [7,6] : []);
    ctx.beginPath();
    traceTrend(ctx,run,first,last);
    ctx.stroke();
  }
  function paint(marked, haloRadius=10) {
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = labelColor;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.textAlign = "left";
    for (let index = 0; index <= 4; index++) {
      const y = padding.top + span * index / 4;
      ctx.strokeStyle = gridline;
      ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(width - padding.right, y); ctx.stroke();
      ctx.fillText(format(max * (1 - index / 4)), 3, y + 4);
    }
    ctx.textAlign = "center";
    labels.forEach((label, index) => {
      const focused = index===marked;
      if (focused) {
        const halfWidth=Math.max(17,ctx.measureText(label).width/2+8);
        ctx.fillStyle=monthFill;
        ctx.beginPath();
        ctx.roundRect(x(index)-halfWidth,height-29,2*halfWidth,24,7);
        ctx.fill();
        ctx.fillStyle=monthInk;
        ctx.fillText(label,x(index),height-12);
        ctx.fillStyle=labelColor;
        return;
      }
      if (Number.isInteger(marked) && Math.abs(x(index)-x(marked))<31) return;
      if (width < 600 && index % 2 && index !== labels.length - 1) return;
      ctx.fillText(label, x(index), height - 12);
    });
    for (const line of [...lines].reverse()) for (const run of line.runs) fillRun(run,line.fillColor);
    if (Number.isInteger(marked)) {
      ctx.strokeStyle = labelColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([3,5]);
      ctx.beginPath(); ctx.moveTo(x(marked),padding.top); ctx.lineTo(x(marked),baseline); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const line of lines) {
      ctx.strokeStyle = ctx.fillStyle = line.color;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const run of line.runs) {
        const split = run.findIndex(point=>point.index>=line.provisionalFrom);
        const last = run.length-1;
        strokeRun(run,0,split<0 ? last : split-1,false);
        if (split>=0) strokeRun(run,Math.max(0,split-1),last,true);
        ctx.setLineDash([]);
        for (const point of run) {
          const focused = point.index===marked;
          if (focused) {
            ctx.save();
            ctx.globalAlpha=.18;
            ctx.beginPath(); ctx.arc(point.x,point.y,haloRadius,0,Math.PI*2); ctx.fill();
            ctx.restore();
            ctx.fillStyle=surface;
            ctx.lineWidth=2;
            ctx.beginPath(); ctx.arc(point.x,point.y,5.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.fillStyle=line.color;
            ctx.lineWidth=3;
          }
          if (focused || run.length===1) {
            const radius = focused ? 2.2 : 3.5;
            ctx.beginPath(); ctx.arc(point.x,point.y,radius,0,Math.PI*2); ctx.fill();
          }
        }
      }
    }
  }
  const initialPoint = Number.isInteger(selected) ? selected : 0;
  let index = initialPoint;
  let highlighted;
  let frame;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const haloRest = 8;
  const haloActive = 11.5;
  const cancelMotion = () => window.cancelAnimationFrame(frame);
  function highlight(next, animate = !reducedMotion.matches) {
    index = Math.max(0,Math.min(labels.length-1,next));
    if (index===highlighted) return;
    highlighted=index;
    cancelMotion();
    paint(index,animate ? haloRest : haloActive);
    if (animate) {
      const start = performance.now();
      const growHalo = now => {
        if (!canvas.isConnected) return;
        const progress = Math.max(0,Math.min(1,(now-start)/150));
        paint(index,haloActive-(haloActive-haloRest)*(1-progress)**2);
        if (progress<1) frame=window.requestAnimationFrame(growHalo);
      };
      frame=window.requestAnimationFrame(growHalo);
    }
    const markerBottom = Math.max(padding.top,...lines.filter(line=>Number.isFinite(line.values[index]))
      .map(line=>y(line.values[index])));
    onPoint(index,x(index),width,markerBottom);
  }
  function clearHighlight() {
    if (pinSelected) {
      highlight(initialPoint,false);
      return;
    }
    cancelMotion();
    highlighted=undefined;
    paint();
    onPoint(null);
  }
  function pointAt(event) {
    const offset = event.clientX - canvas.getBoundingClientRect().left - padding.left;
    highlight(Math.round(offset / plotWidth*(labels.length-1)));
  }
  canvas.onpointermove = pointAt;
  canvas.onclick = pointAt;
  canvas.onpointerleave = clearHighlight;
  canvas.onfocus = () => highlight(index);
  canvas.onblur = clearHighlight;
  canvas.onkeydown = event => {
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    highlight(event.key==="Home"?0:event.key==="End"?labels.length-1:index+(event.key==="ArrowLeft"?-1:1));
  };
  if (pinSelected) highlight(initialPoint,false);
  else paint();
  return cancelMotion;
}
