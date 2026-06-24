import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, ScrollView, StatusBar, TouchableOpacity,
  StyleSheet, Animated, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

type FilterTab = 'ALL' | 'OPTIMAL' | 'MONITOR' | 'ALERT';

interface Athlete {
  id: string;
  name: string;
  initials: string;
  role: string;
  sessionTime: string;
  fatigue: number;
  gsi: number;
  cadence: number;
  status: 'optimal' | 'monitor' | 'alert';
}

const DEMO_ATHLETES: Athlete[] = [
  { id: '1', name: 'Sarah Jenkins', initials: 'SJ', role: 'XC Varsity', sessionTime: '45m', fatigue: 0.82, gsi: 0.91, cadence: 172, status: 'alert' },
  { id: '2', name: 'Marcus Webb', initials: 'MW', role: 'Track Sprinter', sessionTime: '1h 12m', fatigue: 0.35, gsi: 0.98, cadence: 178, status: 'optimal' },
  { id: '3', name: 'Emma Davis', initials: 'ED', role: 'Marathon', sessionTime: '32m', fatigue: 0.54, gsi: 0.88, cadence: 164, status: 'monitor' },
  { id: '4', name: 'Arjun Mehta', initials: 'AM', role: 'Trail Running', sessionTime: '58m', fatigue: 0.29, gsi: 0.95, cadence: 170, status: 'optimal' },
];

