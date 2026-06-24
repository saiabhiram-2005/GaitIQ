import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Animated, StatusBar,
  KeyboardAvoidingView, Platform, TouchableOpacity, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { OrangePillButton } from '../../components/OrangePillButton';
import { colors, typography, borderRadius } from '../../theme';
import { useTheme } from '../../theme/ThemeContext';
import { AuthService } from '../../services/AuthService';

type Role = 'athlete' | 'coach';

const InputRow = ({ label, value, onChangeText, icon, keyboardType, secure }: any) => {
  const { bgElevated, textPrimary, textSecondary, bgSeparator } = useTheme();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.inputLabel, { color: textSecondary }]}>{label}</Text>
      <View style={[styles.inputWrapper, { backgroundColor: bgElevated, borderColor: bgSeparator }]}>
        <Feather name={icon} size={18} color={colors.text.tertiary} style={{ marginRight: 10 }} />
        <TextInput
          style={[styles.textInput, { color: textPrimary, flex: 1 }]}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType ?? 'default'}
          secureTextEntry={secure}
          autoCapitalize={secure || keyboardType === 'email-address' ? 'none' : 'words'}
          placeholderTextColor={colors.text.tertiary}
          placeholder={label}
        />
      </View>
    </View>
  );
};

export const SignUpScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgElevated, textPrimary, textSecondary, bgSeparator, isDark } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('') ;
  const [role, setRole] = useState<Role>('athlete');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  const handleSignUp = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setError('Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError('');
    setLoading(true);
    const { user, error: authError } = await AuthService.signUp(email, password, name, role);
    setLoading(false);
    if (authError) {
      setError(authError);
      return;
    }
    // Auth state listener in AppNavigator will auto-navigate to MainApp
  };

  return (
    <View style={[styles.container, { backgroundColor: isDark ? colors.bg.base : colors.light.base }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['rgba(255,122,26,0.06)', 'transparent']} style={[StyleSheet.absoluteFillObject, { height: 300 }]} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 16 }]} keyboardShouldPersistTaps="handled">

          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Feather name="chevron-left" size={24} color={textSecondary} />
          </TouchableOpacity>

          <Animated.View style={{ opacity: fadeAnim }}>
            <View style={{ marginBottom: 36 }}>
              <Text style={[styles.title, { color: textPrimary }]}>Create Account</Text>
              <Text style={[styles.subtitle, { color: textSecondary }]}>
                Join GaitIQ to unlock real-time biomechanics analysis
              </Text>
            </View>

            {/* Role Selector */}
            <Text style={[styles.inputLabel, { color: textSecondary, marginBottom: 10 }]}>I AM A</Text>
            <View style={styles.roleRow}>
              {(['athlete', 'coach'] as Role[]).map(r => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setRole(r)}
                  style={[
                    styles.roleChip,
                    {
                      backgroundColor: role === r ? colors.brand.primaryMuted : bgElevated,
                      borderColor: role === r ? colors.brand.primary : bgSeparator,
                      flex: 1,
                      marginRight: r === 'athlete' ? 8 : 0,
                    }
                  ]}
                >
                  <Feather
                    name={r === 'athlete' ? 'activity' : 'users'}
                    size={16}
                    color={role === r ? colors.brand.primary : colors.text.tertiary}
                    style={{ marginBottom: 4 }}
                  />
                  <Text style={[styles.roleText, { color: role === r ? colors.brand.primary : textSecondary }]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <InputRow label="Full Name" value={name} onChangeText={setName} icon="user" />
            <InputRow label="Email" value={email} onChangeText={setEmail} icon="mail" keyboardType="email-address" />
            <InputRow label="Password" value={password} onChangeText={setPassword} icon="lock" secure />

            {error ? (
              <Text style={{ color: colors.semantic.danger, fontSize: typography.sizes.footnote, marginBottom: 12, textAlign: 'center' }}>
                {error}
              </Text>
            ) : null}

            <OrangePillButton
              label={loading ? 'Creating account…' : 'Create Account'}
              onPress={handleSignUp}
              disabled={loading}
              style={{ marginTop: 8 }}
            />


            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 28 }}>
              <Text style={[styles.switchText, { color: textSecondary }]}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={[styles.switchLink, { color: colors.brand.primary }]}>Sign in</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.legal, { color: colors.text.tertiary }]}>
              By creating an account you agree to our Terms of Service and Privacy Policy
            </Text>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingBottom: 48 },
  backButton: { marginBottom: 32, width: 40 },
  title: { fontSize: typography.sizes.largeTitle, fontWeight: '800', marginBottom: 10 },
  subtitle: { fontSize: typography.sizes.body, lineHeight: 24 },
  inputLabel: { fontSize: typography.sizes.footnote, fontWeight: '600', letterSpacing: 0.5 },
  inputWrapper: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: borderRadius.md, borderWidth: 1,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  textInput: { fontSize: typography.sizes.body },
  roleRow: { flexDirection: 'row', marginBottom: 24 },
  roleChip: {
    alignItems: 'center', paddingVertical: 16,
    borderRadius: borderRadius.md, borderWidth: 1.5,
  },
  roleText: { fontSize: typography.sizes.footnote, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  switchText: { fontSize: typography.sizes.subhead },
  switchLink: { fontSize: typography.sizes.subhead, fontWeight: '700' },
  legal: { fontSize: 11, textAlign: 'center', marginTop: 24, lineHeight: 16 },
});
