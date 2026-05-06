import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Switch,
  Pressable,
} from 'react-native';
import { useDeviceStore } from '../store/useDeviceStore';
import { DeviceStatusCard } from '../components/DeviceStatusCard';
import { SectionHeader } from '../components/SectionHeader';
import { theme } from '../theme';

const THRESHOLDS = [
  { key: 'fatigue_amber', label: 'Fatigue Amber Alert', value: 0.70, min: 0.5, max: 0.9, step: 0.05 },
  { key: 'fatigue_red', label: 'Fatigue Red Alert', value: 0.85, min: 0.7, max: 1.0, step: 0.05 },
  { key: 'gsi_floor', label: 'GSI Alert Threshold', value: 0.85, min: 0.7, max: 1.0, step: 0.05 },
  { key: 'loading_rate', label: 'Heel Loading Rate (BW/s)', value: 70, min: 40, max: 100, step: 5 },
];

const SETTINGS = [
  { key: 'push_alerts', label: 'Push Alerts to Coach', defaultValue: true },
  { key: 'haptic', label: 'Haptic Feedback', defaultValue: true },
  { key: 'auto_record', label: 'Auto-Record on Connect', defaultValue: false },
  { key: 'dark_mode', label: 'Dark Mode (Always On)', defaultValue: true },
];

interface ThresholdRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

// Simple custom slider using pressable steps
const ThresholdRow: React.FC<ThresholdRowProps> = ({ label, value, min, max, step }) => {
  const [current, setCurrent] = useState(value);
  const pct = ((current - min) / (max - min)) * 100;

  const decrement = () => {
    if (current > min) setCurrent(parseFloat((current - step).toFixed(2)));
  };
  const increment = () => {
    if (current < max) setCurrent(parseFloat((current + step).toFixed(2)));
  };

  return (
    <View style={styles.thresholdRow}>
      <View style={styles.thresholdLabelRow}>
        <Text style={styles.thresholdLabel}>{label}</Text>
        <Text style={styles.thresholdValue}>{current}</Text>
      </View>
      <View style={styles.sliderRow}>
        <Pressable onPress={decrement} android_ripple={null} style={styles.sliderBtn}>
          <Text style={styles.sliderBtnText}>−</Text>
        </Pressable>
        <View style={styles.sliderTrack}>
          <View style={[styles.sliderFill, { width: `${pct}%` }]} />
          <View style={[styles.sliderThumb, { left: `${pct}%` as any }]} />
        </View>
        <Pressable onPress={increment} android_ripple={null} style={styles.sliderBtn}>
          <Text style={styles.sliderBtnText}>+</Text>
        </Pressable>
      </View>
      <View style={styles.sliderRangeRow}>
        <Text style={styles.sliderRangeText}>{min}</Text>
        <Text style={styles.sliderRangeText}>{max}</Text>
      </View>
    </View>
  );
};

