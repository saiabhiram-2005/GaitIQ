import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { colors, typography } from '../theme';
import { GlassCard } from '../components/GlassCard';

export const PrivacyScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />
      
      <View style={[styles.header, { paddingTop: insets.top + 16, borderBottomColor: bgSeparator }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Feather name="chevron-left" size={28} color={textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Privacy & Data</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.description, { color: textSecondary }]}>
          Your biomechanical data is highly sensitive. We ensure it is processed securely and remains under your control.
        </Text>

        <GlassCard padding={20} style={{ marginBottom: 20 }}>
          <View style={styles.row}>
            <Feather name="cpu" size={24} color={colors.brand.primary} style={styles.icon} />
            <View style={styles.textBlock}>
              <Text style={[styles.title, { color: textPrimary }]}>On-Device AI Processing</Text>
              <Text style={[styles.body, { color: textTertiary }]}>
                The LSTM model that evaluates your fatigue and injury risk runs entirely on your iPhone using TensorFlow Lite. Raw IMU data never leaves your device.
              </Text>
            </View>
          </View>
        </GlassCard>

        <GlassCard padding={20} style={{ marginBottom: 20 }}>
          <View style={styles.row}>
            <Feather name="lock" size={24} color={colors.brand.teal} style={styles.icon} />
            <View style={styles.textBlock}>
              <Text style={[styles.title, { color: textPrimary }]}>End-to-End Encryption</Text>
              <Text style={[styles.body, { color: textTertiary }]}>
                When session summaries are synced to the cloud for historical analysis, they are transmitted over secure TLS connections and stored in Supabase with strict Row Level Security (RLS) policies.
              </Text>
            </View>
          </View>
        </GlassCard>

        <GlassCard padding={20} style={{ marginBottom: 20 }}>
          <View style={styles.row}>
            <Feather name="users" size={24} color={colors.brand.purple} style={styles.icon} />
            <View style={styles.textBlock}>
              <Text style={[styles.title, { color: textPrimary }]}>Squad Sharing</Text>
              <Text style={[styles.body, { color: textTertiary }]}>
                If you join a squad, your coach can only see aggregated metrics (like average fatigue and alerts). Your granular, stride-by-stride kinematic data remains private.
              </Text>
            </View>
          </View>
        </GlassCard>

        <GlassCard padding={20}>
          <View style={styles.row}>
            <Feather name="trash-2" size={24} color={colors.semantic.danger} style={styles.icon} />
            <View style={styles.textBlock}>
              <Text style={[styles.title, { color: colors.semantic.danger }]}>Delete All Data</Text>
              <Text style={[styles.body, { color: textTertiary }]}>
                You have the right to permanently erase your account and all associated biomechanical records from our servers.
              </Text>
              <TouchableOpacity style={{ marginTop: 12 }}>
                <Text style={{ color: colors.semantic.danger, fontWeight: '700', fontSize: 14 }}>Request Deletion</Text>
              </TouchableOpacity>
            </View>
          </View>
        </GlassCard>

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
  description: { fontSize: 15, lineHeight: 22, marginBottom: 32 },
  row: { flexDirection: 'row' },
  icon: { marginRight: 16, marginTop: 2 },
  textBlock: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  body: { fontSize: 14, lineHeight: 20 },
});
