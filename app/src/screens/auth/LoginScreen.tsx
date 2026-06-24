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

const InputField = ({
  label, value, onChangeText, secure, keyboardType, icon,
}: any) => {
  const { bgElevated, textPrimary, textSecondary, bgSeparator } = useTheme();
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.inputLabel, { color: textSecondary }]}>{label}</Text>
      <View style={[styles.inputWrapper, { backgroundColor: bgElevated, borderColor: bgSeparator }]}>
        <Feather name={icon} size={18} color={colors.text.tertiary} style={{ marginRight: 10 }} />
        <TextInput
          style={[styles.textInput, { color: textPrimary, flex: 1 }]}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure && !showPassword}
          keyboardType={keyboardType ?? 'default'}
          autoCapitalize="none"
          placeholderTextColor={colors.text.tertiary}
          placeholder={label}
        />
        {secure && (
          <TouchableOpacity onPress={() => setShowPassword(s => !s)}>
            <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export const LoginScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgCard, bgElevated, textPrimary, textSecondary, bgSeparator, isDark } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setError('');
    setLoading(true);
    const { user, error: authError } = await AuthService.signIn(email, password);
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
          
          {/* Back */}
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Feather name="chevron-left" size={24} color={textSecondary} />
          </TouchableOpacity>

          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            {/* Header */}
            <View style={{ marginBottom: 40 }}>
              <Text style={[styles.title, { color: textPrimary }]}>Welcome back</Text>
              <Text style={[styles.subtitle, { color: textSecondary }]}>
                Sign in to continue your biomechanics analysis
              </Text>
            </View>

            {/* Form */}
            <InputField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" icon="mail" />
            <InputField label="Password" value={password} onChangeText={setPassword} secure icon="lock" />

            {error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}

            <TouchableOpacity style={{ alignSelf: 'flex-end', marginBottom: 28 }}>
              <Text style={[styles.forgotText, { color: colors.brand.primary }]}>Forgot password?</Text>
            </TouchableOpacity>

            <OrangePillButton
              label={loading ? 'Signing in…' : 'Sign In'}
              onPress={handleLogin}
              disabled={loading}
            />

            <View style={[styles.divider, { marginVertical: 32 }]}>
              <View style={[styles.dividerLine, { backgroundColor: bgSeparator }]} />
              <Text style={[styles.dividerText, { color: textSecondary }]}>or</Text>
              <View style={[styles.dividerLine, { backgroundColor: bgSeparator }]} />
            </View>

            {/* Sign up link */}
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <Text style={[styles.switchText, { color: textSecondary }]}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
                <Text style={[styles.switchLink, { color: colors.brand.primary }]}>Create one</Text>
              </TouchableOpacity>
            </View>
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
  inputLabel: { fontSize: typography.sizes.footnote, fontWeight: '600', marginBottom: 8, letterSpacing: 0.3 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  textInput: { fontSize: typography.sizes.body },
  errorText: { color: colors.semantic.danger, fontSize: typography.sizes.footnote, marginBottom: 12, textAlign: 'center' },
  forgotText: { fontSize: typography.sizes.footnote, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center' },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { marginHorizontal: 16, fontSize: typography.sizes.footnote },
  switchText: { fontSize: typography.sizes.subhead },
  switchLink: { fontSize: typography.sizes.subhead, fontWeight: '700' },
});
