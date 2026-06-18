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

interface VehicleProfile {
  name: string;
  batteryCapacityKwh: string;
  efficiencyKmPerKwh: string;
}

const STORAGE_KEY = 'vehicleProfile';

const PRESETS = [
  { name: 'Proton e.MAS 7',  batteryCapacityKwh: '77.8', efficiencyKmPerKwh: '5.5' },
  { name: 'Tesla Model 3',   batteryCapacityKwh: '75',   efficiencyKmPerKwh: '6.1' },
  { name: 'BMW iX',          batteryCapacityKwh: '111',  efficiencyKmPerKwh: '5.0' },
  { name: 'Volvo EX30',      batteryCapacityKwh: '64',   efficiencyKmPerKwh: '6.3' },
  { name: 'Chery Omoda E5',  batteryCapacityKwh: '61',   efficiencyKmPerKwh: '5.8' },
];

export default function ProfileScreen() {
  const [form, setForm] = useState<VehicleProfile>({
    name: '', batteryCapacityKwh: '', efficiencyKmPerKwh: '',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const p = JSON.parse(stored);
        setForm({
          name: p.name ?? '',
          batteryCapacityKwh: String(p.batteryCapacityKwh ?? ''),
          efficiencyKmPerKwh: String(p.efficiencyKmPerKwh ?? ''),
        });
      }
    } catch (_) {}
  };

  const saveProfile = async () => {
    const capacity = parseFloat(form.batteryCapacityKwh);
    const efficiency = parseFloat(form.efficiencyKmPerKwh);

    if (!form.name.trim()) return Alert.alert('Missing name', 'Enter your vehicle name.');
    if (isNaN(capacity) || capacity <= 0) return Alert.alert('Invalid capacity', 'Enter battery capacity in kWh.');
    if (isNaN(efficiency) || efficiency <= 0) return Alert.alert('Invalid efficiency', 'Enter efficiency in km/kWh.');

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({
      name: form.name.trim(),
      batteryCapacityKwh: capacity,
      efficiencyKmPerKwh: efficiency,
    }));

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    Alert.alert('Saved!', 'Vehicle profile saved. Head back to the map to plan your trip.');
  };

  const fullRange =
    form.batteryCapacityKwh && form.efficiencyKmPerKwh
      ? (parseFloat(form.batteryCapacityKwh) * parseFloat(form.efficiencyKmPerKwh)).toFixed(0)
      : null;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Vehicle Profile</Text>
        <Text style={styles.subtitle}>
          Save your EV specs so the trip planner can calculate accurate range estimates.
        </Text>

        <Text style={styles.sectionLabel}>Quick Fill – Common EVs in Malaysia</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetRow}>
          {PRESETS.map((p) => (
            <TouchableOpacity
              key={p.name}
              style={[styles.presetChip, form.name === p.name && styles.presetChipActive]}
              onPress={() => setForm({ name: p.name, batteryCapacityKwh: p.batteryCapacityKwh, efficiencyKmPerKwh: p.efficiencyKmPerKwh })}
            >
              <Text style={[styles.presetText, form.name === p.name && styles.presetTextActive]}>
                {p.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Vehicle Name / Model</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Proton e.MAS 7"
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
          />

          <Text style={styles.fieldLabel}>Battery Capacity (kWh)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 77.8"
            keyboardType="numeric"
            value={form.batteryCapacityKwh}
            onChangeText={(v) => setForm({ ...form, batteryCapacityKwh: v })}
          />

          <Text style={styles.fieldLabel}>Efficiency (km / kWh)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 5.5"
            keyboardType="numeric"
            value={form.efficiencyKmPerKwh}
            onChangeText={(v) => setForm({ ...form, efficiencyKmPerKwh: v })}
          />

          {fullRange && (
            <View style={styles.previewBox}>
              <Text style={styles.previewText}>📊 Full charge range: ~{fullRange} km</Text>
            </View>
          )}
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={saveProfile}>
          <Text style={styles.saveButtonText}>{saved ? '✅ Saved!' : 'Save Profile'}</Text>
        </TouchableOpacity>

        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>ℹ️ How is range calculated?</Text>
          <Text style={styles.infoText}>
            Range = Battery (kWh) × Efficiency (km/kWh) × Battery % ÷ 100{'\n\n'}
            Example: 77.8 kWh × 5.5 km/kWh × 80% = ~342 km
          </Text>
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
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8,
    padding: 11, backgroundColor: '#f9fafb', fontSize: 14,
  },
  previewBox: {
    marginTop: 16, backgroundColor: '#f0fdf4', borderRadius: 8,
    padding: 12, borderLeftWidth: 4, borderLeftColor: '#22c55e',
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
