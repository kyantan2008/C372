const connection = require('../config/db');

function getActiveServices(callback) {
  const sql = `
    SELECT MIN(id) AS id, name, price
    FROM services
    WHERE is_active = 1
    GROUP BY name, price
    ORDER BY name
  `;
  connection.query(sql, callback);
}

module.exports = { getActiveServices };
