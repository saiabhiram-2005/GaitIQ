import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StatusBar, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import { useAuthStore } from '../store/useAuthStore';
import { SessionService, SessionSummary } from '../services/SessionService';

interface GroupedSessions {
  dateLabel: string;
  sessions: SessionSummary[];
}

export const HistoryScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [groupedSessions, setGroupedSessions] = useState<GroupedSessions[]>([]);
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!user) return;
    SessionService.fetchSessionHistory(user.id).then((data) => {
      // Group by date string
      const groups: Record<string, SessionSummary[]> = {};
      data.forEach(session => {
        const dateObj = new Date(session.started_at);
        const dateStr = dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        
        // Custom label logic (Today, Yesterday)
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        let label = dateStr;
        if (dateObj.toDateString() === today.toDateString()) label = 'Today';
        else if (dateObj.toDateString() === yesterday.toDateString()) label = 'Yesterday';

        if (!groups[label]) groups[label] = [];
        groups[label].push(session);
      });

      const groupedArray = Object.keys(groups).map(key => ({
        dateLabel: key,
        sessions: groups[key],
      }));

      // Expand the first group by default
      if (groupedArray.length > 0) {
        setExpandedDates({ [groupedArray[0].dateLabel]: true });
      }

      setGroupedSessions(groupedArray);
      setLoading(false);
    });
  }, [user]);

  const toggleGroup = (dateLabel: string) => {
    setExpandedDates(prev => ({ ...prev, [dateLabel]: !prev[dateLabel] }));
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  };

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />
      
      {/* ── HEADER ── */}
      <View style={[styles.header, { paddingTop: insets.top + 16, borderBottomColor: bgSeparator }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Session History</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40, paddingHorizontal: 16, paddingTop: 16 }}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.brand.primary} style={{ marginTop: 40 }} />
        ) : groupedSessions.length === 0 ? (
          <GlassCard style={{ alignItems: 'center', marginTop: 40 }} padding={28}>
            <Feather name="folder-minus" size={32} color={textTertiary} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: typography.sizes.headline, fontWeight: '700', color: textPrimary, marginBottom: 8 }}>No sessions yet</Text>
            <Text style={{ fontSize: typography.sizes.subhead, color: textSecondary, textAlign: 'center', lineHeight: 22 }}>
              Your completed sessions will appear here sorted by day. Start a session to see your history.
            </Text>
          </GlassCard>
        ) : (
          groupedSessions.map((group) => {
            const isExpanded = expandedDates[group.dateLabel];
            return (
              <View key={group.dateLabel} style={{ marginBottom: 16 }}>
                {/* Accordion Header */}
                <TouchableOpacity
                  onPress={() => toggleGroup(group.dateLabel)}
                  style={[styles.dateHeader, { backgroundColor: bgSeparator }]}
                >
                  <Text style={[styles.dateLabel, { color: textPrimary }]}>{group.dateLabel}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Text style={{ fontSize: 12, color: textSecondary }}>{group.sessions.length} session{group.sessions.length > 1 ? 's' : ''}</Text>
                    <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color={textTertiary} />
                  </View>
                </TouchableOpacity>

                {/* Accordion Content */}
                {isExpanded && (
                  <View style={{ marginTop: 8, gap: 12 }}>
                    {group.sessions.map((session) => (
                      <GlassCard key={session.id} padding={16}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                          <View>
                            <Text style={[styles.sessionName, { color: textPrimary }]}>{session.name}</Text>
                            <Text style={[styles.sessionTime, { color: textTertiary }]}>
                              {new Date(session.started_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                            </Text>
                          </View>
                          <View style={[styles.riskBadge, { backgroundColor: session.injury_risk_score > 60 ? colors.semantic.dangerMuted : session.injury_risk_score > 30 ? colors.semantic.warningMuted : colors.semantic.successMuted }]}>
                            <Text style={[styles.riskText, { color: session.injury_risk_score > 60 ? colors.semantic.danger : session.injury_risk_score > 30 ? colors.semantic.warning : colors.semantic.success }]}>
                              Risk: {Math.round(session.injury_risk_score)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricsRow}>
                          <View style={styles.metric}>
                            <Feather name="clock" size={14} color={colors.brand.primary} style={{ marginBottom: 4 }} />
                            <Text style={[styles.metricValue, { color: textPrimary }]}>{formatDuration(session.duration_sec)}</Text>
                            <Text style={[styles.metricLabel, { color: textTertiary }]}>Duration</Text>
                          </View>
                          <View style={styles.metric}>
                            <Feather name="zap" size={14} color={session.peak_fatigue > 0.7 ? colors.semantic.danger : colors.semantic.success} style={{ marginBottom: 4 }} />
                            <Text style={[styles.metricValue, { color: textPrimary }]}>{Math.round(session.peak_fatigue * 100)}%</Text>
                            <Text style={[styles.metricLabel, { color: textTertiary }]}>Peak Fatig.</Text>
                          </View>
                          <View style={styles.metric}>
                            <Feather name="sliders" size={14} color={colors.chart.gsi} style={{ marginBottom: 4 }} />
                            <Text style={[styles.metricValue, { color: textPrimary }]}>{Number(session.avg_gsi).toFixed(2)}</Text>
                            <Text style={[styles.metricLabel, { color: textTertiary }]}>Avg GSI</Text>
                          </View>
                        </View>
                      </GlassCard>
                    ))}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backButton: { padding: 4, marginLeft: -4 },
  headerTitle: { fontSize: typography.sizes.headline, fontWeight: '700', letterSpacing: 0.5 },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
  },
  dateLabel: { fontSize: typography.sizes.subhead, fontWeight: '700', letterSpacing: 0.5 },
  sessionName: { fontSize: typography.sizes.callout, fontWeight: '700', marginBottom: 2 },
  sessionTime: { fontSize: 12 },
  riskBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start' },
  riskText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  metric: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  metricLabel: { fontSize: 9, letterSpacing: 0.5 },
});
