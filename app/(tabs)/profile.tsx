import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView, Platform,
  ScrollView,
  StyleSheet,
  Text, TextInput, TouchableOpacity,
  View,
} from 'react-native';

type VehicleType = 'electric' | 'hybrid';

interface VehicleProfile {
  name: string;
  vehicleType: VehicleType;
  batteryCapacityKwh: string;
  efficiencyKmPerKwh: string;
  fuelTankL: string;
  fuelEfficiencyKmL: string;
}

const STORAGE_KEY = 'vehicleProfile';

const E = 'electric' as VehicleType;
const H = 'hybrid'  as VehicleType;

// ─── Electric Vehicles (BEV) available in Malaysia ───────────────────────────
const PRESETS_EV = [
  // Proton
  { name: 'Proton e.MAS 7',           vehicleType: E, batteryCapacityKwh: '77.8', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Tesla
  { name: 'Tesla Model 3 SR',         vehicleType: E, batteryCapacityKwh: '60',   efficiencyKmPerKwh: '6.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Tesla Model 3 LR',         vehicleType: E, batteryCapacityKwh: '75',   efficiencyKmPerKwh: '6.1', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Tesla Model Y LR',         vehicleType: E, batteryCapacityKwh: '75',   efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  // BYD
  { name: 'BYD Atto 3',               vehicleType: E, batteryCapacityKwh: '60.5', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'BYD Seal',                 vehicleType: E, batteryCapacityKwh: '82.6', efficiencyKmPerKwh: '6.0', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'BYD Dolphin',              vehicleType: E, batteryCapacityKwh: '44.9', efficiencyKmPerKwh: '6.2', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Chery
  { name: 'Chery Omoda E5',           vehicleType: E, batteryCapacityKwh: '61',   efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  // BMW
  { name: 'BMW iX xDrive40',          vehicleType: E, batteryCapacityKwh: '76.6', efficiencyKmPerKwh: '5.6', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'BMW iX xDrive50',          vehicleType: E, batteryCapacityKwh: '111.5',efficiencyKmPerKwh: '5.0', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'BMW i4 eDrive40',          vehicleType: E, batteryCapacityKwh: '83.9', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'BMW iX1 xDrive30',         vehicleType: E, batteryCapacityKwh: '66.5', efficiencyKmPerKwh: '5.7', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'BMW iX3 M Sport',          vehicleType: E, batteryCapacityKwh: '80',   efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Volvo
  { name: 'Volvo EX30',               vehicleType: E, batteryCapacityKwh: '64',   efficiencyKmPerKwh: '6.3', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Volvo EX40',               vehicleType: E, batteryCapacityKwh: '82',   efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Mercedes
  { name: 'Mercedes EQA 250+',        vehicleType: E, batteryCapacityKwh: '70.5', efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Mercedes EQB 350',         vehicleType: E, batteryCapacityKwh: '66.5', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Mercedes EQE 350+',        vehicleType: E, batteryCapacityKwh: '90.6', efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Mercedes EQS 450+',        vehicleType: E, batteryCapacityKwh: '107.8',efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Hyundai & Kia
  { name: 'Hyundai Ioniq 5',          vehicleType: E, batteryCapacityKwh: '77.4', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Hyundai Ioniq 6',          vehicleType: E, batteryCapacityKwh: '77.4', efficiencyKmPerKwh: '6.3', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Kia EV6',                  vehicleType: E, batteryCapacityKwh: '77.4', efficiencyKmPerKwh: '5.6', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Kia EV9',                  vehicleType: E, batteryCapacityKwh: '99.8', efficiencyKmPerKwh: '5.0', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Audi & Porsche
  { name: 'Audi Q8 e-tron',           vehicleType: E, batteryCapacityKwh: '114',  efficiencyKmPerKwh: '4.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Porsche Taycan',           vehicleType: E, batteryCapacityKwh: '93.4', efficiencyKmPerKwh: '4.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Zeekr, MG, Smart
  { name: 'Zeekr X',                  vehicleType: E, batteryCapacityKwh: '66',   efficiencyKmPerKwh: '5.9', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'MG4',                      vehicleType: E, batteryCapacityKwh: '64',   efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Smart #1',                 vehicleType: E, batteryCapacityKwh: '66',   efficiencyKmPerKwh: '5.7', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Smart #3',                 vehicleType: E, batteryCapacityKwh: '66',   efficiencyKmPerKwh: '5.6', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Honda, Toyota, Lexus EVs
  { name: 'Honda e:N1',               vehicleType: E, batteryCapacityKwh: '68.8', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Lexus RZ450e',             vehicleType: E, batteryCapacityKwh: '71.4', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Toyota bZ4X',              vehicleType: E, batteryCapacityKwh: '71.4', efficiencyKmPerKwh: '5.5', fuelTankL: '', fuelEfficiencyKmL: '' },
  // VW & Polestar
  { name: 'Volkswagen ID.4',          vehicleType: E, batteryCapacityKwh: '77',   efficiencyKmPerKwh: '5.6', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Polestar 2',               vehicleType: E, batteryCapacityKwh: '78',   efficiencyKmPerKwh: '5.8', fuelTankL: '', fuelEfficiencyKmL: '' },
  // Others
  { name: 'Mini Countryman SE',       vehicleType: E, batteryCapacityKwh: '54.2', efficiencyKmPerKwh: '6.0', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'GWM Ora Good Cat',         vehicleType: E, batteryCapacityKwh: '63',   efficiencyKmPerKwh: '6.0', fuelTankL: '', fuelEfficiencyKmL: '' },
  { name: 'Neta V',                   vehicleType: E, batteryCapacityKwh: '40.7', efficiencyKmPerKwh: '6.0', fuelTankL: '', fuelEfficiencyKmL: '' },
];

// ─── Hybrid Vehicles (HEV / PHEV) available in Malaysia ──────────────────────
const PRESETS_HYBRID = [
  // Honda HEV
  { name: 'Honda City e:HEV',          vehicleType: H, batteryCapacityKwh: '1.3',  efficiencyKmPerKwh: '3.0', fuelTankL: '40', fuelEfficiencyKmL: '22' },
  { name: 'Honda HR-V e:HEV',          vehicleType: H, batteryCapacityKwh: '1.3',  efficiencyKmPerKwh: '3.0', fuelTankL: '40', fuelEfficiencyKmL: '20' },
  { name: 'Honda Accord e:HEV',        vehicleType: H, batteryCapacityKwh: '1.3',  efficiencyKmPerKwh: '3.0', fuelTankL: '47', fuelEfficiencyKmL: '18' },
  // Toyota HEV
  { name: 'Toyota Camry Hybrid',        vehicleType: H, batteryCapacityKwh: '1.6',  efficiencyKmPerKwh: '3.0', fuelTankL: '50', fuelEfficiencyKmL: '18' },
  { name: 'Toyota Corolla Cross Hybrid',vehicleType: H, batteryCapacityKwh: '1.6',  efficiencyKmPerKwh: '3.0', fuelTankL: '43', fuelEfficiencyKmL: '20' },
  { name: 'Toyota RAV4 Hybrid',         vehicleType: H, batteryCapacityKwh: '2.5',  efficiencyKmPerKwh: '3.0', fuelTankL: '55', fuelEfficiencyKmL: '16' },
  // Perodua HEV
  { name: 'Perodua Ativa Hybrid',       vehicleType: H, batteryCapacityKwh: '0.8',  efficiencyKmPerKwh: '3.0', fuelTankL: '36', fuelEfficiencyKmL: '22' },
  // Lexus HEV
  { name: 'Lexus ES 300h',              vehicleType: H, batteryCapacityKwh: '1.6',  efficiencyKmPerKwh: '3.0', fuelTankL: '50', fuelEfficiencyKmL: '18' },
  { name: 'Lexus UX 300h',              vehicleType: H, batteryCapacityKwh: '2.1',  efficiencyKmPerKwh: '3.0', fuelTankL: '43', fuelEfficiencyKmL: '20' },
  { name: 'Lexus NX 350h',              vehicleType: H, batteryCapacityKwh: '1.9',  efficiencyKmPerKwh: '3.0', fuelTankL: '55', fuelEfficiencyKmL: '17' },
  { name: 'Lexus RX 350h',              vehicleType: H, batteryCapacityKwh: '1.9',  efficiencyKmPerKwh: '3.0', fuelTankL: '55', fuelEfficiencyKmL: '16' },
  // Lexus PHEV
  { name: 'Lexus NX 450h+ (PHEV)',      vehicleType: H, batteryCapacityKwh: '18.1', efficiencyKmPerKwh: '4.5', fuelTankL: '55', fuelEfficiencyKmL: '12' },
  // BMW PHEV
  { name: 'BMW 330e (PHEV)',            vehicleType: H, batteryCapacityKwh: '12',   efficiencyKmPerKwh: '4.2', fuelTankL: '40', fuelEfficiencyKmL: '15' },
  { name: 'BMW 530e (PHEV)',            vehicleType: H, batteryCapacityKwh: '12',   efficiencyKmPerKwh: '4.2', fuelTankL: '46', fuelEfficiencyKmL: '15' },
  { name: 'BMW X5 45e (PHEV)',          vehicleType: H, batteryCapacityKwh: '24',   efficiencyKmPerKwh: '4.0', fuelTankL: '83', fuelEfficiencyKmL: '10' },
  // Volvo PHEV
  { name: 'Volvo XC60 T8 (PHEV)',      vehicleType: H, batteryCapacityKwh: '18.8', efficiencyKmPerKwh: '4.5', fuelTankL: '71', fuelEfficiencyKmL: '12' },
  { name: 'Volvo S90 T8 (PHEV)',       vehicleType: H, batteryCapacityKwh: '14.1', efficiencyKmPerKwh: '4.5', fuelTankL: '71', fuelEfficiencyKmL: '12' },
  // Mercedes PHEV
  { name: 'Mercedes C300e (PHEV)',      vehicleType: H, batteryCapacityKwh: '25.4', efficiencyKmPerKwh: '4.5', fuelTankL: '50', fuelEfficiencyKmL: '14' },
  // Porsche PHEV
  { name: 'Porsche Cayenne E-Hybrid',  vehicleType: H, batteryCapacityKwh: '25.9', efficiencyKmPerKwh: '4.0', fuelTankL: '90', fuelEfficiencyKmL: '10' },
];

const EMPTY: VehicleProfile = {
  name: '', vehicleType: 'electric',
  batteryCapacityKwh: '', efficiencyKmPerKwh: '',
  fuelTankL: '', fuelEfficiencyKmL: '',
};

export default function ProfileScreen() {
  const [form, setForm] = useState<VehicleProfile>(EMPTY);
  const [saved, setSaved] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const p = JSON.parse(stored);
        setForm({
          name:               p.name ?? '',
          vehicleType:        p.vehicleType ?? 'electric',
          batteryCapacityKwh: String(p.batteryCapacityKwh ?? ''),
          efficiencyKmPerKwh: String(p.efficiencyKmPerKwh ?? ''),
          fuelTankL:          String(p.fuelTankL ?? ''),
          fuelEfficiencyKmL:  String(p.fuelEfficiencyKmL ?? ''),
        });
      }
    } catch (_) {}
  };

  const saveProfile = async () => {
    const capacity  = parseFloat(form.batteryCapacityKwh);
    const efficiency = parseFloat(form.efficiencyKmPerKwh);

    if (!form.name.trim()) return Alert.alert('Missing name', 'Enter your vehicle name.');
    if (isNaN(capacity) || capacity <= 0) return Alert.alert('Invalid capacity', 'Enter battery capacity in kWh.');
    if (isNaN(efficiency) || efficiency <= 0) return Alert.alert('Invalid efficiency', 'Enter efficiency in km/kWh.');

    if (form.vehicleType === 'hybrid') {
      const tank = parseFloat(form.fuelTankL);
      const fuelEff = parseFloat(form.fuelEfficiencyKmL);
      if (isNaN(tank) || tank <= 0) return Alert.alert('Invalid fuel tank', 'Enter fuel tank size in litres.');
      if (isNaN(fuelEff) || fuelEff <= 0) return Alert.alert('Invalid fuel efficiency', 'Enter fuel efficiency in km/L.');
    }

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({
      name:               form.name.trim(),
      vehicleType:        form.vehicleType,
      batteryCapacityKwh: capacity,
      efficiencyKmPerKwh: efficiency,
      fuelTankL:          form.vehicleType === 'hybrid' ? parseFloat(form.fuelTankL) : 0,
      fuelEfficiencyKmL:  form.vehicleType === 'hybrid' ? parseFloat(form.fuelEfficiencyKmL) : 0,
    }));

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    Alert.alert('Saved!', 'Vehicle profile saved. Head back to the map to plan your trip.');
  };

  const isHybrid = form.vehicleType === 'hybrid';
  const activePresets = isHybrid ? PRESETS_HYBRID : PRESETS_EV;

  const electricRange =
    form.batteryCapacityKwh && form.efficiencyKmPerKwh
      ? (parseFloat(form.batteryCapacityKwh) * parseFloat(form.efficiencyKmPerKwh)).toFixed(0)
      : null;

  const fuelRange =
    isHybrid && form.fuelTankL && form.fuelEfficiencyKmL
      ? (parseFloat(form.fuelTankL) * parseFloat(form.fuelEfficiencyKmL)).toFixed(0)
      : null;

  const totalRange =
    electricRange && (!isHybrid || fuelRange)
      ? (parseFloat(electricRange) + (fuelRange ? parseFloat(fuelRange) : 0)).toFixed(0)
      : null;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Vehicle Profile</Text>
        <Text style={styles.subtitle}>
          Save your vehicle specs so the trip planner can calculate accurate range estimates.
        </Text>

        {/* Vehicle Type Toggle */}
        <Text style={styles.sectionLabel}>Vehicle Type</Text>
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, !isHybrid && styles.toggleBtnActive]}
            onPress={() => setForm({ ...EMPTY, vehicleType: 'electric' })}
          >
            <Text style={[styles.toggleText, !isHybrid && styles.toggleTextActive]}>⚡ Electric (BEV)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, isHybrid && styles.toggleBtnActive]}
            onPress={() => setForm({ ...EMPTY, vehicleType: 'hybrid' })}
          >
            <Text style={[styles.toggleText, isHybrid && styles.toggleTextActive]}>⛽ Hybrid (HEV/PHEV)</Text>
          </TouchableOpacity>
        </View>

        {/* Presets */}
        <Text style={styles.sectionLabel}>
          {isHybrid ? 'Quick Fill – Common Hybrids in Malaysia' : 'Quick Fill – Common EVs in Malaysia'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetRow}>
          {activePresets.map((p) => (
            <TouchableOpacity
              key={p.name}
              style={[styles.presetChip, form.name === p.name && styles.presetChipActive]}
              onPress={() => setForm({ ...p })}
            >
              <Text style={[styles.presetText, form.name === p.name && styles.presetTextActive]}>
                {p.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Form Fields */}
        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Vehicle Name / Model</Text>
          <TextInput
            style={styles.input}
            placeholder={isHybrid ? 'e.g. Honda City e:HEV' : 'e.g. Proton e.MAS 7'}
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
          />

          <View style={styles.sectionDivider}>
            <Text style={styles.sectionDividerText}>⚡ Electric / Battery</Text>
          </View>

          <Text style={styles.fieldLabel}>Battery Capacity (kWh)</Text>
          <TextInput
            style={styles.input}
            placeholder={isHybrid ? 'e.g. 1.3 (HEV) or 12 (PHEV)' : 'e.g. 77.8'}
            keyboardType="numeric"
            value={form.batteryCapacityKwh}
            onChangeText={(v) => setForm({ ...form, batteryCapacityKwh: v })}
          />

          <Text style={styles.fieldLabel}>Electric Efficiency (km / kWh)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 5.5"
            keyboardType="numeric"
            value={form.efficiencyKmPerKwh}
            onChangeText={(v) => setForm({ ...form, efficiencyKmPerKwh: v })}
          />

          {/* Fuel fields — only for hybrid */}
          {isHybrid && (
            <>
              <View style={styles.sectionDivider}>
                <Text style={styles.sectionDividerText}>⛽ Fuel / Petrol</Text>
              </View>

              <Text style={styles.fieldLabel}>Fuel Tank Size (litres)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 40"
                keyboardType="numeric"
                value={form.fuelTankL}
                onChangeText={(v) => setForm({ ...form, fuelTankL: v })}
              />

              <Text style={styles.fieldLabel}>Fuel Efficiency (km / litre)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 22"
                keyboardType="numeric"
                value={form.fuelEfficiencyKmL}
                onChangeText={(v) => setForm({ ...form, fuelEfficiencyKmL: v })}
              />
            </>
          )}

          {/* Range Preview */}
          {totalRange && (
            <View style={styles.previewBox}>
              {isHybrid ? (
                <>
                  <Text style={styles.previewText}>⚡ Electric range: ~{electricRange} km</Text>
                  {fuelRange && <Text style={styles.previewText}>⛽ Fuel range: ~{fuelRange} km</Text>}
                  <Text style={[styles.previewText, { marginTop: 4, fontSize: 15 }]}>
                    🚗 Total range: ~{totalRange} km
                  </Text>
                </>
              ) : (
                <Text style={styles.previewText}>📊 Full charge range: ~{totalRange} km</Text>
              )}
            </View>
          )}
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={saveProfile}>
          <Text style={styles.saveButtonText}>{saved ? '✅ Saved!' : 'Save Profile'}</Text>
        </TouchableOpacity>

        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>ℹ️ How is range calculated?</Text>
          {isHybrid ? (
            <Text style={styles.infoText}>
              Electric range = Battery (kWh) × Efficiency (km/kWh) × Battery %{'\n'}
              Fuel range = Tank (L) × Fuel efficiency (km/L) × Fuel %{'\n'}
              Total = Electric + Fuel range{'\n\n'}
              Example (BMW 530e at 80% battery, full tank):{'\n'}
              12 kWh × 4.2 × 80% + 46L × 15 = ~731 km
            </Text>
          ) : (
            <Text style={styles.infoText}>
              Range = Battery (kWh) × Efficiency (km/kWh) × Battery % ÷ 100{'\n\n'}
              Example: 77.8 kWh × 5.5 km/kWh × 80% = ~342 km
            </Text>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f8' },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1a1a2e', marginTop: 10 },
  subtitle: { fontSize: 14, color: '#555', marginTop: 6, marginBottom: 20, lineHeight: 20 },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: '#444', marginBottom: 8 },

  toggleRow: { flexDirection: 'row', marginBottom: 20, gap: 10 },
  toggleBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center',
    backgroundColor: '#e5e7eb', borderWidth: 2, borderColor: 'transparent',
  },
  toggleBtnActive: { backgroundColor: '#007AFF', borderColor: '#0055cc' },
  toggleText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  toggleTextActive: { color: '#fff' },

  presetRow: { marginBottom: 20 },
  presetChip: {
    backgroundColor: '#e0e7ff', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 8, marginRight: 8,
  },
  presetChipActive: { backgroundColor: '#007AFF' },
  presetText: { fontSize: 13, color: '#374151' },
  presetTextActive: { color: '#fff', fontWeight: '600' },

  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, elevation: 3, marginBottom: 16,
  },
  sectionDivider: {
    marginTop: 16, marginBottom: 4,
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingBottom: 6,
  },
  sectionDividerText: { fontSize: 13, fontWeight: '700', color: '#6b7280' },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8,
    padding: 11, backgroundColor: '#f9fafb', fontSize: 14,
  },
  previewBox: {
    marginTop: 16, backgroundColor: '#f0fdf4', borderRadius: 8,
    padding: 12, borderLeftWidth: 4, borderLeftColor: '#22c55e', gap: 4,
  },
  previewText: { fontSize: 14, color: '#166534', fontWeight: '600' },

  saveButton: {
    backgroundColor: '#007AFF', padding: 15, borderRadius: 12,
    alignItems: 'center', marginBottom: 20,
  },
  saveButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  infoBox: {
    backgroundColor: '#eff6ff', borderRadius: 12, padding: 16,
    borderLeftWidth: 4, borderLeftColor: '#3b82f6',
  },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#1e40af', marginBottom: 6 },
  infoText: { fontSize: 13, color: '#374151', lineHeight: 20 },
});
