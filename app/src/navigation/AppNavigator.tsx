import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useAuthStore } from '../store/useAuthStore';
import { useSimData } from '../services/useSimData';

// Auth Screens
import { LandingScreen } from '../screens/LandingScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { SignUpScreen } from '../screens/auth/SignUpScreen';

// Main Screens
import { DashboardScreen } from '../screens/DashboardScreen';
import { SessionScreen } from '../screens/SessionScreen';
import { AnalysisScreen } from '../screens/AnalysisScreen';
import { CoachScreen } from '../screens/CoachScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { PersonalRecordsScreen } from '../screens/PersonalRecordsScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { PrivacyScreen } from '../screens/PrivacyScreen';
import { HistoryScreen } from '../screens/HistoryScreen';

const Tab = createBottomTabNavigator();
const AuthStack = createNativeStackNavigator();
const MainStack = createNativeStackNavigator();

// ── Loading splash (while bootstrapping auth) ─────────────────────────────────
const AuthLoadingScreen = () => {
  const { bgBase } = useTheme();
  return (
    <View style={[styles.loadingContainer, { backgroundColor: bgBase }]}>
      <ActivityIndicator size="large" color={colors.brand.primary} />
    </View>
  );
};

// ── Custom Tab Bar Icon ────────────────────────────────────────────────────────
const TabIcon = ({ name, focused }: { name: keyof typeof Feather.glyphMap; focused: boolean }) => {
  const { isDark } = useTheme();
  return (
    <View style={[styles.tabIconWrapper, focused && styles.tabIconActive]}>
      <Feather
        name={name}
        size={22}
        color={focused ? colors.brand.primary : (isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.6)')}
      />
      {focused && <View style={styles.tabActiveDot} />}
    </View>
  );
};

// ── Tab Navigator ──────────────────────────────────────────────────────────────
const TabNavigator = () => {
  const { isDark } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarIcon: ({ focused }) => {
          const iconMap: Record<string, keyof typeof Feather.glyphMap> = {
            Summary:  'home',
            Assess:   'activity',
            Analysis: 'bar-chart-2',
            Squad:    'users',
            Me:       'user',
          };
          return <TabIcon name={iconMap[route.name] ?? 'circle'} focused={focused} />;
        },
        tabBarActiveTintColor:   colors.brand.primary,
        tabBarInactiveTintColor: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.6)',
        tabBarStyle: {
          backgroundColor: isDark ? 'rgba(10,10,10,0.95)' : 'rgba(255,255,255,0.95)',
          borderTopColor:  isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
          borderTopWidth:  1,
          height:       84,
          paddingBottom: 24,
          paddingTop:    10,
          position:     'absolute',
        },
        tabBarLabelStyle: {
          fontSize:     10,
          fontWeight:   '600',
          letterSpacing: 0.3,
          marginTop:    2,
        },
      })}
    >
      <Tab.Screen name="Summary"  component={DashboardScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Assess"   component={SessionScreen}   options={{ title: 'Assess' }} />
      <Tab.Screen name="Analysis" component={AnalysisScreen}  options={{ title: 'Analytics' }} />
      <Tab.Screen name="Squad"    component={CoachScreen}     options={{ title: 'Squad' }} />
      <Tab.Screen name="Me"       component={ProfileScreen}   options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
};

// ── Main App Stack (authenticated) ────────────────────────────────────────────
const MainApp = () => (
  <MainStack.Navigator
    screenOptions={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }}
  >
    <MainStack.Screen name="Tabs"     component={TabNavigator}  options={{ animation: 'fade' }} />
    <MainStack.Screen name="Settings" component={SettingsScreen} />
    <MainStack.Screen name="PersonalRecords" component={PersonalRecordsScreen} />
    <MainStack.Screen name="EditProfile" component={EditProfileScreen} />
    <MainStack.Screen name="Privacy" component={PrivacyScreen} />
    <MainStack.Screen name="History" component={HistoryScreen} />
  </MainStack.Navigator>
);

// ── Auth Stack ─────────────────────────────────────────────────────────────────
const AuthNavigator = () => (
  <AuthStack.Navigator
    screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
  >
    <AuthStack.Screen name="Landing" component={LandingScreen} />
    <AuthStack.Screen name="Login"   component={LoginScreen} />
    <AuthStack.Screen name="SignUp"  component={SignUpScreen} />
  </AuthStack.Navigator>
);

// ── Root Navigator ─────────────────────────────────────────────────────────────
const RootStack = createNativeStackNavigator();

export const AppNavigator = () => {
  const { isDark } = useTheme();
  const { user, loading, bootstrapAuth } = useAuthStore();

  // Bootstrap auth + subscribe to state changes on mount
  useEffect(() => {
    const unsubscribe = bootstrapAuth();
    return unsubscribe;
  }, []);

  // Initialize WebSocket/BLE data hooks — UNTOUCHED
  useSimData();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  return (
    <NavigationContainer
      theme={{
        dark: isDark,
        colors: {
          primary:      colors.brand.primary,
          background:   isDark ? colors.bg.base  : colors.light.base,
          card:         isDark ? colors.bg.card  : colors.light.card,
          text:         isDark ? colors.text.primary : colors.text.lightPrimary,
          border:       isDark ? colors.bg.separator : colors.light.separator,
          notification: colors.semantic.danger,
        },
        fonts: {
          regular: { fontFamily: 'System', fontWeight: '400' },
          medium:  { fontFamily: 'System', fontWeight: '500' },
          bold:    { fontFamily: 'System', fontWeight: '700' },
          heavy:   { fontFamily: 'System', fontWeight: '900' },
        },
      }}
    >
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          // ── Authenticated ─────────────────────────────────────
          <RootStack.Screen
            name="MainApp"
            component={MainApp}
            options={{ animation: 'fade' }}
          />
        ) : (
          // ── Not authenticated ─────────────────────────────────
          <RootStack.Screen
            name="Auth"
            component={AuthNavigator}
            options={{ animation: 'fade' }}
          />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 28,
  },
  tabIconActive: {},
  tabActiveDot: {
    position: 'absolute',
    bottom: -4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.brand.primary,
  },
});
