import AsyncStorage from '@react-native-async-storage/async-storage';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  LogBox,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { Linking } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

// GooglePlacesAutocomplete uses an absolutely-positioned FlatList dropdown —
// the VirtualizedList nesting warning is a false positive here.
LogBox.ignoreLogs(['VirtualizedLists should never be nested']);

const GOOGLE_MAPS_API_KEY = 'AIzaSyBB1q9Iv0W-9lFhsfqCUNVHQA7fW04CPcA';
const BACKEND_URL = 'https://fyp-ibmq.onrender.com';
const SCREEN_HEIGHT = Dimensions.get('window').height;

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
  'pavilion kl':         { lat: 3.1488,  lng: 101.7131 },
  'pavilion':            { lat: 3.1488,  lng: 101.7131 },
  'klcc':                { lat: 3.1579,  lng: 101.7116 },
  'petronas towers':     { lat: 3.1579,  lng: 101.7116 },
  'mid valley':          { lat: 3.1181,  lng: 101.6778 },
  'mid valley megamall': { lat: 3.1181,  lng: 101.6778 },
  'one utama':           { lat: 3.1503,  lng: 101.6151 },
  'sunway pyramid':      { lat: 3.0729,  lng: 101.6063 },
  'sunway':              { lat: 3.0729,  lng: 101.6063 },
  'kl sentral':          { lat: 3.1345,  lng: 101.6864 },
  'bangsar':             { lat: 3.1287,  lng: 101.6728 },
  'bangsar shopping':    { lat: 3.1287,  lng: 101.6728 },
  'putrajaya':           { lat: 2.9264,  lng: 101.6964 },
  'ioi city mall':       { lat: 2.9684,  lng: 101.7228 },
  'sepang':              { lat: 2.7297,  lng: 101.7014 },
  'klia':                { lat: 2.7456,  lng: 101.7099 },
  'genting highlands':   { lat: 3.4234,  lng: 101.7934 },
  'melaka':              { lat: 2.1896,  lng: 102.2501 },
  'johor bahru':         { lat: 1.4927,  lng: 103.7414 },
  'penang':              { lat: 5.4141,  lng: 100.3288 },
  'ipoh':                { lat: 4.5975,  lng: 101.0901 },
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

// ─── Petrol Station Data (text-based, no coordinates) ─────────────────────
// Area-based list. No GPS coordinates needed — matching is done by area keywords.
// Prototype approach: honest, simple, suitable for FYP.
interface PetrolStation {
  id: string;
  name: string;
  brand: string;
  area: string;
  searchName: string;
  latitude: number;
  longitude: number;
}

