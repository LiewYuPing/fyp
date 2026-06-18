const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Replace with your MongoDB Atlas URI after setting up Atlas
const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://<db_username>:<db_password>@cluster0.hakgy9h.mongodb.net/smarttripplanner';

app.use(cors());
app.use(express.json());

// Routes
const stationsRouter = require('./routes/stations');
const routeRouter    = require('./routes/route');

app.use('/api/stations', stationsRouter);
app.use('/api/route',    routeRouter);

app.get('/', (req, res) => res.json({ status: 'Smart Trip Planner API running' }));

// Start server immediately — MongoDB connection is optional for now
app.listen(PORT, '0.0.0.0', () =>
  console.log(`Server running on http://localhost:${PORT}`)
);

// Connect to MongoDB in the background
mongoose
  .connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.warn('MongoDB not connected (stations will use fallback):', err.message));
