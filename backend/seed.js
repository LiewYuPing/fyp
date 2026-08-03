/**
 * Fetches real EV charging stations in Malaysia from Open Charge Map
 * and seeds them into MongoDB.
 *
 * Run once (on mobile hotspot):
 *   MONGO_URI="..." OCM_API_KEY="..." node seed.js
 *
 * Get a free API key at: https://openchargemap.org/site/develop/api
 */
const mongoose = require('mongoose');
const https = require('https');
const Station = require('./models/Station');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smarttripplanner';
const OCM_API_KEY = process.env.OCM_API_KEY || 'YOUR_OPEN_CHARGE_MAP_API_KEY';

function fetchStations() {
  return new Promise((resolve, reject) => {
    const url =
      `https://api.openchargemap.io/v3/poi/?output=json&countrycode=MY` +
      `&maxresults=500&compact=true&verbose=false&key=${OCM_API_KEY}`;

    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error('Failed to parse Open Charge Map response'));
        }
      });
    }).on('error', reject);
  });
}

function mapToStation(ocm) {
  const addr = ocm.AddressInfo;
  const connections = ocm.Connections || [];

  const connectorTypes = [...new Set(
    connections.map((c) => c.ConnectionType?.Title).filter(Boolean)
  )];

  const maxPowerKw = Math.max(0, ...connections.map((c) => c.PowerKW || 0));

  return {
    name: addr.Title,
    operator: ocm.OperatorInfo?.Title || 'Unknown',
    address: [addr.AddressLine1, addr.Town, addr.StateOrProvince]
      .filter(Boolean).join(', '),
    latitude: addr.Latitude,
    longitude: addr.Longitude,
    connectorTypes: connectorTypes.length > 0 ? connectorTypes : ['Unknown'],
    maxPowerKw,
    isAvailable: ocm.StatusType?.IsOperational ?? true,
  };
}

async function seed() {
  if (OCM_API_KEY === 'YOUR_OPEN_CHARGE_MAP_API_KEY') {
    console.error('❌ Set your OCM_API_KEY first.');
    console.error('   Get one free at: https://openchargemap.org/site/develop/api');
    process.exit(1);
  }

  console.log('📡 Fetching stations from Open Charge Map...');
  const raw = await fetchStations();

  const valid = raw.filter(
    (s) => s.AddressInfo?.Latitude && s.AddressInfo?.Longitude
  );
  const mapped = valid.map(mapToStation);

  console.log(`📍 Found ${mapped.length} stations in Malaysia`);

  await mongoose.connect(MONGO_URI);
  await Station.deleteMany({});
  await Station.insertMany(mapped);

  console.log(`✅ Seeded ${mapped.length} charging stations into MongoDB.`);
  mongoose.disconnect();
}

seed().catch((err) => { console.error(err); process.exit(1); });
