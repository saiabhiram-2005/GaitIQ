import React, { useRef, useEffect } from 'react';
import {
  View, Text, ScrollView, StatusBar, TouchableOpacity,
  StyleSheet, Animated, Switch, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import { useAuthStore } from '../store/useAuthStore';

interface SettingsRowProps {
  icon: keyof typeof Feather.glyphMap;
  iconColor: string;
  label: string;
  value?: string;
  onPress?: () => void;
  children?: React.ReactNode;
  isLast?: boolean;
}

const SettingsRow = ({ icon, iconColor, label, value, onPress, children, isLast }: SettingsRowProps) => {
  const { textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => onPress && Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start();
  const onPressOut = () => onPress && Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={onPress ? 0.7 : 1}
        style={[styles.row, !isLast && { borderBottomWidth: 1, borderBottomColor: bgSeparator }]}
      >
        <View style={[styles.iconBox, { backgroundColor: iconColor + '20' }]}>
          <Feather name={icon} size={16} color={iconColor} />
        </View>
        <Text style={[styles.rowLabel, { color: textPrimary }]}>{label}</Text>
        <View style={{ flex: 1, alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
          {children}
          {value && <Text style={[styles.rowValue, { color: textSecondary }]}>{value}</Text>}
          {onPress && <Feather name="chevron-right" size={16} color={textTertiary} />}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const ProfileScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator, isDark, toggleColorMode } = useTheme();
  const { user, signOut } = useAuthStore();
  const headerFade = useRef(new Animated.Value(0)).current;

  // Derive initials and display name from Supabase user metadata
  const fullName = (user?.user_metadata?.full_name as string) ?? 'Athlete';
  const initials = fullName.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();

  useEffect(() => {
    Animated.timing(headerFade, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>

        {/* ── Profile Hero ── */}
        <LinearGradient
          colors={['rgba(255,122,26,0.08)', 'transparent']}
          style={[styles.heroBg, { paddingTop: insets.top + 16 }]}
        >
          <Animated.View style={[styles.heroContent, { opacity: headerFade }]}>
            {/* Avatar with orange ring */}
            <View style={styles.avatarWrapper}>
              <LinearGradient
                colors={[colors.brand.primary, colors.brand.secondary]}
                style={styles.avatarRing}
              >
                <View style={[styles.avatarInner, { backgroundColor: bgBase }]}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
              </LinearGradient>
              <View style={[styles.onlineDot, { backgroundColor: colors.semantic.success, borderColor: bgBase }]} />
            </View>

            <Text style={[styles.name, { color: textPrimary }]}>{fullName}</Text>
            <Text style={[styles.role, { color: textSecondary }]}>
              {(user?.user_metadata?.role as string) === 'coach' ? 'Coach' : 'Athlete'} · Distance Running
            </Text>

            {/* Stats row */}
            <View style={styles.statsRow}>
              {[
                { value: '24', label: 'Sessions' },
                { value: '0.94', label: 'Avg GSI' },
                { value: '142', label: 'km Total' },
                { value: '91', label: 'Best Score' },
              ].map((stat, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <View style={[styles.statDivider, { backgroundColor: bgSeparator }]} />}
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: textPrimary }]}>{stat.value}</Text>
                    <Text style={[styles.statLabel, { color: textTertiary }]}>{stat.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </Animated.View>
        </LinearGradient>

        <View style={{ paddingHorizontal: 16, marginTop: 8 }}>

          {/* ── Activity Section ── */}
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>ACTIVITY</Text>
          <GlassCard style={{ marginBottom: 24 }} noPadding>
            <SettingsRow icon="award" iconColor={colors.brand.primary} label="Personal Records" onPress={() => navigation.navigate('PersonalRecords')} />
            <SettingsRow icon="bar-chart-2" iconColor={colors.chart.gsi} label="Full Session History" onPress={() => navigation.navigate('History')} isLast />
          </GlassCard>

          {/* ── Preferences ── */}
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>PREFERENCES</Text>
          <GlassCard style={{ marginBottom: 24 }} noPadding>
            <SettingsRow
              icon={isDark ? 'moon' : 'sun'}
              iconColor={colors.semantic.warning}
              label="Dark Mode"
            >
              <Switch
                value={isDark}
                onValueChange={toggleColorMode}
                trackColor={{ true: colors.brand.primary, false: 'rgba(255,255,255,0.2)' }}
                thumbColor="#FFF"
              />
            </SettingsRow>
            <SettingsRow icon="bell" iconColor={colors.brand.teal} label="Alert Notifications">
              <Switch value={true} trackColor={{ true: colors.brand.primary, false: 'rgba(255,255,255,0.2)' }} thumbColor="#FFF" />
            </SettingsRow>
            <SettingsRow icon="headphones" iconColor={colors.brand.purple} label="Audio Cues">
              <Switch value={false} trackColor={{ true: colors.brand.primary, false: 'rgba(255,255,255,0.2)' }} thumbColor="#FFF" />
            </SettingsRow>
            <SettingsRow icon="zap" iconColor={colors.semantic.warning} label="Haptic Feedback" isLast>
              <Switch value={true} trackColor={{ true: colors.brand.primary, false: 'rgba(255,255,255,0.2)' }} thumbColor="#FFF" />
            </SettingsRow>
          </GlassCard>

          {/* ── Device & Settings ── */}
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>DEVICES & SETTINGS</Text>
          <GlassCard style={{ marginBottom: 24 }} noPadding>
            <SettingsRow icon="cpu" iconColor={colors.brand.primary} label="Sensor Configuration" onPress={() => navigation.navigate('Settings')} />
            <SettingsRow icon="shield" iconColor={colors.chart.gsi} label="Privacy & Data" onPress={() => navigation.navigate('Privacy')} isLast />
          </GlassCard>

          {/* ── Account ── */}
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>ACCOUNT</Text>
          <GlassCard style={{ marginBottom: 24 }} noPadding>
            <SettingsRow icon="user" iconColor={colors.brand.teal} label="Edit Profile" onPress={() => navigation.navigate('EditProfile')} />
            <SettingsRow icon="log-out" iconColor={colors.semantic.danger} label="Sign Out" onPress={signOut} isLast />
          </GlassCard>

          {/* App version */}
          <Text style={[styles.version, { color: textTertiary }]}>GaitIQ v1.0.0 · Phase 1 MVP</Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  heroBg: { paddingHorizontal: 20, paddingBottom: 24 },
  heroContent: { alignItems: 'center' },
  avatarWrapper: { marginBottom: 16, position: 'relative' },
  avatarRing: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  avatarInner: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: typography.sizes.title1, fontWeight: '800', color: colors.brand.primary },
  onlineDot: { position: 'absolute', bottom: 2, right: 2, width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  name: { fontSize: typography.sizes.title1, fontWeight: '800', marginBottom: 4 },
  role: { fontSize: typography.sizes.subhead, marginBottom: 20 },
  statsRow: { flexDirection: 'row', alignItems: 'center' },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: typography.sizes.headline, fontWeight: '800' },
  statLabel: { fontSize: 10, letterSpacing: 0.5, marginTop: 3 },
  statDivider: { width: 1, height: 28, marginHorizontal: 4 },
  sectionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10, marginTop: 4, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  iconBox: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rowLabel: { fontSize: typography.sizes.subhead, fontWeight: '500', flex: 1 },
  rowValue: { fontSize: typography.sizes.footnote },
  version: { fontSize: 11, textAlign: 'center', marginBottom: 16 },
});
