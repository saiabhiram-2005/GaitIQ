import React, { useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  Platform,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { DashboardScreen } from '../screens/DashboardScreen';
import { SessionScreen } from '../screens/SessionScreen';
import { AnalysisScreen } from '../screens/AnalysisScreen';
import { CoachScreen } from '../screens/CoachScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { theme } from '../theme';
import { useScalePress } from '../utils/animations';

type TabRoute = {
  key: string;
  name: string;
  icon: string;
  label: string;
};

const TABS: TabRoute[] = [
  { key: 'Dashboard', name: 'Dashboard', icon: 'grid', label: 'DASH' },
  { key: 'Session', name: 'Session', icon: 'radio', label: 'LIVE' },
  { key: 'Analysis', name: 'Analysis', icon: 'bar-chart-2', label: 'ANALYSIS' },
  { key: 'Coach', name: 'Coach', icon: 'users', label: 'SQUAD' },
  { key: 'Profile', name: 'Profile', icon: 'user', label: 'PROFILE' },
];

const Tab = createBottomTabNavigator();

interface TabButtonProps {
  route: TabRoute;
  isActive: boolean;
  onPress: () => void;
}

const TabButton: React.FC<TabButtonProps> = ({ route, isActive, onPress }) => {
  const { onPressIn, onPressOut, animatedStyle } = useScalePress(0.90);
  const iconColor = isActive ? theme.colors.brand.primary : theme.colors.text.tertiary;

  return (
    <Pressable
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onPress={onPress}
      android_ripple={null}
      style={styles.tabBtn}
    >
      <Animated.View style={[styles.tabInner, animatedStyle]}>
        {/* Active indicator — 2px line above icon */}
        <View
          style={[
            styles.activeIndicator,
            { backgroundColor: isActive ? theme.colors.brand.primary : 'transparent' },
          ]}
        />
        <Feather name={route.icon as any} size={22} color={iconColor} />
        <Text style={[styles.tabLabel, { color: iconColor }]}>{route.label}</Text>
      </Animated.View>
    </Pressable>
  );
};

const CustomTabBar: React.FC<any> = ({ state, navigation }) => {
  return (
    <View style={styles.tabBar}>
      {state.routes.map((route: any, index: number) => {
        const tabDef = TABS[index];
        const isActive = state.index === index;
        return (
          <TabButton
            key={route.key}
            route={tabDef}
            isActive={isActive}
            onPress={() => navigation.navigate(route.name)}
          />
        );
      })}
    </View>
  );
};

export const AppNavigator: React.FC = () => {
  return (
    <NavigationContainer>
      <Tab.Navigator
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tab.Screen name="Dashboard" component={DashboardScreen} />
        <Tab.Screen name="Session" component={SessionScreen} />
        <Tab.Screen name="Analysis" component={AnalysisScreen} />
        <Tab.Screen name="Coach" component={CoachScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.bg.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.line.subtle,
    height: 80,
    paddingBottom: Platform.OS === 'ios' ? 20 : 0,
    ...theme.shadow.lg,
  },
  tabBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    gap: 4,
  },
  activeIndicator: {
    position: 'absolute',
    top: -8,
    left: '20%',
    right: '20%',
    height: 2,
    borderRadius: 1,
  },
  tabLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.widest,
  },
});