const PETROL_STATIONS: PetrolStation[] = [
  // ── Klang Valley ──
  { id: 'p1',  brand: 'Shell',    name: 'Shell Bandar Sunway',    area: 'Bandar Sunway', searchName: 'Shell Bandar Sunway, Subang Jaya',        latitude: 3.0716,  longitude: 101.6047 },
  { id: 'p2',  brand: 'Petronas', name: 'Petronas Bandar Sunway', area: 'Bandar Sunway', searchName: 'Petronas Bandar Sunway, Subang Jaya',     latitude: 3.0740,  longitude: 101.6082 },
  { id: 'p3',  brand: 'Petron',   name: 'Petron Subang Jaya',     area: 'Subang Jaya',   searchName: 'Petron Subang Jaya',                      latitude: 3.0788,  longitude: 101.5851 },
  { id: 'p4',  brand: 'Shell',    name: 'Shell SS15 Subang',      area: 'Subang Jaya',   searchName: 'Shell SS15 Subang Jaya',                  latitude: 3.0810,  longitude: 101.5830 },
  { id: 'p5',  brand: 'Petronas', name: 'Petronas Subang Jaya',   area: 'Subang Jaya',   searchName: 'Petronas Subang Jaya',                    latitude: 3.0760,  longitude: 101.5870 },
  { id: 'p6',  brand: 'BHPetrol', name: 'BHPetrol USJ',           area: 'USJ',           searchName: 'BHPetrol USJ Subang Jaya',                latitude: 3.0350,  longitude: 101.5840 },
  { id: 'p7',  brand: 'Shell',    name: 'Shell Damansara',        area: 'Damansara',     searchName: 'Shell Mutiara Damansara',                 latitude: 3.1576,  longitude: 101.6107 },
  { id: 'p8',  brand: 'Petronas', name: 'Petronas Petaling Jaya', area: 'Petaling Jaya', searchName: 'Petronas Petaling Jaya',                  latitude: 3.1073,  longitude: 101.6396 },
  { id: 'p9',  brand: 'Shell',    name: 'Shell Bangsar',          area: 'Bangsar',       searchName: 'Shell Bangsar Kuala Lumpur',              latitude: 3.1302,  longitude: 101.6741 },
  { id: 'p10', brand: 'Petronas', name: 'Petronas Bangsar',       area: 'Bangsar',       searchName: 'Petronas Bangsar Kuala Lumpur',           latitude: 3.1280,  longitude: 101.6760 },
  { id: 'p11', brand: 'Petronas', name: 'Petronas KLCC',          area: 'KLCC',          searchName: 'Petronas petrol station Ampang KL',       latitude: 3.1569,  longitude: 101.7176 },
  { id: 'p12', brand: 'Shell',    name: 'Shell Mid Valley',       area: 'Mid Valley',    searchName: 'Shell Mid Valley Kuala Lumpur',           latitude: 3.1175,  longitude: 101.6801 },
  { id: 'p13', brand: 'BHPetrol', name: 'BHPetrol Mid Valley',    area: 'Mid Valley',    searchName: 'BHPetrol Jalan Syed Putra KL',            latitude: 3.1190,  longitude: 101.6820 },
  { id: 'p14', brand: 'Shell',    name: 'Shell Cheras',           area: 'Cheras',        searchName: 'Shell Cheras Kuala Lumpur',               latitude: 3.0958,  longitude: 101.7273 },
  { id: 'p15', brand: 'Petronas', name: 'Petronas Cheras',        area: 'Cheras',        searchName: 'Petronas Cheras Kuala Lumpur',            latitude: 3.0940,  longitude: 101.7290 },
  { id: 'p16', brand: 'Shell',    name: 'Shell Puchong',          area: 'Puchong',       searchName: 'Shell Puchong Selangor',                  latitude: 3.0355,  longitude: 101.6249 },
  { id: 'p17', brand: 'Petronas', name: 'Petronas Puchong',       area: 'Puchong',       searchName: 'Petronas Puchong Selangor',               latitude: 3.0340,  longitude: 101.6265 },
  { id: 'p18', brand: 'Petronas', name: 'Petronas Shah Alam',     area: 'Shah Alam',     searchName: 'Petronas Shah Alam Selangor',             latitude: 3.0726,  longitude: 101.5324 },
  { id: 'p19', brand: 'Shell',    name: 'Shell Shah Alam',        area: 'Shah Alam',     searchName: 'Shell Shah Alam Selangor',                latitude: 3.0710,  longitude: 101.5340 },
  { id: 'p20', brand: 'Petronas', name: 'Petronas Putrajaya',     area: 'Putrajaya',     searchName: 'Petronas Putrajaya',                      latitude: 2.9254,  longitude: 101.6958 },
  { id: 'p21', brand: 'Shell',    name: 'Shell Putrajaya',        area: 'Putrajaya',     searchName: 'Shell Putrajaya',                         latitude: 2.9270,  longitude: 101.6975 },
  { id: 'p22', brand: 'Shell',    name: 'Shell Kajang',           area: 'Kajang',        searchName: 'Shell Kajang Selangor',                   latitude: 2.9930,  longitude: 101.7873 },
  { id: 'p23', brand: 'Petronas', name: 'Petronas Kepong',        area: 'Kepong',        searchName: 'Petronas Kepong Kuala Lumpur',            latitude: 3.2127,  longitude: 101.6406 },
  { id: 'p24', brand: 'Shell',    name: 'Shell Ampang',           area: 'Ampang',        searchName: 'Shell Ampang Selangor',                   latitude: 3.1455,  longitude: 101.7648 },
  { id: 'p25', brand: 'Petronas', name: 'Petronas Klang',         area: 'Klang',         searchName: 'Petronas Klang Selangor',                 latitude: 3.0544,  longitude: 101.4455 },
  // ── Penang ──
  { id: 'p26', brand: 'Shell',    name: 'Shell Georgetown',       area: 'Penang',        searchName: 'Shell petrol station Georgetown Penang',  latitude: 5.4141,  longitude: 100.3288 },
  { id: 'p27', brand: 'Petronas', name: 'Petronas Georgetown',    area: 'Penang',        searchName: 'Petronas Georgetown Penang',              latitude: 5.4160,  longitude: 100.3310 },
  { id: 'p28', brand: 'Petron',   name: 'Petron Penang',          area: 'Penang',        searchName: 'Petron petrol station Penang',            latitude: 5.4100,  longitude: 100.3350 },
  { id: 'p29', brand: 'BHPetrol', name: 'BHPetrol Penang',        area: 'Penang',        searchName: 'BHPetrol Penang',                         latitude: 5.4080,  longitude: 100.3270 },
  { id: 'p30', brand: 'Shell',    name: 'Shell Bayan Lepas',      area: 'Penang',        searchName: 'Shell Bayan Lepas Penang',                latitude: 5.3500,  longitude: 100.4000 },
  // ── Kedah ──
  { id: 'p31', brand: 'Shell',    name: 'Shell Alor Setar',       area: 'Kedah',         searchName: 'Shell Alor Setar Kedah',                  latitude: 6.1248,  longitude: 100.3673 },
  { id: 'p32', brand: 'Petronas', name: 'Petronas Alor Setar',    area: 'Kedah',         searchName: 'Petronas Alor Setar Kedah',               latitude: 6.1270,  longitude: 100.3695 },
  { id: 'p33', brand: 'Petron',   name: 'Petron Sungai Petani',   area: 'Kedah',         searchName: 'Petron Sungai Petani Kedah',              latitude: 5.6500,  longitude: 100.4900 },
  // ── Johor ──
  { id: 'p34', brand: 'Shell',    name: 'Shell JB',               area: 'Johor Bahru',   searchName: 'Shell Johor Bahru',                       latitude: 1.4927,  longitude: 103.7414 },
  { id: 'p35', brand: 'Petronas', name: 'Petronas JB',            area: 'Johor Bahru',   searchName: 'Petronas Johor Bahru',                    latitude: 1.4950,  longitude: 103.7440 },
  { id: 'p36', brand: 'Petron',   name: 'Petron Johor Bahru',     area: 'Johor Bahru',   searchName: 'Petron Johor Bahru',                      latitude: 1.4900,  longitude: 103.7380 },
  { id: 'p37', brand: 'Shell',    name: 'Shell Skudai',           area: 'Johor Bahru',   searchName: 'Shell Skudai Johor',                      latitude: 1.5350,  longitude: 103.6750 },
  // ── Melaka ──
  { id: 'p38', brand: 'Shell',    name: 'Shell Melaka',           area: 'Melaka',        searchName: 'Shell Melaka',                            latitude: 2.1896,  longitude: 102.2501 },
  { id: 'p39', brand: 'Petronas', name: 'Petronas Melaka',        area: 'Melaka',        searchName: 'Petronas Melaka',                         latitude: 2.1920,  longitude: 102.2520 },
  { id: 'p40', brand: 'Petron',   name: 'Petron Melaka',          area: 'Melaka',        searchName: 'Petron Melaka',                           latitude: 2.1870,  longitude: 102.2480 },
  // ── Perak / Ipoh ──
  { id: 'p41', brand: 'Shell',    name: 'Shell Ipoh',             area: 'Ipoh',          searchName: 'Shell Ipoh Perak',                        latitude: 4.5975,  longitude: 101.0901 },
  { id: 'p42', brand: 'Petronas', name: 'Petronas Ipoh',          area: 'Ipoh',          searchName: 'Petronas Ipoh Perak',                     latitude: 4.5995,  longitude: 101.0920 },
  { id: 'p43', brand: 'Petron',   name: 'Petron Ipoh',            area: 'Ipoh',          searchName: 'Petron Ipoh Perak',                       latitude: 4.5955,  longitude: 101.0880 },
  // ── Seremban / Negeri Sembilan ──
  { id: 'p44', brand: 'Shell',    name: 'Shell Seremban',         area: 'Seremban',      searchName: 'Shell Seremban Negeri Sembilan',          latitude: 2.7297,  longitude: 101.9381 },
  { id: 'p45', brand: 'Petronas', name: 'Petronas Seremban',      area: 'Seremban',      searchName: 'Petronas Seremban Negeri Sembilan',       latitude: 2.7315,  longitude: 101.9400 },
  // ── Kuantan / Pahang ──
  { id: 'p46', brand: 'Shell',    name: 'Shell Kuantan',          area: 'Kuantan',       searchName: 'Shell Kuantan Pahang',                    latitude: 3.8077,  longitude: 103.3260 },
  { id: 'p47', brand: 'Petronas', name: 'Petronas Kuantan',       area: 'Kuantan',       searchName: 'Petronas Kuantan Pahang',                 latitude: 3.8095,  longitude: 103.3280 },
  // ── Kota Bharu / Kelantan ──
  { id: 'p48', brand: 'Shell',    name: 'Shell Kota Bharu',       area: 'Kota Bharu',    searchName: 'Shell Kota Bharu Kelantan',               latitude: 6.1248,  longitude: 102.2382 },
  { id: 'p49', brand: 'Petronas', name: 'Petronas Kota Bharu',    area: 'Kota Bharu',    searchName: 'Petronas Kota Bharu Kelantan',            latitude: 6.1265,  longitude: 102.2400 },
  // ── Kuching / Sarawak ──
  { id: 'p50', brand: 'Shell',    name: 'Shell Kuching',          area: 'Kuching',       searchName: 'Shell Kuching Sarawak',                   latitude: 1.5535,  longitude: 110.3592 },
  { id: 'p51', brand: 'Petronas', name: 'Petronas Kuching',       area: 'Kuching',       searchName: 'Petronas Kuching Sarawak',                latitude: 1.5555,  longitude: 110.3610 },
  // ── Kota Kinabalu / Sabah ──
  { id: 'p52', brand: 'Shell',    name: 'Shell Kota Kinabalu',    area: 'Kota Kinabalu', searchName: 'Shell Kota Kinabalu Sabah',               latitude: 5.9749,  longitude: 116.0724 },
  { id: 'p53', brand: 'Petronas', name: 'Petronas Kota Kinabalu', area: 'Kota Kinabalu', searchName: 'Petronas Kota Kinabalu Sabah',            latitude: 5.9770,  longitude: 116.0745 },
];