export const ProfileScreen: React.FC = () => {
  const { insoleConnected, kneeConnected, vestConnected, insoleBattery, kneeBattery, vestBattery } = useDeviceStore();
  const [settingValues, setSettingValues] = useState<Record<string, boolean>>(
    Object.fromEntries(SETTINGS.map(s => [s.key, s.defaultValue]))
  );

  const toggleSetting = (key: string) => {
    setSettingValues(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Profile Header ── */}
      <View style={styles.profileHeader}>
        {/* Avatar */}
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitials}>AR</Text>
        </View>

        {/* Name + sport */}
        <Text style={styles.profileName}>Alex Runner</Text>
        <Text style={styles.profileSport}>Track & Field · Varsity A</Text>

        {/* Stats strip */}
        <View style={styles.statsStrip}>
          {[
            { label: 'SESSIONS', value: '47' },
            { label: 'DISTANCE', value: '312km' },
            { label: 'BEST GSI', value: '0.98' },
            { label: 'AVG RISK', value: '32%' },
          ].map((stat, i) => (
            <React.Fragment key={stat.label}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
              {i < 3 && <View style={styles.statDivider} />}
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* Thin separator */}
      <View style={styles.separator} />

      {/* ── Connected Devices ── */}
      <View style={styles.section}>
        <SectionHeader title="Connected Devices" subtitle="BLE 5.0 devices" />
        <DeviceStatusCard
          name="Smart Insole"
          icon="activity"
          connected={insoleConnected}
          battery={insoleBattery}
          lastSync="just now"
        />
        <DeviceStatusCard
          name="Knee Module"
          icon="wind"
          connected={kneeConnected}
          battery={kneeBattery}
          lastSync="just now"
        />
        <DeviceStatusCard
          name="Smart Vest"
          icon="heart"
          connected={vestConnected}
          battery={vestBattery}
          lastSync="just now"
        />
      </View>

      {/* ── Alert Thresholds ── */}
      <View style={styles.section}>
        <SectionHeader title="Alert Thresholds" subtitle="Tap +/− to adjust" />
        {THRESHOLDS.map(({ key: thKey, ...tProps }) => (
          <ThresholdRow key={thKey} {...tProps} />
        ))}
      </View>

      {/* ── Preferences ── */}
      <View style={styles.section}>
        <SectionHeader title="Preferences" />
        {SETTINGS.map((setting, i) => (
          <View key={setting.key}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>{setting.label}</Text>
              <Switch
                value={settingValues[setting.key]}
                onValueChange={() => toggleSetting(setting.key)}
                trackColor={{
                  false: theme.colors.line.default,
                  true: theme.colors.brand.primary + '60',
                }}
                thumbColor={
                  settingValues[setting.key]
                    ? theme.colors.brand.primary
                    : theme.colors.text.tertiary
                }
                ios_backgroundColor={theme.colors.line.default}
              />
            </View>
            {i < SETTINGS.length - 1 && <View style={styles.settingSeparator} />}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: theme.colors.bg.base,
  },
  content: {
    paddingBottom: 100,
    paddingTop: 60,
  },
  profileHeader: {
    alignItems: 'center',
    paddingHorizontal: theme.space[5],
    paddingBottom: theme.space[6],
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.bg.elevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.space[4],
    borderWidth: 1,
    borderColor: theme.colors.line.emphasis,
    ...theme.shadow.md,
  },
  avatarInitials: {
    fontSize: theme.type.size.xl,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
  },
  profileName: {
    fontSize: theme.type.size.xxl,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
    letterSpacing: theme.type.tracking.tight,
    marginBottom: theme.space[1],
  },
  profileSport: {
    fontSize: theme.type.size.sm,
    color: theme.colors.text.secondary,
    marginBottom: theme.space[5],
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.bg.surface,
    borderWidth: 1,
    borderColor: theme.colors.line.default,
    borderRadius: 10,
    paddingVertical: theme.space[4],
    paddingHorizontal: theme.space[4],
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: theme.type.size.lg,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: theme.colors.line.default,
  },
  separator: {
    height: 1,
    backgroundColor: theme.colors.line.subtle,
    marginHorizontal: theme.space[5],
    marginBottom: theme.space[6],
  },
  section: {
    paddingHorizontal: theme.space[5],
    marginBottom: theme.space[6],
  },
  thresholdRow: {
    marginBottom: theme.space[5],
  },
  thresholdLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.space[3],
  },
  thresholdLabel: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.medium,
    color: theme.colors.text.primary,
  },
  thresholdValue: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.accent,
    fontVariant: ['tabular-nums'],
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  sliderBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.bg.elevated,
    borderWidth: 1,
    borderColor: theme.colors.line.emphasis,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sliderBtnText: {
    fontSize: theme.type.size.md,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
  },
  sliderTrack: {
    flex: 1,
    height: 4,
    backgroundColor: theme.colors.bg.elevated,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    backgroundColor: theme.colors.brand.primary,
    borderRadius: 2,
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    marginLeft: -10,
    top: -8,
    ...theme.shadow.md,
  },
  sliderRangeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.space[1],
  },
  sliderRangeText: {
    fontSize: theme.type.size.micro,
    color: theme.colors.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.space[3],
  },
  settingLabel: {
    fontSize: theme.type.size.sm,
    color: theme.colors.text.primary,
    fontWeight: theme.type.weight.medium,
  },
  settingSeparator: {
    height: 1,
    backgroundColor: theme.colors.line.subtle,
  },
});
