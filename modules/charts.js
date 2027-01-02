/* Flat SVG TGPA Trend Chart & Grade Distribution Bar (Public Sans, zero accent misuse) */
export function renderTrendChart(wrap, termResults, chartGoal) {
  if (!wrap) return;
  const valid = termResults.filter((t) => t.valid);

  if (valid.length < 2) {
    wrap.innerHTML = "";
    return;
  }

  const W = 560;
  const H = 160;
  const padL = 34;
  const padR = 58;
  const padT = 24;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const yFor = (val) => padT + innerH * (1 - Math.min(10, Math.max(0, val)) / 10);
  const xFor = (idx) => padL + (innerW * idx) / (valid.length - 1);

  const pts = valid.map((t, i) => ({
    x: xFor(i),
    y: yFor(t.tgpa),
    val: t.tgpa,
    label: t.label || `Term ${t.index}`,
    shortLabel: t.shortLabel || `T${t.index}`,
    credits: t.credits ?? 0,
  }));
  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const goalY = Number(yFor(chartGoal).toFixed(1));

  const gridLines = [0, 5, 10]
    .map((v) => {
      const y = yFor(v).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-width="1" />
              <text x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" fill="var(--ink-muted)" font-size="10.5" font-family="Public Sans, sans-serif">${v}</text>`;
    })
    .join("");

  const dots = pts
    .map(
      (p) =>
        `<circle class="trend-dot" data-label="${String(p.label).replace(/"/g, "&quot;")}" data-tgpa="${p.val.toFixed(2)}" data-cr="${p.credits}" data-px="${((p.x / W) * 100).toFixed(2)}" data-py="${((p.y / H) * 100).toFixed(2)}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.2"></circle>
         <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10.5" font-weight="700" font-family="Public Sans, sans-serif">${p.val.toFixed(2)}</text>
         <text x="${p.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="var(--ink-muted)" font-size="10.5" font-family="Public Sans, sans-serif">${String(p.shortLabel).replace(/</g, "&lt;")}</text>`
    )
    .join("");

  wrap.innerHTML = `<div class="trend-wrap-rel">
    <div class="chart-tooltip hidden" id="trend-tooltip"></div>
    <svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Term-by-term TGPA trend">
      ${gridLines}
      <line x1="${padL}" y1="${goalY}" x2="${W - padR}" y2="${goalY}" stroke="var(--border-input)" stroke-width="1.2" stroke-dasharray="4 4" />
      <rect x="${W - padR + 5}" y="${goalY - 8}" width="48" height="16" rx="4" fill="var(--surface-subtle)" stroke="var(--border)" stroke-width="1" />
      <text x="${W - padR + 29}" y="${goalY + 3.5}" text-anchor="middle" fill="var(--ink-muted)" font-size="9.5" font-weight="600" font-family="Public Sans, sans-serif">G ${chartGoal.toFixed(1)}</text>
      <path d="${linePath}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />
      ${dots}
    </svg>
  </div>`;

  const tip = wrap.querySelector("#trend-tooltip");
  wrap.querySelectorAll(".trend-dot").forEach((dot) => {
    dot.addEventListener("pointerenter", () => {
      tip.textContent = `${dot.dataset.label} · ${dot.dataset.tgpa} TGPA · ${dot.dataset.cr} cr`;
      tip.style.left = `${dot.dataset.px}%`;
      tip.style.top = `${dot.dataset.py}%`;
      tip.classList.remove("hidden");
    });
    dot.addEventListener("pointerleave", () => tip.classList.add("hidden"));
  });
}

export function renderGradeDistribution(wrap, dist, gradeMeta) {
  if (!wrap) return;
  const entries = gradeMeta.filter((g) => (dist[g.grade] || 0) > 0);
  const total = entries.reduce((sum, g) => sum + dist[g.grade], 0);
  if (!total) {
    wrap.innerHTML = "";
    return;
  }

  const colorFor = (pts, grade) => {
    if (grade === "E" || grade === "F" || grade === "G") return "var(--bad)";
    if (grade === "M" || grade === "I") return "var(--warn)";
    if (pts >= 9) return "var(--ok)";
    if (pts >= 7) return "var(--ink)";
    if (pts >= 5) return "var(--ink-muted)";
    return "var(--border-input)";
  };

  const bar = entries
    .map((g) => {
      const pct = ((dist[g.grade] / total) * 100).toFixed(1);
      const col = colorFor(g.points, g.grade);
      return `<div class="dist-seg" style="width:${pct}%;background:${col}" title="${g.grade} (${g.desc}): ${dist[g.grade]} cr (${pct}%)"></div>`;
    })
    .join("");
  const legend = entries
    .map((g) => {
      const col = colorFor(g.points, g.grade);
      return `<span><i class="dist-dot" style="background:${col}"></i><strong>${g.grade}</strong> ${dist[g.grade]}cr</span>`;
    })
    .join("");
  wrap.innerHTML = `<div class="dist-bar">${bar}</div><div class="dist-legend">${legend}</div>`;
}