// Maps location keywords → matching area names in PETROL_STATIONS.
// Each key is a substring to look for in the typed location text (lowercased).
const AREA_ALIASES: Record<string, string[]> = {
  // ── Universities / Landmarks near Subang ──
  "taylor":         ["Subang Jaya", "Bandar Sunway", "USJ"],
  "taylor's":       ["Subang Jaya", "Bandar Sunway", "USJ"],
  "taylors":        ["Subang Jaya", "Bandar Sunway", "USJ"],
  "lakeside":       ["Subang Jaya", "Bandar Sunway"],
  "sunway":         ["Bandar Sunway", "Subang Jaya", "Puchong"],
  "monash":         ["Bandar Sunway", "Subang Jaya"],
  "inti":           ["Subang Jaya", "Bandar Sunway"],
  "pyramid":        ["Bandar Sunway", "Subang Jaya"],
  // ── KL / Selangor landmarks ──
  "um ":            ["Petaling Jaya", "Bangsar"],
  "utar":           ["Petaling Jaya", "Kepong"],
  "utm":            ["Petaling Jaya", "Bangsar"],
  "uniten":         ["Putrajaya", "Kajang"],
  "pavilion":       ["KLCC", "Mid Valley", "Bangsar"],
  "klcc":           ["KLCC", "Ampang"],
  "mid valley":     ["Mid Valley", "Bangsar"],
  "one utama":      ["Damansara", "Petaling Jaya"],
  "ioi":            ["Putrajaya", "Puchong"],
  "paradigm":       ["Petaling Jaya", "Damansara"],
  // ── KL / Selangor areas ──
  "subang":         ["Subang Jaya", "Bandar Sunway", "USJ"],
  "usj":            ["USJ", "Subang Jaya"],
  "pj":             ["Petaling Jaya", "Damansara", "Bangsar"],
  "petaling jaya":  ["Petaling Jaya", "Damansara"],
  "damansara":      ["Damansara", "Petaling Jaya"],
  "bangsar":        ["Bangsar", "Mid Valley", "Petaling Jaya"],
  "puchong":        ["Puchong", "Subang Jaya"],
  "cheras":         ["Cheras", "Kajang"],
  "kajang":         ["Kajang", "Cheras"],
  "kepong":         ["Kepong"],
  "ampang":         ["Ampang", "KLCC"],
  "klang":          ["Klang", "Shah Alam"],
  "shah alam":      ["Shah Alam", "Klang"],
  "putrajaya":      ["Putrajaya"],
  "cyberjaya":      ["Putrajaya"],
  "sepang":         ["Putrajaya", "Kajang"],
  "kl ":            ["KLCC", "Mid Valley", "Bangsar"],
  "kuala lumpur":   ["KLCC", "Mid Valley", "Bangsar", "Cheras"],
  // ── Penang ──
  "penang":         ["Penang"],
  "pulau pinang":   ["Penang"],
  "georgetown":     ["Penang"],
  "bayan lepas":    ["Penang"],
  "butterworth":    ["Penang"],
  "bukit mertajam": ["Penang"],
  // ── Kedah ──
  "kedah":          ["Kedah"],
  "alor setar":     ["Kedah"],
  "sungai petani":  ["Kedah"],
  "kulim":          ["Kedah"],
  // ── Johor ──
  "johor":          ["Johor Bahru"],
  "johor bahru":    ["Johor Bahru"],
  "jb":             ["Johor Bahru"],
  "skudai":         ["Johor Bahru"],
  "iskandar":       ["Johor Bahru"],
  "pasir gudang":   ["Johor Bahru"],
  // ── Melaka ──
  "melaka":         ["Melaka"],
  "malacca":        ["Melaka"],
  // ── Perak / Ipoh ──
  "ipoh":           ["Ipoh"],
  "perak":          ["Ipoh"],
  "taiping":        ["Ipoh"],
  // ── Negeri Sembilan / Seremban ──
  "seremban":       ["Seremban"],
  "negeri sembilan":["Seremban"],
  "nilai":          ["Seremban"],
  // ── Pahang / Kuantan ──
  "kuantan":        ["Kuantan"],
  "pahang":         ["Kuantan"],
  "bentong":        ["Kuantan"],
  // ── Kelantan / Kota Bharu ──
  "kota bharu":     ["Kota Bharu"],
  "kelantan":       ["Kota Bharu"],
  // ── Sarawak / Kuching ──
  "kuching":        ["Kuching"],
  "sarawak":        ["Kuching"],
  "miri":           ["Kuching"],
  // ── Sabah / Kota Kinabalu ──
  "kota kinabalu":  ["Kota Kinabalu"],
  "sabah":          ["Kota Kinabalu"],
  "sandakan":       ["Kota Kinabalu"],
  "kk":             ["Kota Kinabalu"],
};

/**
 * Find petrol stations matching a single location text.
 * Uses alias mapping then falls back to direct area-name substring match.
 * Returns up to 3 stations — strictly for ONE location only.
 */
