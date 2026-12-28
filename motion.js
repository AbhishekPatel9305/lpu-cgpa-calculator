document.addEventListener("DOMContentLoaded", () => {
  // 1. Live top scroll progress bar
  const progressBar = document.getElementById("scroll-progress");
  const updateScroll = () => {
    if (!progressBar) return;
    const total = document.documentElement.scrollHeight - window.innerHeight;
    const pct = total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0;
    progressBar.style.width = `${pct.toFixed(1)}%`;
  };
  updateScroll();
  window.addEventListener("scroll", updateScroll, { passive: true });

  // 2. Cursor-following radial spotlights on signature cards
  document.querySelectorAll("[data-spotlight]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  });

  // 3. Reactive SVG radial gauge + result meter synced with script.js (zero edits to script.js!)
  const liveCgpaEl = document.getElementById("live-cgpa");
  const gaugeArc = document.getElementById("gauge-arc");
  const meterFill = document.getElementById("cgpa-meter-fill");
  const statusPill = document.getElementById("standing-pill");
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  if (gaugeArc) {
    gaugeArc.style.strokeDasharray = `${circumference}`;
    gaugeArc.style.strokeDashoffset = `${circumference}`;
  }

  const syncGauge = () => {
    const raw = (liveCgpaEl?.textContent || "").trim();
    const val = Number.parseFloat(raw);
    const valid = Number.isFinite(val) && val > 0;
    const clamped = valid ? Math.min(10, Math.max(0, val)) : 0;
    const ratio = clamped / 10;

    if (gaugeArc) {
      gaugeArc.style.strokeDashoffset = `${circumference * (1 - ratio)}`;
      if (!valid) gaugeArc.style.stroke = "#d6d2c8";
      else if (val >= 8.5) gaugeArc.style.stroke = "#059669";
      else if (val >= 7.0) gaugeArc.style.stroke = "#e55300";
      else if (val >= 5.0) gaugeArc.style.stroke = "#2563eb";
      else gaugeArc.style.stroke = "#be123c";
    }

    if (meterFill) {
      meterFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    }

    if (statusPill) {
      statusPill.classList.remove("is-great", "is-good", "is-low");
      if (!valid) {
        statusPill.textContent = "Awaiting marks";
      } else if (val >= 8.5) {
        statusPill.textContent = "Distinction";
        statusPill.classList.add("is-great");
      } else if (val >= 7.0) {
        statusPill.textContent = "First Class";
        statusPill.classList.add("is-good");
      } else if (val >= 5.0) {
        statusPill.textContent = "Good Standing";
      } else {
        statusPill.textContent = "Needs Focus";
        statusPill.classList.add("is-low");
      }
    }
  };

  if (liveCgpaEl) {
    const observer = new MutationObserver(syncGauge);
    observer.observe(liveCgpaEl, { childList: true, characterData: true, subtree: true });
    syncGauge();
  }
});
