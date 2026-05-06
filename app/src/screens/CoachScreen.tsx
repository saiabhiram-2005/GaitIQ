import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Animated,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';
import { RiskBadge } from '../components/RiskBadge';
import { SymmetryBar } from '../components/SymmetryBar';
import { usePulseAnimation, useScalePress } from '../utils/animations';
import { mockAthletes, mockStrides, Athlete } from '../data/mockData';

type FilterTab = 'ALL' | 'OPTIMAL' | 'MONITOR' | 'ALERT';

const FILTERS: FilterTab[] = ['ALL', 'OPTIMAL', 'MONITOR', 'ALERT'];

function athleteRiskLevel(a: Athlete): 'safe' | 'caution' | 'critical' {
  if (a.riskLevel === 'SAFE') return 'safe';
  if (a.riskLevel === 'CAUTION') return 'caution';
  return 'critical';
}

function filterAthletes(athletes: Athlete[], tab: FilterTab): Athlete[] {
  if (tab === 'ALL') return athletes;
  if (tab === 'OPTIMAL') return athletes.filter(a => a.riskLevel === 'SAFE');
  if (tab === 'MONITOR') return athletes.filter(a => a.riskLevel === 'CAUTION');
  return athletes.filter(a => a.riskLevel === 'HIGH RISK');
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('');
}

const LiveDot: React.FC = () => {
  const op = usePulseAnimation(0.4, 1.0, 700);
  return <Animated.View style={[styles.liveDot, { opacity: op }]} />;
};

const AlertBorderPulse: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const op = usePulseAnimation(0.3, 1.0, 1200);
  return (
    <Animated.View style={{ opacity: op }}>
      {children}
    </Animated.View>
  );
};

interface AthleteCardProps {
  athlete: Athlete;
}

const AthleteCard: React.FC<AthleteCardProps> = ({ athlete }) => {
  const [expanded, setExpanded] = useState(false);
  const heightAnim = useRef(new Animated.Value(0)).current;
  const { onPressIn, onPressOut, animatedStyle } = useScalePress(0.98);

  const isAlert = athlete.riskLevel === 'HIGH RISK';
  const isCaution = athlete.riskLevel === 'CAUTION';
  const riskLevel = athleteRiskLevel(athlete);

  const connColor = isAlert
    ? theme.colors.semantic.danger
    : isCaution
    ? theme.colors.semantic.warning
    : theme.colors.semantic.success;

  const toggleExpand = () => {
    const toValue = expanded ? 0 : 1;
    setExpanded(!expanded);
    Animated.timing(heightAnim, {
      toValue,
      duration: 250,
      useNativeDriver: false,
    }).start();
  };

  const expandedHeight = heightAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 160],
  });

  const cardContent = (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={toggleExpand}
        android_ripple={null}
        style={[
          styles.athleteCard,
          isAlert && {
            borderColor: theme.colors.semantic.danger + '60',
            backgroundColor: theme.colors.semantic.danger + '08',
          },
        ]}
      >
        {/* Alert accent bar */}
        {isAlert && (
          <View style={styles.alertAccentBar} />
        )}

        <View style={styles.athleteRow}>
          {/* Avatar */}
          <View style={styles.avatarWrapper}>
            <View style={styles.avatar}>
              <Text style={styles.initials}>{getInitials(athlete.name)}</Text>
            </View>
            <View style={[styles.connDot, { backgroundColor: connColor }]} />
          </View>

          {/* Info */}
          <View style={styles.athleteInfo}>
            <Text style={styles.athleteName}>{athlete.name}</Text>
            <Text style={styles.athleteMeta}>
              {athlete.sport} · {athlete.team}
            </Text>
            <View style={styles.athleteMetrics}>
              <Text style={[styles.metricInline, { color: theme.colors.semantic.warning }]}>
                F {athlete.fatigueScore.toFixed(2)}
              </Text>
              <Text style={styles.metricSep}>·</Text>
              <Text style={[styles.metricInline, { color: theme.colors.brand.primary }]}>
                GSI {athlete.gsiScore.toFixed(2)}
              </Text>
            </View>
          </View>

          {/* Right */}
          <View style={styles.athleteRight}>
            <RiskBadge level={riskLevel} />
            <Text style={styles.sessionTime}>{athlete.sessionDuration}</Text>
          </View>
        </View>

        {/* Expanded section */}
        <Animated.View style={{ height: expandedHeight, overflow: 'hidden' }}>
          <View style={styles.expandedSection}>
            <View style={styles.expandSeparator} />
            <SymmetryBar
              leftValue={255}
              rightValue={isAlert ? 302 : 263}
              label="STANCE TIME"
              unit="ms"
              threshold={15}
            />
            <View style={styles.strideSummary}>
              <Text style={styles.strideSummaryLabel}>LAST 5 STRIDES AVG ASYM</Text>
              <Text style={[styles.strideSummaryValue, { color: isAlert ? theme.colors.semantic.danger : theme.colors.semantic.success }]}>
                {isAlert ? '18.4%' : '3.2%'}
              </Text>
            </View>
            <Pressable
              style={styles.sendAlertBtn}
              android_ripple={null}
            >
              <Feather name="alert-triangle" size={14} color={theme.colors.semantic.danger} />
              <Text style={styles.sendAlertText}>SEND ALERT</Text>
            </Pressable>
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );

  if (isAlert) {
    return (
      <AlertBorderPulse>
        {cardContent}
      </AlertBorderPulse>
    );
  }
  return cardContent;
};

