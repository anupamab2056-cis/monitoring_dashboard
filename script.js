/* ============================================================
   NEXUS MONITOR — script.js
   Features: live cards, filter, popup alerts, dual charts
   ============================================================ */

const data = [
  { name: "VM-1",        type: "VM",        region: "us-east-1" },
  { name: "VM-2",        type: "VM",        region: "eu-west-2" },
  { name: "Container-1", type: "Container", region: "ap-south-1" },
  { name: "Container-2", type: "Container", region: "us-west-2" },
];

// ── State ──
let activeTypeFilter   = "all";
let activeStatusFilter = "all";
let liveEnabled        = true;
let liveInterval       = null;
let lastMetrics        = {};     // track prev values to avoid duplicate alerts

// ── Chart history ──
const HISTORY_LEN = 12;
let cpuHistory = Array.from({ length: HISTORY_LEN }, () => Math.floor(Math.random() * 40 + 20));
let memHistory = Array.from({ length: HISTORY_LEN }, () => Math.floor(Math.random() * 40 + 25));

const timeLabels = () => {
  const now = new Date();
  return Array.from({ length: HISTORY_LEN }, (_, i) => {
    const d = new Date(now - (HISTORY_LEN - 1 - i) * 2000);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });
};

// ── Colour helpers ──
function metricClass(val) {
  if (val > 85) return "danger";
  if (val > 65) return "warn";
  return "ok";
}

function fillClass(val) {
  if (val > 85) return "fill-danger";
  if (val > 65) return "fill-warn";
  return "fill-ok";
}

function badgeClass(status) {
  if (status === "High Load") return "badge-danger";
  if (status === "Warning")   return "badge-warn";
  return "badge-ok";
}