function findStationsByArea(locationText: string): PetrolStation[] {
  const t = locationText.toLowerCase();
  const matchedAreas = new Set<string>();

  // 1. Alias matching (keyword → area names)
  Object.entries(AREA_ALIASES).forEach(([keyword, areas]) => {
    if (t.includes(keyword)) areas.forEach((a) => matchedAreas.add(a));
  });

  // 2. Direct area name match (e.g. user typed "Shah Alam" or "Penang")
  PETROL_STATIONS.forEach((s) => {
    if (t.includes(s.area.toLowerCase())) matchedAreas.add(s.area);
  });

  // Filter stations to those in matched areas, cap at 3
  const results: PetrolStation[] = [];
  for (const station of PETROL_STATIONS) {
    if (matchedAreas.has(station.area) && results.length < 3) {
      results.push(station);
    }
  }
  return results;
}

/** Build a Google Maps directions URL (text-based). */
function mapsUrl(origin: string, destinationSearchName: string): string {
  return (
    'https://www.google.com/maps/dir/?api=1' +
    `&origin=${encodeURIComponent(origin)}` +
    `&destination=${encodeURIComponent(destinationSearchName + ', Malaysia')}`
  );
}

/** Build a Google Maps directions URL using exact coordinates. */
function coordsMapsUrl(origin: string, lat: number, lng: number): string {
  return (
    'https://www.google.com/maps/dir/?api=1' +
    `&origin=${encodeURIComponent(origin)}` +
    `&destination=${lat},${lng}`
  );
}

// ─── Area-based EV Charging Station Data ──────────────────────────────────
// Text-based fallback for areas where the backend may have no coordinate data.
// Uses the same AREA_ALIASES as petrol stations — no new keywords needed.
interface AreaEVStation {
  id: string;
  name: string;       // e.g. "ChargEV Sunway Pyramid"
  operator: string;   // e.g. "ChargEV"
  area: string;       // must match a key used in PETROL_STATIONS / AREA_ALIASES
  searchName: string; // for Google Maps text search
}

const AREA_EV_STATIONS: AreaEVStation[] = [
  // ── Klang Valley ──
  { id: 'ev1',  operator: 'ChargEV',   name: 'ChargEV Sunway Pyramid',      area: 'Bandar Sunway', searchName: 'ChargEV Sunway Pyramid EV charging' },
  { id: 'ev2',  operator: 'JomCharge', name: 'JomCharge Subang Jaya',        area: 'Subang Jaya',   searchName: 'JomCharge EV charging Subang Jaya' },
  { id: 'ev3',  operator: 'TNB Pulse', name: 'TNB Pulse Petaling Jaya',      area: 'Petaling Jaya', searchName: 'TNB Pulse EV charging Petaling Jaya' },
  { id: 'ev4',  operator: 'ChargEV',   name: 'ChargEV Damansara',            area: 'Damansara',     searchName: 'ChargEV EV charging Damansara' },
  { id: 'ev5',  operator: 'ChargEV',   name: 'ChargEV Mid Valley',           area: 'Mid Valley',    searchName: 'ChargEV Mid Valley KL EV charging' },
  { id: 'ev6',  operator: 'ChargEV',   name: 'ChargEV KLCC Suria',           area: 'KLCC',          searchName: 'ChargEV KLCC Kuala Lumpur EV charging' },
  { id: 'ev7',  operator: 'ChargEV',   name: 'ChargEV Shah Alam',            area: 'Shah Alam',     searchName: 'ChargEV Shah Alam EV charging' },
  { id: 'ev8',  operator: 'TNB Pulse', name: 'TNB Pulse Cheras',             area: 'Cheras',        searchName: 'TNB Pulse EV charging Cheras KL' },
  { id: 'ev9',  operator: 'ChargEV',   name: 'ChargEV Puchong',              area: 'Puchong',       searchName: 'ChargEV Puchong EV charging' },
  { id: 'ev10', operator: 'EV Go',     name: 'EV Go Putrajaya',              area: 'Putrajaya',     searchName: 'EV charging station Putrajaya' },
  { id: 'ev11', operator: 'ChargEV',   name: 'ChargEV Kajang',               area: 'Kajang',        searchName: 'ChargEV Kajang EV charging' },
  { id: 'ev12', operator: 'JomCharge', name: 'JomCharge Bangsar',            area: 'Bangsar',       searchName: 'JomCharge EV charging Bangsar KL' },
  { id: 'ev13', operator: 'ChargEV',   name: 'ChargEV Ampang',               area: 'Ampang',        searchName: 'ChargEV Ampang EV charging' },
  { id: 'ev14', operator: 'TNB Pulse', name: 'TNB Pulse Klang',              area: 'Klang',         searchName: 'TNB Pulse EV charging Klang Selangor' },
  // ── Penang ──
  { id: 'ev15', operator: 'ChargEV',   name: 'ChargEV Georgetown',           area: 'Penang',        searchName: 'ChargEV Georgetown Penang EV charging' },
  { id: 'ev16', operator: 'JomCharge', name: 'JomCharge Gurney Penang',      area: 'Penang',        searchName: 'JomCharge Gurney Plaza Penang EV charging' },
  // ── Kedah ──
  { id: 'ev17', operator: 'ChargEV',   name: 'ChargEV Alor Setar',           area: 'Kedah',         searchName: 'EV charging station Alor Setar Kedah' },
  // ── Johor ──
  { id: 'ev18', operator: 'ChargEV',   name: 'ChargEV Johor Bahru',          area: 'Johor Bahru',   searchName: 'ChargEV Johor Bahru EV charging' },
  { id: 'ev19', operator: 'TNB Pulse', name: 'TNB Pulse JB City Square',     area: 'Johor Bahru',   searchName: 'TNB Pulse EV charging Johor Bahru' },
  // ── Melaka ──
  { id: 'ev20', operator: 'ChargEV',   name: 'ChargEV Melaka',               area: 'Melaka',        searchName: 'ChargEV Melaka EV charging' },
  // ── Ipoh ──
  { id: 'ev21', operator: 'ChargEV',   name: 'ChargEV Ipoh',                 area: 'Ipoh',          searchName: 'ChargEV Ipoh Perak EV charging' },
  // ── Seremban ──
  { id: 'ev22', operator: 'ChargEV',   name: 'ChargEV Seremban',             area: 'Seremban',      searchName: 'ChargEV Seremban EV charging' },
  // ── Kuantan ──
  { id: 'ev23', operator: 'TNB Pulse', name: 'TNB Pulse Kuantan',            area: 'Kuantan',       searchName: 'EV charging station Kuantan Pahang' },
  // ── Kota Bharu ──
  { id: 'ev24', operator: 'ChargEV',   name: 'ChargEV Kota Bharu',           area: 'Kota Bharu',    searchName: 'EV charging station Kota Bharu Kelantan' },
  // ── Kota Kinabalu ──
  { id: 'ev25', operator: 'ChargEV',   name: 'ChargEV Kota Kinabalu',        area: 'Kota Kinabalu', searchName: 'ChargEV Kota Kinabalu Sabah EV charging' },
  // ── Kuching ──
  { id: 'ev26', operator: 'ChargEV',   name: 'ChargEV Kuching',              area: 'Kuching',       searchName: 'ChargEV Kuching Sarawak EV charging' },
];

