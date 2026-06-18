import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView, Platform,
  StyleSheet,
  Text, TextInput, TouchableOpacity,
  View,
} from 'react-native';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import MapView, { Marker } from 'react-native-maps';

// Paste your Google Maps API key here (same key from app.json)
const GOOGLE_MAPS_API_KEY = 'AIzaSyBB1q9Iv0W-9lFhsfqCUNVHQA7fW04CPcA';

const BACKEND_URL = 'https://fyp-ibmq.onrender.com';

// Fallback stations shown even when backend is offline
const FALLBACK_STATIONS = [
  { _id: '1', name: 'Shell Recharge – Pavilion KL', operator: 'Shell', latitude: 3.1488, longitude: 101.7131, connectorTypes: ['Type 2', 'CCS'], maxPowerKw: 50, isAvailable: true },
  { _id: '2', name: 'ChargEV – KLCC Basement', operator: 'ChargEV', latitude: 3.1579, longitude: 101.7116, connectorTypes: ['Type 2'], maxPowerKw: 22, isAvailable: true },
  { _id: '3', name: 'TNB EV – Bangsar Shopping Centre', operator: 'TNB', latitude: 3.1287, longitude: 101.6728, connectorTypes: ['Type 2', 'CHAdeMO'], maxPowerKw: 50, isAvailable: true },
  { _id: '4', name: 'Petron EV – Mid Valley Megamall', operator: 'Petron', latitude: 3.1181, longitude: 101.6778, connectorTypes: ['CCS', 'CHAdeMO'], maxPowerKw: 100, isAvailable: true },
  { _id: '5', name: 'ChargEV – One Utama', operator: 'ChargEV', latitude: 3.1503, longitude: 101.6151, connectorTypes: ['Type 2'], maxPowerKw: 22, isAvailable: true },
  { _id: '6', name: 'Shell Recharge – Sunway Pyramid', operator: 'Shell', latitude: 3.0729, longitude: 101.6063, connectorTypes: ['Type 2', 'CCS'], maxPowerKw: 50, isAvailable: true },
  { _id: '7', name: 'JomCharge – KL Sentral', operator: 'JomCharge', latitude: 3.1345, longitude: 101.6864, connectorTypes: ['Type 2', 'CCS', 'CHAdeMO'], maxPowerKw: 150, isAvailable: true },
  { _id: '8', name: 'Tesla Supercharger – IOI City Mall', operator: 'Tesla', latitude: 2.9684, longitude: 101.7228, connectorTypes: ['Tesla', 'CCS'], maxPowerKw: 250, isAvailable: true },
];

// Known KL/Malaysia destinations with coordinates
const KNOWN_DESTINATIONS: Record<string, { lat: number; lng: number }> = {
  'pavilion kl':        { lat: 3.1488,  lng: 101.7131 },
  'pavilion':           { lat: 3.1488,  lng: 101.7131 },
  'klcc':               { lat: 3.1579,  lng: 101.7116 },
  'petronas towers':    { lat: 3.1579,  lng: 101.7116 },
  'mid valley':         { lat: 3.1181,  lng: 101.6778 },
  'mid valley megamall':{ lat: 3.1181,  lng: 101.6778 },
  'one utama':          { lat: 3.1503,  lng: 101.6151 },
  'sunway pyramid':     { lat: 3.0729,  lng: 101.6063 },
  'sunway':             { lat: 3.0729,  lng: 101.6063 },
  'kl sentral':         { lat: 3.1345,  lng: 101.6864 },
  'bangsar':            { lat: 3.1287,  lng: 101.6728 },
  'bangsar shopping':   { lat: 3.1287,  lng: 101.6728 },
  'putrajaya':          { lat: 2.9264,  lng: 101.6964 },
  'ioi city mall':      { lat: 2.9684,  lng: 101.7228 },
  'sepang':             { lat: 2.7297,  lng: 101.7014 },
  'klia':               { lat: 2.7456,  lng: 101.7099 },
  'genting highlands':  { lat: 3.4234,  lng: 101.7934 },
  'melaka':             { lat: 2.1896,  lng: 102.2501 },
  'johor bahru':        { lat: 1.4927,  lng: 103.7414 },
  'penang':             { lat: 5.4141,  lng: 100.3288 },
  'ipoh':               { lat: 4.5975,  lng: 101.0901 },
};

