const service = require('../services/dashboardService');

const send = (method) => (req, res) => res.json({ data: service[method](req.valid.query) });

module.exports = {
  summary: send('summary'),
  topProducts: send('topProducts'),
  category: send('category'),
  demandTrend: send('demandTrend'),
};
