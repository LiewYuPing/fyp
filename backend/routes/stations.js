const express = require('express');
const router = express.Router();
const Station = require('../models/Station');

// GET all stations
router.get('/', async (req, res) => {
  try {
    const stations = await Station.find();
    res.json(stations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET stations within a bounding box around a coordinate (radius in km)
router.get('/nearby', async (req, res) => {
  const { lat, lng, radius = 50 } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'lat and lng are required' });

  try {
    const deg = radius / 111;
    const stations = await Station.find({
      latitude:  { $gte: parseFloat(lat) - deg, $lte: parseFloat(lat) + deg },
      longitude: { $gte: parseFloat(lng) - deg, $lte: parseFloat(lng) + deg },
    });
    res.json(stations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create a station
router.post('/', async (req, res) => {
  try {
    const station = new Station(req.body);
    await station.save();
    res.status(201).json(station);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
