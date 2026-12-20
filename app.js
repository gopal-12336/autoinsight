let headers = ["Month", "Category", "Units Sold", "Revenue (INR)"];
let tableRows = [
  ["July 2026", "Electronics", "42", "126000"],
  ["August 2026", "Electronics", "55", "165000"],
  ["September 2026", "Apparel", "80", "96000"],
  ["October 2026", "Groceries", "140", "70000"],
  ["November 2026", "Electronics", "68", "204000"]
];

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showError(msg) {
  const el = document.getElementById("errorBanner");
  el.textContent = msg;
  el.classList.remove("hidden");
}

function clearError() {
  document.getElementById("errorBanner").classList.add("hidden");
}

function renderEditableTable() {
  const thead = document.querySelector("#dataInputTable thead");
  const tbody = document.querySelector("#dataInputTable tbody");

  thead.innerHTML = `<tr>${headers.map((h, i) => `<th><input type="text" data-h="${i}" value="${escapeHtml(h)}" /></th>`).join("")}<th>Action</th></tr>`;

  tbody.innerHTML = tableRows.map((row, rIdx) => `
    <tr>
      ${headers.map((_, cIdx) => `<td><input type="text" data-r="${rIdx}" data-c="${cIdx}" value="${escapeHtml(row[cIdx] ?? "")}" /></td>`).join("")}
      <td style="text-align:center;"><button type="button" class="row-del-btn" data-del="${rIdx}" title="Delete Row">✕</button></td>
    </tr>
  `).join("");

  thead.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("input", e => { headers[Number(e.target.dataset.h)] = e.target.value; });
  });

  tbody.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("input", e => {
      tableRows[Number(e.target.dataset.r)][Number(e.target.dataset.c)] = e.target.value;
    });
  });

  tbody.querySelectorAll(".row-del-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      tableRows.splice(Number(e.target.dataset.del), 1);
      renderEditableTable();
    });
  });
}

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) throw new Error("CSV must have a header row and at least 1 data row.");
  const splitLine = line => line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.replace(/^"|"$/g, "").trim());
  return {
    headers: splitLine(lines[0]),
    rows: lines.slice(1).map(splitLine)
  };
}