// Haversine formula — straight-line distance between two coordinates in km
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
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

// Geocode any address string → { lat, lng }
// 1. Exact match in hardcoded table
// 2. Fuzzy/partial match in hardcoded table
// 3. Google Geocoding API
async function geocodeDestination(address: string): Promise<{ lat: number; lng: number } | null> {
  const input = address.trim().toLowerCase();

  // Exact match
  if (KNOWN_DESTINATIONS[input]) return KNOWN_DESTINATIONS[input];

  // Fuzzy match — input contains a known key OR a known key contains the input
  const fuzzyKey = Object.keys(KNOWN_DESTINATIONS).find(
    (k) => input.includes(k) || k.includes(input)
  );
  if (fuzzyKey) return KNOWN_DESTINATIONS[fuzzyKey];

  // Google Geocoding API (works for any destination in Malaysia)
  try {
    const encoded = encodeURIComponent(address + ', Malaysia');
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encoded}&key=${GOOGLE_MAPS_API_KEY}`;
    const res = await fetch(url);
    const data = await res.json();
    console.log('[Geocode]', address, '→ status:', data.status, data.error_message ?? '');
    if (data.status === 'OK' && data.results.length > 0) {
      const { lat, lng } = data.results[0].geometry.location;
      return { lat, lng };
    }
    // Surface the Google error so the user can act on it
    if (data.status === 'REQUEST_DENIED') {
      Alert.alert('API Error', `Google Geocoding API denied the request.\n\n${data.error_message ?? 'Check that the Geocoding API is enabled in Google Cloud Console.'}`);
    } else if (data.status === 'ZERO_RESULTS') {
      Alert.alert('Not found', `"${address}" could not be found in Malaysia. Try a more specific name.`);
    }
  } catch (err) {
    console.error('[Geocode] fetch failed:', err);
  }
  return null;
}

const DEFAULT_REGION = {
  latitude: 3.1390,
  longitude: 101.6869,
  latitudeDelta: 0.15,
  longitudeDelta: 0.15,
};

interface Station {
  _id: string;
  name: string;
  operator: string;
  latitude: number;
  longitude: number;
  connectorTypes: string[];
  maxPowerKw: number;
  isAvailable: boolean;
}

interface VehicleProfile {
  name: string;
  batteryCapacityKwh: number;
  efficiencyKmPerKwh: number;
}

export default function TripPlannerScreen() {
  const [destination, setDestination] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [batteryPct, setBatteryPct] = useState('100');
  const placesRef = useRef<any>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [profile, setProfile] = useState<VehicleProfile | null>(null);
  const [loading, setLoading] = useState(false);

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('KL Centre (fallback)');

  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [durationMin, setDurationMin] = useState<number | null>(null);
  const [rangeKm, setRangeKm] = useState<number | null>(null);
  const [canReach, setCanReach] = useState<boolean | null>(null);

  // Re-load profile every time this tab comes into focus
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  useEffect(() => {
    fetchStations();
    getLocation();
  }, []);

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationLabel('KL Centre (permission denied)');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setUserLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      setLocationLabel('Your GPS location');
    } catch {
      setLocationLabel('KL Centre (GPS unavailable)');
    }
  };

  const loadProfile = async () => {
    try {
      const stored = await AsyncStorage.getItem('vehicleProfile');
      if (stored) setProfile(JSON.parse(stored));
    } catch (_) {}
  };

  const fetchStations = async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout
      const res = await fetch(`${BACKEND_URL}/api/stations`, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      // Use backend data if available, otherwise fall back to hardcoded stations
      setStations(data.length > 0 ? data : FALLBACK_STATIONS);
    } catch {
      // Backend offline or timed out — use hardcoded stations so markers always appear
      setStations(FALLBACK_STATIONS);
    }
  };

  const planTrip = async () => {
    if (!destination.trim()) {
      Alert.alert('Missing destination', 'Please enter a destination.');
      return;
    }
    const pct = parseFloat(batteryPct);
    if (isNaN(pct) || pct < 0 || pct > 100) {
      Alert.alert('Invalid battery', 'Enter a value between 0 and 100.');
      return;
    }

    setLoading(true);
    setDistanceKm(null);
    setRangeKm(null);
    setCanReach(null);

    // Calculate usable range from vehicle profile
    const capacityKwh = profile?.batteryCapacityKwh ?? 60;
    const efficiencyKmKwh = profile?.efficiencyKmPerKwh ?? 6;
    const usableRange = parseFloat(((pct / 100) * capacityKwh * efficiencyKmKwh).toFixed(1));
    setRangeKm(usableRange);

    // Use coordinates from autocomplete if available, otherwise geocode the text
    const coords = selectedCoords ?? await geocodeDestination(destination);

    if (coords) {
      // Use real GPS if available, otherwise fall back to KL centre
      const fromLat = userLocation?.lat ?? DEFAULT_REGION.latitude;
      const fromLng = userLocation?.lng ?? DEFAULT_REGION.longitude;
      const straightLine = haversineKm(fromLat, fromLng, coords.lat, coords.lng);
      const roadDist = parseFloat((straightLine * 1.3).toFixed(1));
      const duration = Math.round((roadDist / 40) * 60);

      setDistanceKm(roadDist);
      setDurationMin(duration);
      setCanReach(usableRange >= roadDist);
    } else {
      // Only show generic error if Google didn't already show a specific one
      Alert.alert('Destination not found', 'Could not locate that place. Check the spelling or try a nearby landmark.');
    }
    setLoading(false);
  };

  const rangeColor =
    rangeKm === null ? '#333'
    : rangeKm < 50 ? '#d32f2f'
    : rangeKm < 100 ? '#f57c00'
    : '#388e3c';

  return (
    <View style={styles.container}>
      {/* Map fills the full screen and never moves */}
      <MapView style={styles.map} provider="google" initialRegion={DEFAULT_REGION}>
        {stations.map((s) => (
          <Marker
            key={s._id}
            coordinate={{ latitude: s.latitude, longitude: s.longitude }}
            title={s.name}
            description={`${s.operator} · ${s.maxPowerKw} kW · ${s.connectorTypes.join(', ')}`}
            pinColor={s.isAvailable ? '#00C853' : '#B0BEC5'}
          />
        ))}
        {userLocation && (
          <Marker
            coordinate={{ latitude: userLocation.lat, longitude: userLocation.lng }}
            title="You are here"
            pinColor="#007AFF"
          />
        )}
      </MapView>

      {/* Full-screen overlay that pins the panel to the bottom */}
      <View style={styles.panelWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
        <View style={[styles.overlayScroll, styles.overlay]}>
        <Text style={styles.title}>Smart Trip Planner</Text>

        {profile && (
          <Text style={styles.profileBadge}>
            🚗 {profile.name} · {profile.batteryCapacityKwh} kWh · {profile.efficiencyKmPerKwh} km/kWh
          </Text>
        )}

        <View style={[styles.inputGroup, { zIndex: 10 }]}>
          <Text style={styles.label}>Destination</Text>
          <GooglePlacesAutocomplete
            ref={placesRef}
            placeholder="e.g. Pavilion KL"
            fetchDetails
            onPress={(data, details) => {
              const lat = details?.geometry?.location?.lat ?? 0;
              const lng = details?.geometry?.location?.lng ?? 0;
              setDestination(data.description);
              setSelectedCoords({ lat, lng });
              setDistanceKm(null);
              setRangeKm(null);
              setCanReach(null);
            }}
            textInputProps={{
              onChangeText: (text) => {
                setDestination(text);
                setSelectedCoords(null); // clear old coords when user edits manually
              },
            }}
            query={{
              key: GOOGLE_MAPS_API_KEY,
              language: 'en',
              components: 'country:my',
            }}
            styles={{
              container: { flex: 0 },
              textInput: styles.input,
              listView: {
                position: 'absolute',
                top: 48,          // sits just below the text input
                left: 0,
                right: 0,
                zIndex: 20,
                elevation: 5,
                backgroundColor: '#fff',
                borderRadius: 8,
              },
              row: { backgroundColor: '#fff' },
            }}
            enablePoweredByContainer={false}
            keyboardShouldPersistTaps="handled"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current Battery (%)</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            value={batteryPct}
            onChangeText={setBatteryPct}
            placeholder="100"
          />
        </View>

        <TouchableOpacity style={styles.button} onPress={planTrip} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Plan Trip</Text>
          }
        </TouchableOpacity>

        {rangeKm !== null && (
          <View style={styles.resultBox}>
            <Text style={[styles.rangeText, { color: rangeColor }]}>
              ⚡ Estimated Range: {rangeKm} km
            </Text>

            {distanceKm !== null && (
              <Text style={styles.routeText}>
                🗺 Route Distance: {distanceKm} km  ·  ~{durationMin} min
              </Text>
            )}

            {canReach === true && (
              <Text style={styles.okText}>✅ You can reach your destination!</Text>
            )}
            {canReach === false && (
              <View>
                <Text style={styles.warnText}>⚠️ Range too low to reach destination</Text>
                {stations.length > 0 && (
                  <Text style={styles.hintText}>📍 Nearest charger: {stations[0].name}</Text>
                )}
              </View>
            )}

            {rangeKm < 50 && (
              <Text style={styles.warnText}>🔋 Low battery — charge soon!</Text>
            )}
          </View>
        )}

        <Text style={styles.stationCount}>
          {stations.length > 0
            ? `${stations.length} charging stations on map`
            : 'Loading stations...'}
        </Text>
        <Text style={styles.stationCount}>📍 From: {locationLabel}</Text>
        {distanceKm === null && rangeKm !== null && (
          <Text style={styles.stationCount}>
            💡 Try: Pavilion KL, KLCC, Mid Valley, Sunway, Putrajaya, Melaka…
          </Text>
        )}
        </View>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject },  // map fills full screen, never moves
  panelWrapper: {
    flex: 1,
    justifyContent: 'flex-end', // pins panel to bottom
  },
  overlayScroll: {
    maxHeight: 380,           // panel height — scrollable if content overflows
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    elevation: 6,
  },
  overlay: {
    padding: 20,
    paddingBottom: 10,
  },
  title: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 6 },
  profileBadge: { fontSize: 12, color: '#555', textAlign: 'center', marginBottom: 10 },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 13, color: '#444', marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#ccc', borderRadius: 8,
    padding: 10, backgroundColor: '#fff', fontSize: 14,
  },
  button: {
    backgroundColor: '#007AFF', padding: 14,
    borderRadius: 10, alignItems: 'center', marginTop: 4,
  },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  resultBox: { marginTop: 14, gap: 6 },
  rangeText: { fontSize: 17, fontWeight: '600' },
  routeText: { fontSize: 14, color: '#333' },
  okText: { color: '#388e3c', fontWeight: '600', fontSize: 14 },
  warnText: { color: '#d32f2f', fontWeight: '600', fontSize: 14 },
  hintText: { color: '#f57c00', fontSize: 13 },
  stationCount: { marginTop: 10, fontSize: 11, color: '#999', textAlign: 'center' },
});