// ── Render cards ──
function render() {
  const grid = document.getElementById("dashboard");
  if (!grid) return;

  // Build metrics for all nodes
  const allMetrics = data.map(item => ({
    ...item,
    cpu:    Math.floor(Math.random() * 100),
    memory: Math.floor(Math.random() * 100),
  }));

  // Stats
  const total   = allMetrics.length;
  const alerts  = allMetrics.filter(m => m.cpu > 85 || m.memory > 85).length;
  const healthy = total - alerts;
  const avgCpu  = Math.round(allMetrics.reduce((s, m) => s + m.cpu, 0) / total);
  const avgMem  = Math.round(allMetrics.reduce((s, m) => s + m.memory, 0) / total);

  document.getElementById("totalCount").textContent  = total;
  document.getElementById("healthyCount").textContent = healthy;
  document.getElementById("alertCount").textContent   = alerts;
  document.getElementById("avgCpu").textContent       = avgCpu + "%";
  document.getElementById("avgMem").textContent       = avgMem + "%";

  // Filtered set
  const filtered = allMetrics.filter(m => {
    const status = (m.cpu > 85 || m.memory > 85) ? "High Load" : "Running";
    const typeOk   = activeTypeFilter   === "all" || m.type   === activeTypeFilter;
    const statusOk = activeStatusFilter === "all" || status   === activeStatusFilter;
    return typeOk && statusOk;
  });

  document.getElementById("visibleCount").textContent = `${filtered.length} / ${total}`;

  grid.innerHTML = "";

  filtered.forEach((m, idx) => {
    const status = (m.cpu > 85 || m.memory > 85) ? "High Load" : "Running";
    const isDanger = status === "High Load";

    // Popup alerts for newly high CPU
    const prevCpu = lastMetrics[m.name]?.cpu ?? 0;
    if (m.cpu > 90 && prevCpu <= 90) {
      showAlert("danger", "🚨 CPU Critical", `${m.name} CPU hit ${m.cpu}% — immediate attention required.`, 7000);
    } else if (m.cpu > 80 && prevCpu <= 80) {
      showAlert("warn", "⚠️ High CPU", `${m.name} CPU at ${m.cpu}% — approaching threshold.`, 5000);
    }
    if (m.memory > 88 && (lastMetrics[m.name]?.memory ?? 0) <= 88) {
      showAlert("danger", "🧠 Memory Pressure", `${m.name} memory at ${m.memory}%.`, 6000);
    }

    lastMetrics[m.name] = { cpu: m.cpu, memory: m.memory };

    const card = document.createElement("div");
    card.className = `card${isDanger ? " danger-card" : ""}`;
    card.style.animationDelay = `${idx * 0.05}s`;

    card.innerHTML = `
      <div class="card-top">
        <div>
          <div class="card-name">${m.name}</div>
          <div class="card-type">${m.type.toUpperCase()} · ${m.region}</div>
        </div>
        <div class="card-badge ${badgeClass(status)}">${status}</div>
      </div>
      <div class="card-metrics">
        <div class="metric-row">
          <div class="metric-hd">
            <span class="metric-name">CPU</span>
            <span class="metric-val ${metricClass(m.cpu)}">${m.cpu}%</span>
          </div>
          <div class="metric-bar">
            <div class="metric-fill ${fillClass(m.cpu)}" style="width:${m.cpu}%"></div>
          </div>
        </div>
        <div class="metric-row">
          <div class="metric-hd">
            <span class="metric-name">MEMORY</span>
            <span class="metric-val ${metricClass(m.memory)}">${m.memory}%</span>
          </div>
          <div class="metric-bar">
            <div class="metric-fill ${fillClass(m.memory)}" style="width:${m.memory}%"></div>
          </div>
        </div>
      </div>
    `;

    grid.appendChild(card);
  });

  // Show empty state
  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:40px 20px;font-family:var(--ff-mono);font-size:12px;color:var(--txt-3);">
        No nodes match the current filters.
      </div>`;
  }
}

// ══════════════════════════════════════
//   POPUP ALERTS
// ══════════════════════════════════════
function showAlert(type, title, msg, duration = 5000) {
  const stack = document.getElementById("alert-stack");
  if (!stack) return;

  const el = document.createElement("div");
  el.className = `popup-alert alert-${type}`;

  const icons = { danger: "🚨", warn: "⚠️", ok: "✅" };
  const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  el.innerHTML = `
    <div class="alert-icon">${icons[type] ?? "ℹ️"}</div>
    <div class="alert-body">
      <div class="alert-title">${title}</div>
      <div class="alert-msg">${msg}</div>
      <div class="alert-time">${now}</div>
    </div>
    <button class="alert-close" title="Dismiss">×</button>
    <div class="alert-progress" style="animation-duration:${duration}ms"></div>
  `;

  stack.appendChild(el);

  const dismiss = () => {
    if (el.classList.contains("dismissing")) return;
    el.classList.add("dismissing");
    setTimeout(() => el.remove(), 320);
  };

  el.querySelector(".alert-close").addEventListener("click", dismiss);
  setTimeout(dismiss, duration);
}

// ══════════════════════════════════════
//   CHARTS
// ══════════════════════════════════════
const chartDefaults = {
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: "index", intersect: false },
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#0b1222",
      borderColor: "rgba(56,189,248,0.2)",
      borderWidth: 1,
      titleColor: "#38bdf8",
      bodyColor: "#6b87a8",
      titleFont: { family: "'Space Mono'" },
      bodyFont: { family: "'Space Mono'" },
      padding: 10,
    }
  },
  scales: {
    x: {
      ticks: { color: "#2e4a6a", font: { family: "'Space Mono'", size: 9 }, maxTicksLimit: 4 },
      grid: { color: "rgba(56,189,248,0.05)" },
      border: { color: "rgba(56,189,248,0.07)" },
    },
    y: {
      ticks: { color: "#2e4a6a", font: { family: "'Space Mono'", size: 9 } },
      grid: { color: "rgba(56,189,248,0.05)" },
      border: { color: "rgba(56,189,248,0.07)" },
      beginAtZero: true,
      max: 100,
    }
  },
  animation: { duration: 400 },
};

let chartCpu, chartMem;

function initCharts() {
  const ctxCpu = document.getElementById("chartCpu");
  const ctxMem = document.getElementById("chartMem");
  if (!ctxCpu || !ctxMem) return;

  const labels = timeLabels();

  chartCpu = new Chart(ctxCpu, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "CPU %",
        data: [...cpuHistory],
        tension: 0.4,
        borderWidth: 2,
        borderColor: "#38bdf8",
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: "#38bdf8",
        fill: true,
        backgroundColor: (ctx) => {
          const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 160);
          gradient.addColorStop(0, "rgba(56,189,248,0.18)");
          gradient.addColorStop(1, "rgba(56,189,248,0)");
          return gradient;
        }
      }]
    },
    options: chartDefaults,
  });

  chartMem = new Chart(ctxMem, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Memory %",
        data: [...memHistory],
        tension: 0.4,
        borderWidth: 2,
        borderColor: "#10b981",
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: "#10b981",
        fill: true,
        backgroundColor: (ctx) => {
          const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 160);
          gradient.addColorStop(0, "rgba(16,185,129,0.18)");
          gradient.addColorStop(1, "rgba(16,185,129,0)");
          return gradient;
        }
      }]
    },
    options: {
      ...chartDefaults,
      scales: {
        ...chartDefaults.scales,
        y: { ...chartDefaults.scales.y },
        x: { ...chartDefaults.scales.x }
      }
    },
  });
}

function updateCharts() {
  const newCpu = Math.floor(Math.random() * 100);
  const newMem = Math.floor(Math.random() * 100);

  cpuHistory.push(newCpu);
  cpuHistory.shift();
  memHistory.push(newMem);
  memHistory.shift();

  const labels = timeLabels();

  if (chartCpu) {
    chartCpu.data.labels = labels;
    chartCpu.data.datasets[0].data = [...cpuHistory];
    chartCpu.update("none");
  }

  if (chartMem) {
    chartMem.data.labels = labels;
    chartMem.data.datasets[0].data = [...memHistory];
    chartMem.update("none");
  }
}

// ══════════════════════════════════════
//   LIVE CLOCK
// ══════════════════════════════════════
function startClock() {
  const el = document.getElementById("liveClock");
  if (!el) return;
  setInterval(() => {
    el.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }, 1000);
}

// ══════════════════════════════════════
//   FILTERS
// ══════════════════════════════════════
document.getElementById("typeFilter")?.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#typeFilter .filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeTypeFilter = btn.dataset.filter;
    render();
  });
});

document.getElementById("statusFilter")?.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#statusFilter .filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeStatusFilter = btn.dataset.status;
    render();
  });
});

// ── Live toggle ──
const liveToggle = document.getElementById("liveToggle");
const liveLabel  = document.getElementById("liveLabel");

liveToggle?.addEventListener("change", () => {
  liveEnabled = liveToggle.checked;
  liveLabel.textContent = liveEnabled ? "ON — 2s" : "Paused";
  if (liveEnabled) {
    startLive();
  } else {
    clearInterval(liveInterval);
    liveInterval = null;
  }
});

// ── Refresh button ──
document.getElementById("refreshBtn")?.addEventListener("click", () => {
  const btn = document.getElementById("refreshBtn");
  btn.classList.add("spinning");
  setTimeout(() => btn.classList.remove("spinning"), 650);
  render();
  updateCharts();
  showAlert("ok", "✅ Refreshed", "Dashboard data manually refreshed.", 2500);
});

// ── Sidebar collapse ──
document.getElementById("sidebarToggle")?.addEventListener("click", () => {
  document.getElementById("sidebar")?.classList.toggle("collapsed");
});

// ══════════════════════════════════════
//   LIVE POLLING
// ══════════════════════════════════════
function startLive() {
  if (liveInterval) clearInterval(liveInterval);
  liveInterval = setInterval(() => {
    render();
    updateCharts();
  }, 2000);
}

// ══════════════════════════════════════
//   BOOT
// ══════════════════════════════════════
initCharts();
render();
startClock();
startLive();

// Welcome toast
setTimeout(() => {
  showAlert("ok", "✅ Connected", "Monitoring stream active — 4 nodes online.", 4000);
}, 800);