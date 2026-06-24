import React from 'react';
import {
  View, Text, ScrollView, StatusBar, TouchableOpacity,
  StyleSheet, Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import { SensorCard } from '../components/SensorCard';
import { useSessionStore } from '../store/useSessionStore';

export const SettingsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();

  const kneeConnected = useSessionStore(s => s.kneeConnected);
  const vestConnected = useSessionStore(s => s.vestConnected);
  const simConnected = useSessionStore(s => s.simConnected);
  const isScanning = useSessionStore(s => s.isScanning);
  const triggerRescan = useSessionStore(s => s.triggerRescan);

  const kneeStatus = kneeConnected ? 'connected' : isScanning ? 'scanning' : 'disconnected';
  const vestStatus = vestConnected ? 'connected' : isScanning ? 'scanning' : 'disconnected';

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 12 }}>
          <Feather name="chevron-left" size={24} color={textSecondary} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: textPrimary }]}>Settings</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 60 }}>

        {/* ── BLE Sensor Connection ── */}
        <Text style={[styles.sectionLabel, { color: textTertiary }]}>SENSOR CONNECTION</Text>
        <View style={{ gap: 12, marginBottom: 24 }}>
          <SensorCard name="Knee Sensor" subtitle="Left Knee IMU · INSOLE_KNEE" icon="activity" status={kneeStatus} rssi={-52} />
          <SensorCard name="Smart Vest" subtitle="Chest IMU · INSOLE_VEST" icon="shield" status={vestStatus} rssi={-61} />
          {simConnected && <SensorCard name="Sim Server" subtitle="WebSocket simulation · localhost:8080" icon="server" status="connected" />}
        </View>

        <TouchableOpacity
          onPress={triggerRescan}
          disabled={isScanning}
          style={[styles.rescanBtn, { borderColor: colors.brand.primary + '50', backgroundColor: colors.brand.primaryMuted }]}
        >
          <Feather name="refresh-cw" size={14} color={colors.brand.primary} style={{ marginRight: 8 }} />
          <Text style={[styles.rescanText, { color: colors.brand.primary }]}>
            {isScanning ? 'Scanning for sensors…' : 'Rescan for Sensors'}
          </Text>
        </TouchableOpacity>

        {/* ── Connection Info ── */}
        <Text style={[styles.sectionLabel, { color: textTertiary, marginTop: 24 }]}>BLE CONFIGURATION</Text>
        <GlassCard style={{ marginBottom: 24 }} noPadding>
          {[
            { label: 'Knee Service UUID', value: '6E400001-B5A3…' },
            { label: 'Vest Service UUID', value: '12345678-1234…' },
            { label: 'Knee Packet Size', value: '28 bytes' },
            { label: 'Vest Sample Rate', value: '20 Hz' },
            { label: 'Reconnect Delay', value: '2 seconds' },
          ].map((item, i, arr) => (
            <View
              key={i}
              style={[styles.infoRow, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: bgSeparator }]}
            >
              <Text style={[styles.infoLabel, { color: textSecondary }]}>{item.label}</Text>
              <Text style={[styles.infoValue, { color: textTertiary }]}>{item.value}</Text>
            </View>
          ))}
        </GlassCard>

        {/* ── Developer ── */}
        <Text style={[styles.sectionLabel, { color: textTertiary }]}>DEVELOPER</Text>
        <GlassCard noPadding>
          {[
            { label: 'Sim Server', value: 'ws://localhost:8080', color: simConnected ? colors.semantic.success : textTertiary },
            { label: 'Data Mode', value: simConnected ? 'WEBSOCKET' : 'BLE', color: colors.brand.primary },
            { label: 'App Version', value: 'v1.0.0', color: textTertiary },
          ].map((item, i, arr) => (
            <View
              key={i}
              style={[styles.infoRow, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: bgSeparator }]}
            >
              <Text style={[styles.infoLabel, { color: textSecondary }]}>{item.label}</Text>
              <Text style={[styles.infoValue, { color: item.color }]}>{item.value}</Text>
            </View>
          ))}
        </GlassCard>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 16 },
  title: { fontSize: typography.sizes.title2, fontWeight: '700' },
  sectionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12, marginLeft: 4 },
  rescanBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 14, borderRadius: borderRadius.full, borderWidth: 1,
  },
  rescanText: { fontSize: typography.sizes.subhead, fontWeight: '600' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  infoLabel: { fontSize: typography.sizes.subhead, fontWeight: '500' },
  infoValue: { fontSize: typography.sizes.footnote, fontWeight: '500' },
});
