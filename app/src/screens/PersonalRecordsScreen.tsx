import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { colors, typography, borderRadius } from '../theme';
import { GlassCard } from '../components/GlassCard';

interface RecordCardProps {
  title: string;
  value: string;
  unit: string;
  date: string;
  icon: keyof typeof Feather.glyphMap;
  color: string;
  sessionId: string;
  delay: number;
}

const RecordCard = ({ title, value, unit, date, icon, color, sessionId, delay }: RecordCardProps) => {
  const { bgCard, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const navigation = useNavigation<any>();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, delay, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, delay, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }], marginBottom: 16 }}>
      <GlassCard padding={0}>
        <TouchableOpacity 
          style={styles.cardContent}
          onPress={() => navigation.navigate('Analysis', { sessionId })}
          activeOpacity={0.7}
        >
          <View style={[styles.iconBox, { backgroundColor: color + '20' }]}>
            <Feather name={icon} size={24} color={color} />
          </View>
          
          <View style={styles.textContainer}>
            <Text style={[styles.recordTitle, { color: textSecondary }]}>{title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text style={[styles.recordValue, { color: textPrimary }]}>{value}</Text>
              <Text style={[styles.recordUnit, { color: textTertiary }]}> {unit}</Text>
            </View>
            <Text style={[styles.recordDate, { color: textTertiary }]}>{date}</Text>
          </View>

          <View style={styles.actionContainer}>
            <Text style={[styles.replayText, { color: colors.brand.primary }]}>Replay</Text>
            <Feather name="chevron-right" size={16} color={colors.brand.primary} />
          </View>
        </TouchableOpacity>
      </GlassCard>
    </Animated.View>
  );
};

export const PersonalRecordsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { bgBase, textPrimary, bgSeparator } = useTheme();

  const dummyRecords = [
    {
      id: '1',
      title: 'Best Gait Symmetry',
      value: '97.2',
      unit: '%',
      date: 'Jun 14, 2026',
      icon: 'sliders' as any,
      color: colors.semantic.success,
      sessionId: 'demo-session-1'
    },
    {
      id: '2',
      title: 'Longest Time Under 0.4 Fatigue',
      value: '42',
      unit: 'mins',
      date: 'Jun 10, 2026',
      icon: 'battery' as any,
      color: colors.brand.primary,
      sessionId: 'demo-session-2'
    },
    {
      id: '3',
      title: 'Highest Sustained Cadence',
      value: '178',
      unit: 'spm',
      date: 'Jun 05, 2026',
      icon: 'zap' as any,
      color: colors.brand.purple,
      sessionId: 'demo-session-3'
    },
    {
      id: '4',
      title: 'Most Consistent (Lowest Var)',
      value: '0.012',
      unit: 'sec',
      date: 'May 28, 2026',
      icon: 'target' as any,
      color: colors.brand.teal,
      sessionId: 'demo-session-4'
    },
    {
      id: '5',
      title: 'Best Form Score',
      value: '94',
      unit: '/ 100',
      date: 'May 20, 2026',
      icon: 'award' as any,
      color: colors.semantic.warning,
      sessionId: 'demo-session-5'
    }
  ];

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />
      
      <View style={[styles.header, { paddingTop: insets.top + 16, borderBottomColor: bgSeparator }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Feather name="chevron-left" size={28} color={textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Personal Records</Text>
        <View style={{ width: 40 }} /> {/* spacer */}
      </View>

      <ScrollView 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {dummyRecords.map((record, index) => (
          <RecordCard 
            key={record.id}
            {...record}
            delay={index * 100}
          />
        ))}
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
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4, marginLeft: -4 },
  headerTitle: { fontSize: typography.sizes.headline, fontWeight: '700' },
  scrollContent: { padding: 20 },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  textContainer: { flex: 1 },
  recordTitle: { fontSize: typography.sizes.footnote, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  recordValue: { fontSize: typography.sizes.title1, fontWeight: '800' },
  recordUnit: { fontSize: typography.sizes.subhead, fontWeight: '600' },
  recordDate: { fontSize: typography.sizes.caption2, marginTop: 4 },
  actionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.primary + '15',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  replayText: { fontSize: typography.sizes.caption1, fontWeight: '700', marginRight: 2 },
});
