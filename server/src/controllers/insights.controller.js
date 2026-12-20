const asyncHandler = require('../utils/asyncHandler');
const { getDashboard } = require('../services/dashboardService');
const reportService = require('../services/reportService');

const dashboard = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getDashboard() });
});

const reportSummary = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await reportService.summary(req.query) });
});

const reportExport = asyncHandler(async (req, res) => {
  const { filename, csv } = await reportService.exportCSV(req.query.type || 'summary', req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(`\uFEFF${csv}`); // BOM so Excel opens UTF-8 (₹) correctly
});

module.exports = { dashboard, reportSummary, reportExport };
