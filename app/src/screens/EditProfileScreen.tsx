import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { colors, typography, borderRadius } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../services/supabase';
import { GlassCard } from '../components/GlassCard';

export const EditProfileScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { bgBase, bgCard, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const { user } = useAuthStore();

  const [fullName, setFullName] = useState((user?.user_metadata?.full_name as string) || '');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!fullName.trim()) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName.trim() }
      });
      if (error) throw error;
      navigation.goBack();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: bgBase }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="light-content" />
      
      <View style={[styles.header, { paddingTop: insets.top + 16, borderBottomColor: bgSeparator }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} disabled={loading}>
          <Text style={{ fontSize: 16, color: textSecondary }}>Cancel</Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={loading || !fullName.trim()} style={styles.saveBtn}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.brand.primary} />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: '700', color: fullName.trim() ? colors.brand.primary : textTertiary }}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <GlassCard padding={20}>
          <Text style={[styles.label, { color: textTertiary }]}>FULL NAME</Text>
          <View style={[styles.inputContainer, { backgroundColor: bgSeparator }]}>
            <Feather name="user" size={18} color={textSecondary} style={{ marginRight: 12 }} />
            <TextInput
              style={[styles.input, { color: textPrimary }]}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter your full name"
              placeholderTextColor={textTertiary}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </View>
          <Text style={[styles.hint, { color: textTertiary }]}>This name will be displayed to your coach and squad.</Text>
        </GlassCard>

        <View style={{ marginTop: 24, paddingHorizontal: 16 }}>
          <Text style={[styles.label, { color: textTertiary, marginBottom: 8 }]}>ACCOUNT EMAIL</Text>
          <Text style={[styles.email, { color: textSecondary }]}>{user?.email}</Text>
          <Text style={[styles.hint, { color: textTertiary, marginTop: 4 }]}>Your email cannot be changed from the app.</Text>
        </View>
      </View>
    </KeyboardAvoidingView>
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
  backBtn: { paddingVertical: 4 },
  saveBtn: { paddingVertical: 4 },
  headerTitle: { fontSize: typography.sizes.headline, fontWeight: '700' },
  content: { padding: 20, paddingTop: 32 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    paddingHorizontal: 16,
    height: 52,
  },
  input: { flex: 1, fontSize: 16, fontWeight: '500' },
  hint: { fontSize: 12, marginTop: 12, lineHeight: 18 },
  email: { fontSize: 16, fontWeight: '500' },
});
