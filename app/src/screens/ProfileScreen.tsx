import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../theme';
import { DeviceStatusCard } from '../components/DeviceStatusCard';
import { useDeviceStore } from '../store/useDeviceStore';

export const ProfileScreen = () => {
  const { insoleConnected, kneeConnected, vestConnected, insoleBattery, kneeBattery, vestBattery } = useDeviceStore();
  
  const [coachNotifications, setCoachNotifications] = useState(true);
  const [hapticFeedback, setHapticFeedback] = useState(true);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>AR</Text>
          </View>
          <Text style={styles.name}>Alex Runner</Text>
          <Text style={styles.meta}>Track & Field • Varsity A</Text>
          
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>142</Text>
              <Text style={styles.statLabel}>Sessions</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>480km</Text>
              <Text style={styles.statLabel}>Distance</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>0.98</Text>
              <Text style={styles.statLabel}>Best GSI</Text>
            </View>
          </View>
        </View>

        {/* Connected Devices */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Connected Devices</Text>
          <DeviceStatusCard 
            name="Smart Insole" 
            icon="footsteps" 
            connected={insoleConnected} 
            battery={insoleBattery} 
            lastSync="2 mins ago" 
          />
          <DeviceStatusCard 
            name="Knee Module" 
            icon="analytics" 
            connected={kneeConnected} 
            battery={kneeBattery} 
            lastSync="2 mins ago" 
          />
          <DeviceStatusCard 
            name="Smart Vest" 
            icon="heart" 
            connected={vestConnected} 
            battery={vestBattery} 
            lastSync="1 hour ago" 
          />
        </View>

        {/* Threshold Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alert Thresholds</Text>
          <View style={styles.settingsCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Fatigue Alert Threshold</Text>
              <Text style={styles.settingValue}>0.70</Text>
            </View>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>GSI Alert Threshold</Text>
              <Text style={styles.settingValue}>0.85</Text>
            </View>
            <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.settingLabel}>Asymmetry Alert %</Text>
              <Text style={styles.settingValue}>15%</Text>
            </View>
          </View>
          <Text style={styles.settingHint}>Use sliders to adjust thresholds (Coming soon)</Text>
        </View>

        {/* App Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Settings</Text>
          <View style={styles.settingsCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Coach Notifications</Text>
              <Switch 
                value={coachNotifications} 
                onValueChange={setCoachNotifications} 
                trackColor={{ false: theme.colors.surface, true: theme.colors.primary }}
                thumbColor={theme.colors.textPrimary}
              />
            </View>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Haptic Feedback</Text>
              <Switch 
                value={hapticFeedback} 
                onValueChange={setHapticFeedback} 
                trackColor={{ false: theme.colors.surface, true: theme.colors.primary }}
                thumbColor={theme.colors.textPrimary}
              />
            </View>
            <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.settingLabel}>Dark Mode</Text>
              <Switch 
                value={true} 
                disabled 
                trackColor={{ true: theme.colors.primary }}
                thumbColor={theme.colors.textPrimary}
              />
            </View>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    padding: theme.spacing.s16,
    paddingBottom: theme.spacing.s40,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: theme.spacing.s32,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.s16,
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },
  avatarText: {
    fontSize: theme.typography.sizes.xxxl,
    color: theme.colors.primary,
    fontWeight: theme.typography.weights.bold,
  },
  name: {
    fontSize: theme.typography.sizes.xxl,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  meta: {
    fontSize: theme.typography.sizes.sm,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.s4,
    marginBottom: theme.spacing.s24,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing.s16,
    paddingHorizontal: theme.spacing.s24,
    width: '100%',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  statLabel: {
    fontSize: theme.typography.sizes.xs,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.s4,
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
    height: '100%',
  },
  section: {
    marginBottom: theme.spacing.s32,
  },
  sectionTitle: {
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.s16,
  },
  settingsCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.s16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.s16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  settingLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
  },
  settingValue: {
    color: theme.colors.primary,
    fontSize: theme.typography.sizes.md,
    fontWeight: theme.typography.weights.bold,
  },
  settingHint: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.xs,
    marginTop: theme.spacing.s8,
    textAlign: 'center',
  },
});