/**
 * Find area-based EV stations matching a location text.
 * Uses the same AREA_ALIASES as petrol stations — no extra keywords needed.
 * Returns up to 2 results.
 */
function findEVsByArea(locationText: string): AreaEVStation[] {
  const t = locationText.toLowerCase();
  const matchedAreas = new Set<string>();

  Object.entries(AREA_ALIASES).forEach(([keyword, areas]) => {
    if (t.includes(keyword)) areas.forEach((a) => matchedAreas.add(a));
  });
  AREA_EV_STATIONS.forEach((s) => {
    if (t.includes(s.area.toLowerCase())) matchedAreas.add(s.area);
  });

  const results: AreaEVStation[] = [];
  for (const station of AREA_EV_STATIONS) {
    if (matchedAreas.has(station.area) && results.length < 2) {
      results.push(station);
    }
  }
  return results;
}
// ──────────────────────────────────────────────────────────────────────────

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
  vehicleType: 'electric' | 'hybrid';
  batteryCapacityKwh: number;
  efficiencyKmPerKwh: number;
  fuelTankL: number;
  fuelEfficiencyKmL: number;
}

export default function TripPlannerScreen() {
  const tabBarHeight = useBottomTabBarHeight();

  const [destination, setDestination] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [batteryPct, setBatteryPct] = useState('100');
  const [fuelPct, setFuelPct] = useState('100');
  const placesRef = useRef<any>(null);

  const [stations, setStations] = useState<Station[]>([]);
  const [profile, setProfile] = useState<VehicleProfile | null>(null);
  const [loading, setLoading] = useState(false);

  // Location state
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('KL Centre (fallback)');
  const [useGPS, setUseGPS] = useState(true);
  const [startCoords, setStartCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Trip result state
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [durationMin, setDurationMin] = useState<number | null>(null);
  const [rangeKm, setRangeKm] = useState<number | null>(null);
  const [canReach, setCanReach] = useState<boolean | null>(null);

  // Petrol stations — separate lists for start area and destination area
  const [startPetrol, setStartPetrol] = useState<PetrolStation[]>([]);
  const [destPetrol, setDestPetrol] = useState<PetrolStation[]>([]);
  const [startLocationText, setStartLocationText] = useState<string>('');

  // EV charging stations — coordinate-based (from backend) + area-based fallback
  const [startEV, setStartEV] = useState<Station[]>([]);
  const [destEV, setDestEV] = useState<Station[]>([]);
  const [startEVArea, setStartEVArea] = useState<AreaEVStation[]>([]);
  const [destEVArea, setDestEVArea] = useState<AreaEVStation[]>([]);

  // Energy consumption estimate (EV — prototype)
  const [energyUsedKwh, setEnergyUsedKwh] = useState<number | null>(null);
  const [batteryUsedPct, setBatteryUsedPct] = useState<number | null>(null);
  const [remainingBatteryPct, setRemainingBatteryPct] = useState<number | null>(null);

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
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${BACKEND_URL}/api/stations`, { signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      setStations(data.length > 0 ? data : FALLBACK_STATIONS);
    } catch {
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
    if (!useGPS && !startCoords) {
      Alert.alert('Missing start location', 'Please select a starting location or switch to GPS mode.');
      return;
    }

    // Reset all results
    setLoading(true);
    setDistanceKm(null);
    setRangeKm(null);
    setCanReach(null);
    setEnergyUsedKwh(null);
    setBatteryUsedPct(null);
    setRemainingBatteryPct(null);
    setStartPetrol([]);
    setDestPetrol([]);
    setStartEV([]);
    setDestEV([]);
    setStartEVArea([]);
    setDestEVArea([]);

    // Vehicle profile values (with sensible defaults)
    const capacityKwh    = profile?.batteryCapacityKwh ?? 60;
    const efficiencyKmKwh = profile?.efficiencyKmPerKwh ?? 6;

    // Requirement 1: Available EV range = capacity × efficiency × battery%
    const electricRange = (pct / 100) * capacityKwh * efficiencyKmKwh;
    let usableRange = electricRange;

    if (profile?.vehicleType === 'hybrid') {
      const fuel = parseFloat(fuelPct);
      const fuelRange = (fuel / 100) * (profile.fuelTankL ?? 0) * (profile.fuelEfficiencyKmL ?? 0);
      usableRange = electricRange + fuelRange;
    }

    usableRange = parseFloat(usableRange.toFixed(1));
    setRangeKm(usableRange);

    // Resolve destination coordinates
    const coords = selectedCoords ?? await geocodeDestination(destination);

    if (coords) {
      // Resolve start coordinates: manual selection, GPS, or KL centre fallback
      const fromLat = (!useGPS && startCoords) ? startCoords.lat : (userLocation?.lat ?? DEFAULT_REGION.latitude);
      const fromLng = (!useGPS && startCoords) ? startCoords.lng : (userLocation?.lng ?? DEFAULT_REGION.longitude);

      // Estimate road distance using straight-line × 1.3 road factor
      const straightLine = haversineKm(fromLat, fromLng, coords.lat, coords.lng);
      const roadDist = parseFloat((straightLine * 1.3).toFixed(1));
      const duration = Math.round((roadDist / 40) * 60);

      setDistanceKm(roadDist);
      setDurationMin(duration);
      setCanReach(usableRange >= roadDist);

      // Requirement 2: Energy used for the trip = distance / efficiency
      const energyUsed = parseFloat((roadDist / efficiencyKmKwh).toFixed(2));
      // Requirement 3: Battery % used = (energyUsed / capacity) × 100
      const batUsedPct = parseFloat(((energyUsed / capacityKwh) * 100).toFixed(1));
      // Requirement 4: Remaining battery after trip = current% − used%
      const remBatPct = parseFloat((pct - batUsedPct).toFixed(1));

      setEnergyUsedKwh(energyUsed);
      setBatteryUsedPct(batUsedPct);
      setRemainingBatteryPct(remBatPct);

      // Find petrol stations separately for start and destination (text-based)
      const startText = (!useGPS && startLocationText) ? startLocationText : locationLabel;
      setStartPetrol(findStationsByArea(startText));
      setDestPetrol(findStationsByArea(destination));

      // EV charging — coordinate-based from backend (works when backend has data nearby)
      const EV_RADIUS_KM = 10;
      const byDistFromStart = (s: Station) => haversineKm(s.latitude, s.longitude, fromLat, fromLng);
      const byDistFromDest  = (s: Station) => haversineKm(s.latitude, s.longitude, coords.lat, coords.lng);
      setStartEV(
        stations
          .filter((s) => byDistFromStart(s) <= EV_RADIUS_KM)
          .sort((a, b) => byDistFromStart(a) - byDistFromStart(b))
          .slice(0, 2)
      );
      setDestEV(
        stations
          .filter((s) => byDistFromDest(s) <= EV_RADIUS_KM)
          .sort((a, b) => byDistFromDest(a) - byDistFromDest(b))
          .slice(0, 2)
      );

      // EV charging — area-based text matching (covers areas the backend may not have)
      setStartEVArea(findEVsByArea(startText));
      setDestEVArea(findEVsByArea(destination));
    } else {
      Alert.alert('Destination not found', 'Could not locate that place. Check the spelling or try a nearby landmark.');
    }
    setLoading(false);
  };

  const rangeColor =
    rangeKm === null ? '#333'
    : rangeKm < 50   ? '#d32f2f'
    : rangeKm < 100  ? '#f57c00'
    : '#388e3c';

  const startLabel = !useGPS && startCoords ? 'Selected location' : locationLabel;

  return (
    <View style={styles.container}>
      {/* Map fills the full screen */}
      <MapView style={styles.map} provider="google" initialRegion={DEFAULT_REGION}>
        {/* Blue pins — available EV charging stations only */}
        {stations.filter((s) => s.isAvailable).map((s) => (
          <Marker
            key={s._id}
            coordinate={{ latitude: s.latitude, longitude: s.longitude }}
            title={`⚡ ${s.name}`}
            description={`EV Charging · ${s.operator} · ${s.maxPowerKw} kW · Available`}
            pinColor="#2563EB"
          />
        ))}
        {/* Green pins — petrol stations */}
        {PETROL_STATIONS.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            title={`⛽ ${p.name}`}
            description={`${p.brand} · Petrol Station`}
            pinColor="#16a34a"
          />
        ))}
        {/* Red pin — current GPS location */}
        {userLocation && (
          <Marker
            coordinate={{ latitude: userLocation.lat, longitude: userLocation.lng }}
            title="You are here"
            pinColor="#FF0000"
          />
        )}
        {/* Pink pin — manual start location */}
        {!useGPS && startCoords && (
          <Marker
            coordinate={{ latitude: startCoords.lat, longitude: startCoords.lng }}
            title="Start Location"
            pinColor="#FF69B4"
          />
        )}
        {/* Grey pin — destination */}
        {selectedCoords && (
          <Marker
            coordinate={{ latitude: selectedCoords.lat, longitude: selectedCoords.lng }}
            title={`📍 ${destination || 'Destination'}`}
            pinColor="#6B7280"
          />
        )}
      </MapView>

      {/* Panel pinned to the bottom */}
      <View style={styles.panelWrapper}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            style={styles.overlayScroll}
            contentContainerStyle={[styles.overlay, { paddingBottom: tabBarHeight }]}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            <Text style={styles.title}>Smart Trip Planner</Text>

            {profile && (
              <Text style={styles.profileBadge}>
                {profile.vehicleType === 'hybrid' ? '⛽⚡' : '⚡'} {profile.name} · {profile.batteryCapacityKwh} kWh
                {profile.vehicleType === 'hybrid' ? ` · ${profile.fuelTankL}L tank` : ` · ${profile.efficiencyKmPerKwh} km/kWh`}
              </Text>
            )}

            {/* GPS vs Manual start toggle */}
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, useGPS && styles.toggleBtnActive]}
                onPress={() => { setUseGPS(true); setStartCoords(null); }}
              >
                <Text style={[styles.toggleText, useGPS && styles.toggleTextActive]}>📍 Use GPS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, !useGPS && styles.toggleBtnActive]}
                onPress={() => setUseGPS(false)}
              >
                <Text style={[styles.toggleText, !useGPS && styles.toggleTextActive]}>🔍 Choose Start</Text>
              </TouchableOpacity>
            </View>

            {/* Manual start location input */}
            {!useGPS && (
              <View style={[styles.inputGroup, { zIndex: 20 }]}>
                <Text style={styles.label}>Starting Location</Text>
                <GooglePlacesAutocomplete
                  placeholder="e.g. Sunway University"
                  fetchDetails
                  onPress={(data, details) => {
                    const lat = details?.geometry?.location?.lat ?? 0;
                    const lng = details?.geometry?.location?.lng ?? 0;
                    setStartCoords({ lat, lng });
                    setStartLocationText(data.description);
                  }}
                  textInputProps={{ onChangeText: () => { setStartCoords(null); setStartLocationText(''); } }}
                  query={{ key: GOOGLE_MAPS_API_KEY, language: 'en', components: 'country:my' }}
                  styles={{
                    container: { flex: 0 },
                    textInput: styles.input,
                    listView: {
                      position: 'absolute', top: 48, left: 0, right: 0,
                      zIndex: 30, elevation: 6, backgroundColor: '#fff', borderRadius: 8,
                    },
                    row: { backgroundColor: '#fff' },
                  }}
                  enablePoweredByContainer={false}
                  keyboardShouldPersistTaps="handled"
                  flatListProps={{ nestedScrollEnabled: true }}
                />
              </View>
            )}

            {/* Destination */}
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
                    setSelectedCoords(null);
                  },
                }}
                query={{ key: GOOGLE_MAPS_API_KEY, language: 'en', components: 'country:my' }}
                styles={{
                  container: { flex: 0 },
                  textInput: styles.input,
                  listView: {
                    position: 'absolute', top: 48, left: 0, right: 0,
                    zIndex: 20, elevation: 5, backgroundColor: '#fff', borderRadius: 8,
                  },
                  row: { backgroundColor: '#fff' },
                }}
                enablePoweredByContainer={false}
                keyboardShouldPersistTaps="handled"
                flatListProps={{ nestedScrollEnabled: true }}
              />
            </View>

            {/* Battery input */}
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

            {/* Fuel input — hybrid only */}
            {profile?.vehicleType === 'hybrid' && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Current Fuel Level (%)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={fuelPct}
                  onChangeText={setFuelPct}
                  placeholder="100"
                />
              </View>
            )}

            <TouchableOpacity style={styles.button} onPress={planTrip} disabled={loading}>
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.buttonText}>Plan Trip</Text>
              }
            </TouchableOpacity>

            {/* ── Trip Results ── */}
            {rangeKm !== null && (
              <View style={styles.resultBox}>

                {/* Route summary */}
                {distanceKm !== null && (
                  <Text style={styles.routeText}>
                    🗺 Route Distance: {distanceKm} km  ·  ~{durationMin} min
                  </Text>
                )}

                {/* Available EV range */}
                <Text style={[styles.rangeText, { color: rangeColor }]}>
                  ⚡ Available Range: {rangeKm} km
                </Text>

                {/* Can reach destination? */}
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

                {/* ── Estimated EV Energy Consumption ── */}
                {/* Only shown when a route distance is available */}
                {distanceKm !== null && energyUsedKwh !== null && (
                  <View style={styles.energyBox}>
                    <Text style={styles.energyTitle}>⚡ Estimated EV Energy Consumption</Text>
                    <Text style={styles.energyRow}>Energy used:&nbsp;&nbsp;&nbsp;&nbsp;{energyUsedKwh} kWh</Text>
                    <Text style={styles.energyRow}>Battery used:&nbsp;&nbsp;&nbsp;{batteryUsedPct}%</Text>
                    <Text style={[
                      styles.energyRow,
                      { color: (remainingBatteryPct ?? 0) < 20 ? '#d32f2f' : '#388e3c', fontWeight: '600' },
                    ]}>
                      Battery after trip: {Math.max(0, remainingBatteryPct ?? 0)}%
                    </Text>

                    {/* Requirement 5: low remaining battery warnings */}
                    {(remainingBatteryPct ?? 0) < 0 && (
                      <Text style={styles.warnText}>⚠️ Not enough charge to complete this trip</Text>
                    )}
                    {(remainingBatteryPct ?? 0) >= 0 && (remainingBatteryPct ?? 0) < 20 && (
                      <Text style={styles.warnText}>⚠️ Low battery after arrival — plan a charge stop</Text>
                    )}

                    <Text style={styles.disclaimer}>
                      * Prototype estimate based on distance and vehicle efficiency.{'\n'}
                      Excludes traffic, terrain, and driving style.
                    </Text>
                  </View>
                )}

              </View>
            )}

            {/* ── Nearby Fuel & Charging — Start Area ── */}
            {distanceKm !== null && (() => {
              const startOrigin = (!useGPS && startLocationText) ? startLocationText : locationLabel;
              const fromLat2 = (!useGPS && startCoords) ? startCoords.lat : (userLocation?.lat ?? DEFAULT_REGION.latitude);
              const fromLng2 = (!useGPS && startCoords) ? startCoords.lng : (userLocation?.lng ?? DEFAULT_REGION.longitude);
              const hasAny = startPetrol.length > 0 || startEV.length > 0 || startEVArea.length > 0;
              return (
                <View style={styles.petrolBox}>
                  <Text style={styles.petrolTitle}>⛽⚡ Nearby Fuel & Charging — Start Area</Text>
                  {!hasAny ? (
                    <Text style={styles.petrolNone}>No nearby stations found for this start area.</Text>
                  ) : (
                    <>
                      {/* Petrol stations */}
                      {startPetrol.map((p) => (
                        <View key={p.id} style={styles.petrolCard}>
                          <Text style={styles.placeBadgePetrol}>⛽ Petrol Station</Text>
                          <Text style={styles.petrolCardName}>{p.name}</Text>
                          <Text style={styles.petrolCardMeta}>{p.brand}  ·  {p.area}</Text>
                          <TouchableOpacity
                            style={styles.petrolBtn}
                            onPress={() => Linking.openURL(mapsUrl(startOrigin, p.searchName))}
                          >
                            <Text style={styles.petrolBtnText}>🗺 Route from Start</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                      {/* EV stations — coordinate-based (real distance + availability) */}
                      {startEV.map((s) => {
                        const distKm = haversineKm(s.latitude, s.longitude, fromLat2, fromLng2);
                        return (
                          <View key={s._id} style={styles.evCard}>
                            <Text style={styles.placeBadgeEV}>⚡ EV Charging Station</Text>
                            <Text style={styles.petrolCardName}>{s.name}</Text>
                            <Text style={styles.petrolCardMeta}>
                              {s.operator}  ·  {s.maxPowerKw} kW  ·  {distKm.toFixed(1)} km away
                            </Text>
                            <Text style={[styles.petrolCardMeta, { color: s.isAvailable ? '#388e3c' : '#d32f2f', fontWeight: '600' }]}>
                              {s.isAvailable ? '✅ Available' : '❌ Currently Unavailable'}
                            </Text>
                            <TouchableOpacity
                              style={styles.evBtn}
                              onPress={() => Linking.openURL(coordsMapsUrl(startOrigin, s.latitude, s.longitude))}
                            >
                              <Text style={styles.petrolBtnText}>🗺 Route from Start</Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                      {/* EV stations — area-based (wider coverage fallback) */}
                      {startEVArea.map((s) => (
                        <View key={s.id} style={styles.evCard}>
                          <Text style={styles.placeBadgeEV}>⚡ EV Charging Station</Text>
                          <Text style={styles.petrolCardName}>{s.name}</Text>
                          <Text style={styles.petrolCardMeta}>{s.operator}  ·  {s.area}</Text>
                          <TouchableOpacity
                            style={styles.evBtn}
                            onPress={() => Linking.openURL(mapsUrl(startOrigin, s.searchName))}
                          >
                            <Text style={styles.petrolBtnText}>🗺 Route from Start</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </>
                  )}
                  <Text style={styles.disclaimer}>
                    * Petrol & EV: area-based suggestions.  Blue map pins = EV stations.{'\n'}Tap to open Google Maps.
                  </Text>
                </View>
              );
            })()}

            {/* ── Nearby Fuel & Charging — Destination Area ── */}
            {distanceKm !== null && (() => {
              const destLat = selectedCoords?.lat;
              const destLng = selectedCoords?.lng;
              const hasAny = destPetrol.length > 0 || destEV.length > 0 || destEVArea.length > 0;
              return (
                <View style={[styles.petrolBox, { marginTop: 8 }]}>
                  <Text style={styles.petrolTitle}>⛽⚡ Nearby Fuel & Charging — Destination Area</Text>
                  {!hasAny ? (
                    <Text style={styles.petrolNone}>No nearby stations found for this destination area.</Text>
                  ) : (
                    <>
                      {/* Petrol stations */}
                      {destPetrol.map((p) => (
                        <View key={p.id} style={styles.petrolCard}>
                          <Text style={styles.placeBadgePetrol}>⛽ Petrol Station</Text>
                          <Text style={styles.petrolCardName}>{p.name}</Text>
                          <Text style={styles.petrolCardMeta}>{p.brand}  ·  {p.area}</Text>
                          <TouchableOpacity
                            style={[styles.petrolBtn, styles.petrolBtnAlt]}
                            onPress={() => Linking.openURL(mapsUrl(destination, p.searchName))}
                          >
                            <Text style={styles.petrolBtnText}>🗺 Route from Destination</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                      {/* EV stations — coordinate-based (real distance + availability) */}
                      {destEV.map((s) => {
                        const distKm = (destLat && destLng)
                          ? haversineKm(s.latitude, s.longitude, destLat, destLng)
                          : 0;
                        return (
                          <View key={s._id} style={styles.evCard}>
                            <Text style={styles.placeBadgeEV}>⚡ EV Charging Station</Text>
                            <Text style={styles.petrolCardName}>{s.name}</Text>
                            <Text style={styles.petrolCardMeta}>
                              {s.operator}  ·  {s.maxPowerKw} kW  ·  {distKm.toFixed(1)} km away
                            </Text>
                            <Text style={[styles.petrolCardMeta, { color: s.isAvailable ? '#388e3c' : '#d32f2f', fontWeight: '600' }]}>
                              {s.isAvailable ? '✅ Available' : '❌ Currently Unavailable'}
                            </Text>
                            <TouchableOpacity
                              style={styles.evBtn}
                              onPress={() => Linking.openURL(coordsMapsUrl(destination, s.latitude, s.longitude))}
                            >
                              <Text style={styles.petrolBtnText}>🗺 Route from Destination</Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                      {/* EV stations — area-based (wider coverage fallback) */}
                      {destEVArea.map((s) => (
                        <View key={s.id} style={styles.evCard}>
                          <Text style={styles.placeBadgeEV}>⚡ EV Charging Station</Text>
                          <Text style={styles.petrolCardName}>{s.name}</Text>
                          <Text style={styles.petrolCardMeta}>{s.operator}  ·  {s.area}</Text>
                          <TouchableOpacity
                            style={styles.evBtn}
                            onPress={() => Linking.openURL(mapsUrl(destination, s.searchName))}
                          >
                            <Text style={styles.petrolBtnText}>🗺 Route from Destination</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </>
                  )}
                  <Text style={styles.disclaimer}>
                    * Petrol & EV: area-based suggestions.  Blue map pins = EV stations.{'\n'}Tap to open Google Maps.
                  </Text>
                </View>
              );
            })()}

            {/* Footer info */}
            <Text style={styles.stationCount}>
              {stations.length > 0
                ? `${stations.length} charging stations on map`
                : 'Loading stations...'}
            </Text>
            <Text style={styles.stationCount}>📍 From: {startLabel}</Text>
            {distanceKm === null && rangeKm !== null && (
              <Text style={styles.stationCount}>
                💡 Try: Pavilion KL, KLCC, Mid Valley, Sunway, Putrajaya, Melaka…
              </Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject },
  panelWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlayScroll: {
    maxHeight: SCREEN_HEIGHT * 0.52,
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
  },
  title: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 6 },
  profileBadge: { fontSize: 12, color: '#555', textAlign: 'center', marginBottom: 10 },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  toggleBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: '#e5e7eb' },
  toggleBtnActive: { backgroundColor: '#007AFF' },
  toggleText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  toggleTextActive: { color: '#fff' },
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
  rangeText: { fontSize: 16, fontWeight: '600' },
  routeText: { fontSize: 14, color: '#333' },
  okText: { color: '#388e3c', fontWeight: '600', fontSize: 14 },
  warnText: { color: '#d32f2f', fontWeight: '600', fontSize: 13 },
  hintText: { color: '#f57c00', fontSize: 13 },
  energyBox: {
    marginTop: 10, padding: 12, backgroundColor: '#f0f7ff',
    borderRadius: 10, gap: 4, borderWidth: 1, borderColor: '#c7dff7',
  },
  energyTitle: { fontSize: 13, fontWeight: '700', color: '#1a56a6', marginBottom: 2 },
  energyRow: { fontSize: 13, color: '#333' },
  disclaimer: { fontSize: 11, color: '#888', marginTop: 6, fontStyle: 'italic' },
  petrolBox: {
    marginTop: 10, padding: 12, backgroundColor: '#fffbea',
    borderRadius: 10, gap: 4, borderWidth: 1, borderColor: '#f5d97a',
  },
  petrolTitle: { fontSize: 13, fontWeight: '700', color: '#92620a', marginBottom: 6 },
  petrolNone: { fontSize: 12, color: '#888', fontStyle: 'italic' },
  // ── Petrol card ──
  petrolCard: {
    backgroundColor: '#fff9e6', borderRadius: 8, padding: 10,
    marginBottom: 8, borderWidth: 1, borderColor: '#f0c040',
  },
  petrolCardName: { fontSize: 13, fontWeight: '700', color: '#5a3e00' },
  petrolCardMeta: { fontSize: 12, color: '#7a5500', marginTop: 2, marginBottom: 6 },
  petrolBtnRow: { flexDirection: 'row', gap: 6 },
  petrolBtn: {
    paddingVertical: 7, paddingHorizontal: 12, borderRadius: 7,
    alignItems: 'center', backgroundColor: '#f59e0b', alignSelf: 'flex-start',
  },
  petrolBtnAlt: { backgroundColor: '#d97706' },
  petrolBtnText: { fontSize: 12, fontWeight: '600', color: '#fff' },
  placeBadgePetrol: {
    fontSize: 11, fontWeight: '700', color: '#92620a',
    backgroundColor: '#fef3c7', alignSelf: 'flex-start',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginBottom: 4,
  },
  // ── EV card ──
  evCard: {
    backgroundColor: '#f0fdf4', borderRadius: 8, padding: 10,
    marginBottom: 8, borderWidth: 1, borderColor: '#86efac',
  },
  evBtn: {
    paddingVertical: 7, paddingHorizontal: 12, borderRadius: 7,
    alignItems: 'center', backgroundColor: '#16a34a', alignSelf: 'flex-start',
  },
  placeBadgeEV: {
    fontSize: 11, fontWeight: '700', color: '#166534',
    backgroundColor: '#dcfce7', alignSelf: 'flex-start',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginBottom: 4,
  },
  stationCount: { marginTop: 8, fontSize: 11, color: '#999', textAlign: 'center' },
});