const AthleteCard = ({ athlete }: { athlete: Athlete }) => {
  const { textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const navigation = useNavigation<any>();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const statusColor =
    athlete.status === 'optimal' ? colors.semantic.success :
    athlete.status === 'monitor' ? colors.semantic.warning :
    colors.semantic.danger;

  const statusLabel = athlete.status.toUpperCase();

  const onPressIn = () => Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }], marginBottom: 12 }}>
      <TouchableOpacity onPressIn={onPressIn} onPressOut={onPressOut} onPress={() => navigation.navigate('Analysis', { athleteId: athlete.id })} activeOpacity={1}>
        <GlassCard
          padding={16}
          glowColor={athlete.status === 'alert' ? colors.semantic.danger : undefined}
        >
          {athlete.status === 'alert' && (
            <View style={[styles.alertStripe, { backgroundColor: colors.semantic.danger }]} />
          )}
          {/* Header row */}
          <View style={styles.cardHeader}>
            <View style={[styles.avatar, { backgroundColor: statusColor + '20', borderColor: statusColor + '40' }]}>
              <Text style={[styles.avatarText, { color: statusColor }]}>{athlete.initials}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.athleteName, { color: textPrimary }]}>{athlete.name}</Text>
              <Text style={[styles.athleteRole, { color: textSecondary }]}>{athlete.role}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
                <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
              </View>
              <Text style={[styles.sessionTime, { color: textTertiary }]}>{athlete.sessionTime}</Text>
            </View>
          </View>

          {/* Metric chips */}
          <View style={[styles.divider, { backgroundColor: bgSeparator }]} />
          <View style={styles.metricRow}>
            {[
              { label: 'FATIGUE', value: `${Math.round(athlete.fatigue * 100)}%`, color: athlete.fatigue > 0.7 ? colors.semantic.danger : colors.semantic.success },
              { label: 'GSI', value: athlete.gsi.toFixed(2), color: colors.chart.gsi },
              { label: 'CADENCE', value: `${athlete.cadence}`, color: colors.brand.primary },
            ].map((m, i) => (
              <View key={i} style={styles.metricChip}>
                <Text style={[styles.chipValue, { color: m.color }]}>{m.value}</Text>
                <Text style={[styles.chipLabel, { color: textTertiary }]}>{m.label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const CoachScreen = () => {
  const insets = useSafeAreaInsets();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator, bgElevated } = useTheme();
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const headerFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(headerFade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  const filtered = DEMO_ATHLETES.filter(a => {
    if (activeFilter === 'ALL') return true;
    return a.status === activeFilter.toLowerCase();
  });

  const alertCount = DEMO_ATHLETES.filter(a => a.status === 'alert').length;

  const tabs: FilterTab[] = ['ALL', 'OPTIMAL', 'MONITOR', 'ALERT'];

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <Animated.View style={[styles.header, { paddingTop: insets.top + 12, opacity: headerFade }]}>
        <View>
          <Text style={[styles.title, { color: textPrimary }]}>Squad</Text>
          <Text style={[styles.subtitle, { color: textTertiary }]}>{DEMO_ATHLETES.length} athletes • {alertCount} alert</Text>
        </View>
        <TouchableOpacity
          style={[styles.inviteBtn, { borderColor: colors.brand.primary + '50', backgroundColor: colors.brand.primaryMuted }]}
          onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
        >
          <Feather name="user-plus" size={14} color={colors.brand.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.inviteBtnText, { color: colors.brand.primary }]}>Invite</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Filter tabs */}
      <View style={[styles.tabRow, { borderBottomColor: bgSeparator }]}>
        {tabs.map(tab => (
          <TouchableOpacity
            key={tab}
            onPress={() => {
              setActiveFilter(tab);
              Haptics.selectionAsync();
            }}
            style={styles.tab}
          >
            <Text style={[styles.tabText, {
              color: activeFilter === tab ? colors.brand.primary : textTertiary,
              fontWeight: activeFilter === tab ? '700' : '500',
            }]}>
              {tab}
            </Text>
            {tab === 'ALERT' && alertCount > 0 && (
              <View style={styles.alertBadge}>
                <Text style={styles.alertBadgeText}>{alertCount}</Text>
              </View>
            )}
            {activeFilter === tab && (
              <View style={[styles.tabUnderline, { backgroundColor: colors.brand.primary }]} />
            )}
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 100 }}
      >
        {filtered.length === 0 ? (
          <GlassCard style={{ marginTop: 40, alignItems: 'center' }} padding={32}>
            <Feather name="users" size={32} color={textTertiary} style={{ marginBottom: 12 }} />
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>No athletes here</Text>
            <Text style={[styles.emptyText, { color: textSecondary }]}>
              No athletes match the "{activeFilter}" filter right now.
            </Text>
          </GlassCard>
        ) : (
          filtered.map(a => <AthleteCard key={a.id} athlete={a} />)
        )}

        {/* Invite empty state (when no squad) */}
        <GlassCard style={{ marginTop: 8 }} padding={24}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={[styles.inviteIconBox, { backgroundColor: colors.brand.primaryMuted }]}>
              <Feather name="link" size={18} color={colors.brand.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={[styles.inviteCardTitle, { color: textPrimary }]}>Invite your coach</Text>
              <Text style={[styles.inviteCardText, { color: textSecondary }]}>
                Share a link for your coach to monitor your sessions live
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={textTertiary} />
          </View>
        </GlassCard>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: typography.sizes.largeTitle, fontWeight: '800' },
  subtitle: { fontSize: typography.sizes.footnote, marginTop: 4 },
  inviteBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: borderRadius.full, borderWidth: 1 },
  inviteBtnText: { fontSize: typography.sizes.footnote, fontWeight: '700' },
  tabRow: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1 },
  tab: { marginRight: 24, paddingBottom: 12, alignItems: 'center' },
  tabText: { fontSize: typography.sizes.subhead },
  tabUnderline: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, borderRadius: 1 },
  alertBadge: { position: 'absolute', top: -4, right: -12, backgroundColor: colors.semantic.danger, borderRadius: 8, width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  alertBadgeText: { color: '#FFF', fontSize: 9, fontWeight: '800' },

  // Athlete card
  alertStripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, borderRadius: borderRadius.xl },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  avatarText: { fontSize: typography.sizes.subhead, fontWeight: '700' },
  athleteName: { fontSize: typography.sizes.headline, fontWeight: '700' },
  athleteRole: { fontSize: typography.sizes.footnote, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: borderRadius.full, marginBottom: 4 },
  statusText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  sessionTime: { fontSize: typography.sizes.caption2 },
  divider: { height: 1, marginBottom: 12 },
  metricRow: { flexDirection: 'row' },
  metricChip: { flex: 1, alignItems: 'center' },
  chipValue: { fontSize: typography.sizes.headline, fontWeight: '800' },
  chipLabel: { fontSize: 9, fontWeight: '600', letterSpacing: 0.8, marginTop: 2 },

  emptyTitle: { fontSize: typography.sizes.headline, fontWeight: '700', marginBottom: 8 },
  emptyText: { fontSize: typography.sizes.subhead, textAlign: 'center', lineHeight: 22 },
  inviteIconBox: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  inviteCardTitle: { fontSize: typography.sizes.subhead, fontWeight: '700', marginBottom: 4 },
  inviteCardText: { fontSize: typography.sizes.footnote, lineHeight: 18 },
});
