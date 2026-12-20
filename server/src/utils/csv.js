/**
 * Minimal RFC 4180 CSV builder with spreadsheet formula-injection protection.
 * columns: [{ key: 'field' | (row) => value, label: 'Header' }]
 */
function escapeCell(value) {
  if (value === null || value === undefined) return '';
  let str = value instanceof Date ? value.toISOString() : String(value);
  // Prevent CSV injection in Excel / Sheets
  if (/^[=+\-@\t\r]/.test(str) && !/^-?\d+(\.\d+)?$/.test(str)) str = `'${str}`;
  if (/[",\n\r]/.test(str)) str = `"${str.replace(/"/g, '""')}"`;
  return str;
}

function toCSV(rows, columns) {
  const header = columns.map((c) => escapeCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((c) => escapeCell(typeof c.key === 'function' ? c.key(row) : row[c.key]))
      .join(',')
  );
  return [header, ...lines].join('\r\n');
}

module.exports = { toCSV, escapeCell };
