/* SVG TGPA Trend Chart & Credit-Weighted Grade Distribution Bar */
export function renderTrendChart(wrap, termResults, chartGoal) {
  if (!wrap) return;
  const valid = termResults.filter((t) => t.valid);

  if (!valid.length) {
    wrap.innerHTML = `<div class="trend-empty">
      <svg class="ico ico-chart-line" aria-hidden="true"><use href="#ico-chart-line"></use></svg>
      <span>Enter marks to plot your term-by-term TGPA trend.</span>
      <button type="button" class="btn btn-xs" data-empty-sample="1">Load Sample</button>
    </div>`;
    wrap.querySelector("[data-empty-sample]")?.addEventListener("click", () => {
      document.getElementById("hero-demo-btn")?.click();
    });
    return;
  }

  const W = 520;
  const H = 152;
  const padL = 32;
  const padR = 56;
  const padT = 22;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const yFor = (val) => padT + innerH * (1 - Math.min(10, Math.max(0, val)) / 10);
  const xFor = (idx) => (valid.length === 1 ? padL + innerW / 2 : padL + (innerW * idx) / (valid.length - 1));

  const pts = valid.map((t, i) => ({ x: xFor(i), y: yFor(t.tgpa), val: t.tgpa, idx: t.index }));
  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath =
    valid.length > 1
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : "";
  const goalY = Number(yFor(chartGoal).toFixed(1));

  const gridLines = [0, 5, 10]
    .map((v) => {
      const y = yFor(v).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-width="1" />
              <text x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" fill="var(--ink-muted)" font-size="9.5" font-family="JetBrains Mono, monospace">${v}</text>`;
    })
    .join("");

  const dots = pts
    .map(
      (p) =>
        `<circle class="trend-dot" data-term="${p.idx}" data-tgpa="${p.val.toFixed(2)}" data-cr="${valid.find((v) => v.index === p.idx)?.credits ?? 0}" data-px="${((p.x / W) * 100).toFixed(2)}" data-py="${((p.y / H) * 100).toFixed(2)}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="var(--surface)" stroke="var(--accent-bright)" stroke-width="2.5"></circle>
         <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace">${p.val.toFixed(2)}</text>
         <text x="${p.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="var(--ink-muted)" font-size="10" font-family="Inter, sans-serif">T${p.idx}</text>`
    )
    .join("");

  wrap.innerHTML = `<div class="trend-wrap-rel">
    <div class="chart-tooltip hidden" id="trend-tooltip"></div>
    <svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Term-by-term TGPA trend">
      <defs>
        <linearGradient id="sgpaArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${gridLines}
      <line x1="${padL}" y1="${goalY}" x2="${W - padR}" y2="${goalY}" stroke="var(--emerald)" stroke-width="1.4" stroke-dasharray="4 4" />
      <rect x="${W - padR + 5}" y="${goalY - 8}" width="48" height="16" rx="4" fill="var(--emerald-soft)" stroke="var(--emerald-border)" stroke-width="1" />
      <text x="${W - padR + 29}" y="${goalY + 3.2}" text-anchor="middle" fill="var(--emerald)" font-size="8.8" font-weight="700" font-family="JetBrains Mono, monospace">G ${chartGoal.toFixed(1)}</text>
      ${areaPath ? `<path d="${areaPath}" fill="url(#sgpaArea)" />` : ""}
      ${valid.length > 1 ? `<path class="trend-line-draw" d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />` : ""}
      ${dots}
    </svg>
  </div>`;

  const tip = wrap.querySelector("#trend-tooltip");
  wrap.querySelectorAll(".trend-dot").forEach((dot) => {
    dot.addEventListener("pointerenter", () => {
      tip.textContent = `Term ${dot.dataset.term} · ${dot.dataset.tgpa} TGPA · ${dot.dataset.cr} cr`;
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
    wrap.innerHTML = `<div class="trend-empty">
      <svg class="ico ico-table" aria-hidden="true"><use href="#ico-table"></use></svg>
      <span>Detailed subject grades appear here as a credit-weighted breakdown bar.</span>
    </div>`;
    return;
  }
  const bar = entries
    .map((g) => {
      const pct = ((dist[g.grade] / total) * 100).toFixed(1);
      return `<div class="dist-seg" style="width:${pct}%;background:${g.color}" title="${g.grade} (${g.desc}): ${dist[g.grade]} cr (${pct}%)"></div>`;
    })
    .join("");
  const legend = entries
    .map(
      (g) =>
        `<span><i class="dist-dot" style="background:${g.color}"></i><strong>${g.grade}</strong> ${dist[g.grade]}cr</span>`
    )
    .join("");
  wrap.innerHTML = `<div class="dist-bar">${bar}</div><div class="dist-legend">${legend}</div>`;
}