function generateReport() {
  clearError();
  const title = document.getElementById("reportTitle").value.trim();
  const org = document.getElementById("organization").value.trim();
  const author = document.getElementById("authorName").value.trim();
  const category = document.getElementById("reportCategory").value;

  if (!title || !author) {
    return showError("Please enter both Report Title and Prepared By (Name).");
  }
  if (headers.length === 0 || tableRows.length === 0) {
    return showError("Please add at least one column and one data row.");
  }

  const cleanHeaders = headers.map((h, i) => h.trim() || `Column_${i + 1}`);
  const objects = tableRows.map(r => {
    const obj = {};
    cleanHeaders.forEach((h, i) => { obj[h] = r[i] ?? ""; });
    return obj;
  });

  const analysis = analyzeDataset(cleanHeaders, objects);

  document.getElementById("outCategory").textContent = category;
  document.getElementById("outTitle").textContent = title;
  document.getElementById("outOrg").textContent = org || "Independent Analysis";
  document.getElementById("outAuthor").textContent = author;
  document.getElementById("outDate").textContent = new Date().toLocaleDateString("en-IN");
  document.getElementById("outTotalRows").textContent = analysis.totalRows;

  // Overview KPIs
  const numericCols = analysis.columns.filter(c => c.type === "NUMERIC" && c.stats);
  const kpiWrap = document.getElementById("overviewKpis");
  kpiWrap.innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Total Records</div><div class="kpi-value">${analysis.totalRows}</div></div>
    <div class="kpi-card"><div class="kpi-label">Total Columns</div><div class="kpi-value">${analysis.totalCols}</div></div>
    <div class="kpi-card"><div class="kpi-label">Numeric Fields</div><div class="kpi-value">${numericCols.length}</div></div>
    ${numericCols[0] ? `<div class="kpi-card"><div class="kpi-label">Avg (${escapeHtml(numericCols[0].colName)})</div><div class="kpi-value">${numericCols[0].stats.mean.toLocaleString()}</div></div>` : ""}
  `;

  // Narrative Summary
  document.getElementById("narrativeList").innerHTML =
    analysis.narratives.map(n => `<li>${escapeHtml(n)}</li>`).join("");

  // Stats Table
  document.querySelector("#statsSummaryTable tbody").innerHTML = analysis.columns.map(c => {
    const s = c.stats;
    return `
      <tr>
        <td><strong>${escapeHtml(c.colName)}</strong></td>
        <td>${c.type}</td>
        <td>${c.validCount}</td>
        <td>${c.missingCount}</td>
        <td>${s ? s.sum.toLocaleString() : "—"}</td>
        <td>${s ? s.mean.toLocaleString() : "—"}</td>
        <td>${s ? s.median.toLocaleString() : "—"}</td>
        <td>${s ? s.min.toLocaleString() : "—"}</td>
        <td>${s ? s.max.toLocaleString() : "—"}</td>
        <td>${s ? s.stdDev.toLocaleString() : "—"}</td>
        <td>${s ? s.outlierCount : "—"}</td>
      </tr>
    `;
  }).join("");

  // Categorical Tables
  const catCols = analysis.columns.filter(c => c.type === "CATEGORICAL" && c.categories.length > 0);
  const catCard = document.getElementById("categoricalCard");
  if (catCols.length === 0) {
    catCard.classList.add("hidden");
  } else {
    catCard.classList.remove("hidden");
    document.getElementById("categoricalGrid").innerHTML = catCols.map(c => `
      <div>
        <h4 style="color:#1b365d;margin-bottom:6px;">${escapeHtml(c.colName)}</h4>
        <table class="data-table">
          <thead><tr><th>Value</th><th>Count</th><th>Share (%)</th></tr></thead>
          <tbody>
            ${c.categories.map(item => `<tr><td>${escapeHtml(item.label)}</td><td>${item.count}</td><td>${item.percentage}%</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    `).join("");
  }

  renderAllCharts(analysis, objects);

  document.getElementById("reportSection").classList.remove("hidden");
  document.getElementById("printReportBtn").disabled = false;
  document.getElementById("reportSection").scrollIntoView({ behavior: "smooth" });
}

document.addEventListener("DOMContentLoaded", () => {
  renderEditableTable();

  document.getElementById("addColBtn").addEventListener("click", () => {
    headers.push(`Column ${headers.length + 1}`);
    tableRows.forEach(r => r.push(""));
    renderEditableTable();
  });

  document.getElementById("addRowBtn").addEventListener("click", () => {
    tableRows.push(headers.map(() => ""));
    renderEditableTable();
  });

  document.getElementById("clearDataBtn").addEventListener("click", () => {
    tableRows = [headers.map(() => "")];
    renderEditableTable();
    document.getElementById("reportSection").classList.add("hidden");
    document.getElementById("printReportBtn").disabled = true;
  });

  document.getElementById("loadSampleBtn").addEventListener("click", () => {
    headers = ["Month", "Category", "Units Sold", "Revenue (INR)"];
    tableRows = [
      ["July 2026", "Electronics", "42", "126000"],
      ["August 2026", "Electronics", "55", "165000"],
      ["September 2026", "Apparel", "80", "96000"],
      ["October 2026", "Groceries", "140", "70000"],
      ["November 2026", "Electronics", "68", "204000"]
    ];
    renderEditableTable();
    generateReport();
  });

  document.getElementById("csvFileInput").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = parseCSV(ev.target.result);
        headers = parsed.headers;
        tableRows = parsed.rows;
        renderEditableTable();
        clearError();
      } catch (err) {
        showError(err.message);
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("analyzeBtn").addEventListener("click", generateReport);
  document.getElementById("printReportBtn").addEventListener("click", () => window.print());
});
