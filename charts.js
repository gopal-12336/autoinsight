let activeCharts = [];

const PALETTE = [
  "#2b6cb0", "#1b365d", "#38a169", "#dd6b20",
  "#805ad5", "#d53f8c", "#319795", "#e53e3e"
];

function destroyAllCharts() {
  activeCharts.forEach(ch => ch.destroy());
  activeCharts = [];
}

function renderAllCharts(analysis, rows) {
  destroyAllCharts();
  const grid = document.getElementById("chartsGrid");
  grid.innerHTML = "";

  const labelCol = analysis.columns.find(c => c.type === "CATEGORICAL");

  analysis.columns.forEach((col, idx) => {
    if (col.type === "CATEGORICAL" && col.categories.length > 0) {
      const chartType = col.categories.length <= 6 ? "doughnut" : "bar";
      createChartCard(
        grid,
        `chart_cat_${idx}`,
        `${col.colName} Distribution (${chartType.toUpperCase()})`,
        chartType,
        col.categories.map(c => c.label),
        col.categories.map(c => c.count),
        col.colName
      );
    }

    if (col.type === "NUMERIC" && col.stats) {
      const xLabels = labelCol
        ? rows.map((r, i) => r[labelCol.colName] || `Row ${i + 1}`)
        : rows.map((_, i) => `Row ${i + 1}`);
      const yValues = rows.map(r => Number(cleanNumericString(r[col.colName])) || 0);
      const chartType = rows.length >= 4 ? "line" : "bar";

      createChartCard(
        grid,
        `chart_num_${idx}`,
        `${col.colName} Trend (${chartType.toUpperCase()})`,
        chartType,
        xLabels,
        yValues,
        col.colName
      );
    }
  });
}

function createChartCard(container, canvasId, title, type, labels, data, datasetLabel) {
  const card = document.createElement("div");
  card.className = "chart-card";
  card.innerHTML = `<h4>${escapeHtml(title)}</h4><canvas id="${canvasId}"></canvas>`;
  container.appendChild(card);

  const ctx = document.getElementById(canvasId).getContext("2d");
  const isCircular = type === "pie" || type === "doughnut";

  const chart = new Chart(ctx, {
    type,
    data: {
      labels,
      datasets: [{
        label: datasetLabel,
        data,
        backgroundColor: isCircular ? PALETTE : "rgba(43, 108, 176, 0.25)",
        borderColor: isCircular ? "#ffffff" : "#2b6cb0",
        borderWidth: 2,
        tension: 0.3,
        fill: type === "line"
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: "bottom" } }
    }
  });

  activeCharts.push(chart);
}
