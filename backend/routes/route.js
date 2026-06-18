const express = require('express');
const router = express.Router();

// Haversine formula — straight-line distance between two GPS coordinates (km)
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * POST /api/route/distance
 * Body: { fromLat, fromLng, toLat, toLng }
 * Returns: { straightLineKm, roadDistKm, durationMin }
 */
router.post('/distance', (req, res) => {
  const { fromLat, fromLng, toLat, toLng } = req.body;

  if ([fromLat, fromLng, toLat, toLng].some((v) => v == null || isNaN(v))) {
    return res.status(400).json({ error: 'fromLat, fromLng, toLat, toLng are all required numbers' });
  }

  const straightLine = haversineKm(
    parseFloat(fromLat), parseFloat(fromLng),
    parseFloat(toLat),   parseFloat(toLng)
  );

  // ×1.3 to approximate real road distance (roads are never perfectly straight)
  const roadDistKm  = parseFloat((straightLine * 1.3).toFixed(1));
  // Assume average city speed of 40 km/h
  const durationMin = Math.round((roadDistKm / 40) * 60);

  res.json({
    straightLineKm: parseFloat(straightLine.toFixed(1)),
    roadDistKm,
    durationMin,
  });
});

module.exports = router;