export const CoachScreen: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const filtered = filterAthletes(mockAthletes, activeFilter);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>SQUAD MONITOR</Text>
          <View style={styles.headerRow}>
            <Text style={styles.headerCount}>{mockAthletes.length} Athletes</Text>
            <View style={styles.liveBadge}>
              <LiveDot />
              <Text style={styles.liveBadgeText}>LIVE</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Filter tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        style={styles.filterScroll}
      >
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            onPress={() => setActiveFilter(f)}
            android_ripple={null}
            style={[
              styles.filterTab,
              activeFilter === f && {
                backgroundColor: theme.colors.brand.primary,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                {
                  color: activeFilter === f
                    ? theme.colors.text.inverse
                    : theme.colors.text.secondary,
                },
              ]}
            >
              {f}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Athlete cards */}
      <View style={styles.cardList}>
        {filtered.map((athlete) => (
          <AthleteCard key={athlete.id} athlete={athlete} />
        ))}
        {filtered.length === 0 && (
          <View style={styles.emptyState}>
            <Feather name="check-circle" size={32} color={theme.colors.text.tertiary} />
            <Text style={styles.emptyText}>No athletes in this category</Text>
          </View>
        )}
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
  header: {
    paddingHorizontal: theme.space[5],
    marginBottom: theme.space[4],
  },
  headerLabel: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  headerCount: {
    fontSize: theme.type.size.xl,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[1],
    backgroundColor: theme.colors.semantic.danger + '20',
    borderWidth: 1,
    borderColor: theme.colors.semantic.danger + '40',
    borderRadius: 4,
    paddingHorizontal: theme.space[2],
    paddingVertical: 3,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.semantic.danger,
  },
  liveBadgeText: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.semantic.danger,
    letterSpacing: theme.type.tracking.widest,
  },
  filterScroll: {
    marginBottom: theme.space[5],
  },
  filterRow: {
    paddingHorizontal: theme.space[5],
    gap: theme.space[2],
    flexDirection: 'row',
  },
  filterTab: {
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[2],
    borderRadius: 20,
    backgroundColor: theme.colors.bg.elevated,
    borderWidth: 1,
    borderColor: theme.colors.line.default,
  },
  filterText: {
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.semibold,
    letterSpacing: theme.type.tracking.wide,
  },
  cardList: {
    paddingHorizontal: theme.space[5],
    gap: theme.space[3],
  },
  athleteCard: {
    backgroundColor: theme.colors.bg.surface,
    borderWidth: 1,
    borderColor: theme.colors.line.default,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  alertAccentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: theme.colors.semantic.danger,
    zIndex: 2,
  },
  athleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.space[4],
    gap: theme.space[3],
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.bg.elevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.line.emphasis,
  },
  initials: {
    fontSize: theme.type.size.base,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
  },
  connDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.bg.surface,
  },
  athleteInfo: {
    flex: 1,
  },
  athleteName: {
    fontSize: theme.type.size.md,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.primary,
    marginBottom: 2,
  },
  athleteMeta: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
    marginBottom: 4,
  },
  athleteMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  metricInline: {
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.semibold,
    fontVariant: ['tabular-nums'],
  },
  metricSep: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
  },
  athleteRight: {
    alignItems: 'flex-end',
    gap: theme.space[2],
  },
  sessionTime: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
    fontVariant: ['tabular-nums'],
  },
  expandedSection: {
    paddingHorizontal: theme.space[4],
    paddingBottom: theme.space[4],
  },
  expandSeparator: {
    height: 1,
    backgroundColor: theme.colors.line.subtle,
    marginBottom: theme.space[3],
  },
  strideSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.space[3],
  },
  strideSummaryLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.wider,
  },
  strideSummaryValue: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  sendAlertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    borderWidth: 1,
    borderColor: theme.colors.semantic.danger + '60',
    borderRadius: 6,
    paddingVertical: theme.space[2],
    paddingHorizontal: theme.space[3],
    alignSelf: 'flex-start',
  },
  sendAlertText: {
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.black,
    color: theme.colors.semantic.danger,
    letterSpacing: theme.type.tracking.wide,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: theme.space[12],
    gap: theme.space[3],
  },
  emptyText: {
    fontSize: theme.type.size.sm,
    color: theme.colors.text.tertiary,
  },
});
