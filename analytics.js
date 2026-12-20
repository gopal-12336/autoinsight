function cleanNumericString(val) {
  return String(val ?? "").replace(/[₹$,%\s,]/g, "").trim();
}

function detectColumnType(values) {
  const nonEmpty = values.filter(v => String(v ?? "").trim() !== "");
  if (nonEmpty.length === 0) return "EMPTY";
  let numericHits = 0;
  nonEmpty.forEach(v => {
    const cleaned = cleanNumericString(v);
    if (cleaned !== "" && Number.isFinite(Number(cleaned))) numericHits++;
  });
  return numericHits / nonEmpty.length >= 0.8 ? "NUMERIC" : "CATEGORICAL";
}

function getPercentile(sorted, p) {
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function computeNumericStats(values) {
  const nums = values
    .map(v => Number(cleanNumericString(v)))
    .filter(n => Number.isFinite(n));
  if (!nums.length) return null;

  const sorted = [...nums].sort((a, b) => a - b);
  const count = nums.length;
  const sum = nums.reduce((a, b) => a + b, 0);
  const mean = sum / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / count;
  const stdDev = Math.sqrt(variance);

  const q1 = getPercentile(sorted, 0.25);
  const q3 = getPercentile(sorted, 0.75);
  const iqr = q3 - q1;
  const lower = q1 - 1.5 * iqr;
  const upper = q3 + 1.5 * iqr;
  const outliers = nums.filter(n => n < lower || n > upper);

  return {
    count,
    sum: Number(sum.toFixed(2)),
    mean: Number(mean.toFixed(2)),
    median: Number(median.toFixed(2)),
    min: sorted[0],
    max: sorted[count - 1],
    range: Number((sorted[count - 1] - sorted[0]).toFixed(2)),
    stdDev: Number(stdDev.toFixed(2)),
    outlierCount: outliers.length
  };
}

function computeCategoryStats(values) {
  const counts = {};
  let validTotal = 0;
  values.forEach(v => {
    const key = String(v ?? "").trim();
    if (!key) return;
    counts[key] = (counts[key] || 0) + 1;
    validTotal++;
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      percentage: validTotal ? Number(((count / validTotal) * 100).toFixed(1)) : 0
    }));
}

function analyzeDataset(headers, rows) {
  const columns = headers.map(colName => {
    const colValues = rows.map(r => r[colName]);
    const missingCount = colValues.filter(v => String(v ?? "").trim() === "").length;
    const type = detectColumnType(colValues);

    if (type === "NUMERIC") {
      const stats = computeNumericStats(colValues);
      return { colName, type, validCount: stats ? stats.count : 0, missingCount, stats, categories: [] };
    }
    const categories = computeCategoryStats(colValues);
    const validCount = categories.reduce((a, c) => a + c.count, 0);
    return { colName, type, validCount, missingCount, stats: null, categories };
  });

  const narratives = [];
  narratives.push(`A total of ${rows.length} record(s) across ${headers.length} column(s) were validated and analyzed automatically.`);

  columns.forEach(col => {
    if (col.type === "NUMERIC" && col.stats) {
      narratives.push(
        `For "${col.colName}", the cumulative total is ${col.stats.sum.toLocaleString()}, average (mean) is ${col.stats.mean.toLocaleString()}, median is ${col.stats.median.toLocaleString()}, ranging from ${col.stats.min.toLocaleString()} to ${col.stats.max.toLocaleString()} (Std Dev: ${col.stats.stdDev.toLocaleString()}).`
      );
      if (col.stats.outlierCount > 0) {
        narratives.push(`Alert: ${col.stats.outlierCount} potential outlier value(s) detected in "${col.colName}" using the IQR method.`);
      }
    } else if (col.type === "CATEGORICAL" && col.categories.length > 0) {
      const top = col.categories[0];
      narratives.push(
        `In "${col.colName}", "${top.label}" is the dominant category with ${top.count} entries (${top.percentage}% of valid data).`
      );
    }
  });

  return { totalRows: rows.length, totalCols: headers.length, columns, narratives };
}
