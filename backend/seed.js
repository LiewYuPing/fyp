/**
 * Run once to populate MongoDB with KL charging stations:
 *   node backend/seed.js
 */
const mongoose = require('mongoose');
const Station = require('./models/Station');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smarttripplanner';

const stations = [
  {
    name: 'Shell Recharge – Pavilion KL',
    operator: 'Shell',
    address: '168 Jalan Bukit Bintang, KL',
    latitude: 3.1488, longitude: 101.7131,
    connectorTypes: ['Type 2', 'CCS'], maxPowerKw: 50,
  },
  {
    name: 'ChargEV – KLCC Basement',
    operator: 'ChargEV',
    address: 'Kuala Lumpur City Centre, KL',
    latitude: 3.1579, longitude: 101.7116,
    connectorTypes: ['Type 2'], maxPowerKw: 22,
  },
  {
    name: 'TNB EV Charger – Bangsar Shopping Centre',
    operator: 'TNB',
    address: '285 Jalan Maarof, Bangsar, KL',
    latitude: 3.1287, longitude: 101.6728,
    connectorTypes: ['Type 2', 'CHAdeMO'], maxPowerKw: 50,
  },
  {
    name: 'Petron EV – Mid Valley Megamall',
    operator: 'Petron',
    address: 'Mid Valley City, Lingkaran Syed Putra, KL',
    latitude: 3.1181, longitude: 101.6778,
    connectorTypes: ['CCS', 'CHAdeMO'], maxPowerKw: 100,
  },
  {
    name: 'ChargEV – One Utama Shopping Centre',
    operator: 'ChargEV',
    address: '1 Lebuh Bandar Utama, Petaling Jaya',
    latitude: 3.1503, longitude: 101.6151,
    connectorTypes: ['Type 2'], maxPowerKw: 22,
  },
  {
    name: 'Shell Recharge – Sunway Pyramid',
    operator: 'Shell',
    address: '3 Jalan PJS 11/15, Bandar Sunway',
    latitude: 3.0729, longitude: 101.6063,
    connectorTypes: ['Type 2', 'CCS'], maxPowerKw: 50,
  },
  {
    name: 'JomCharge – KL Sentral',
    operator: 'JomCharge',
    address: 'KL Sentral, Jalan Stesen Sentral, KL',
    latitude: 3.1345, longitude: 101.6864,
    connectorTypes: ['Type 2', 'CCS', 'CHAdeMO'], maxPowerKw: 150,
  },
  {
    name: 'Tesla Supercharger – IOI City Mall',
    operator: 'Tesla',
    address: 'IOI City Mall, Putrajaya',
    latitude: 2.9684, longitude: 101.7228,
    connectorTypes: ['Tesla', 'CCS'], maxPowerKw: 250,
  },
];

async function seed() {
  await mongoose.connect(MONGO_URI);
  await Station.deleteMany({});
  await Station.insertMany(stations);
  console.log(`✅ Seeded ${stations.length} charging stations.`);
  mongoose.disconnect();
}

seed().catch((err) => { console.error(err); process.exit(1); });
