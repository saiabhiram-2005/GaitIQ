import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions,
  StatusBar, ImageBackground, SafeAreaView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { OrangePillButton } from '../components/OrangePillButton';
import { GlassButton } from '../components/GlassButton';
import { colors, typography } from '../theme';

const { width, height } = Dimensions.get('window');

// Floating particle dots — pure Animated, no external lib
const Particle = ({ delay, x, size }: { delay: number; x: number; size: number }) => {
  const y = useRef(new Animated.Value(height * 0.9)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(y, { toValue: height * 0.1, duration: 4000 + Math.random() * 3000, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(opacity, { toValue: 0.6, duration: 800, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0, duration: 800, delay: 2400 + Math.random() * 2000, useNativeDriver: true }),
          ]),
        ]),
        Animated.parallel([
          Animated.timing(y, { toValue: height * 0.9, duration: 0, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.brand.primary,
        transform: [{ translateY: y }],
        opacity,
      }}
    />
  );
};

const PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  x: Math.random() * (width - 10),
  delay: i * 400,
  size: 2 + Math.random() * 4,
}));

export const LandingScreen = () => {
  const navigation = useNavigation<any>();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 900, delay: 200, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 700, delay: 200, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Background: dark gradient with orange accent at bottom */}
      <ImageBackground
        source={require('../../assets/images_home/image4.jpg')}
        style={StyleSheet.absoluteFillObject}
        imageStyle={{ opacity: 0.35, resizeMode: 'cover' }}
      >
        <LinearGradient
          colors={['rgba(5,5,5,0.7)', 'rgba(13,10,6,0.85)', '#1A0D00']}
          style={StyleSheet.absoluteFillObject}
        />
      </ImageBackground>

      {/* Biomechanical grid lines in background */}
      <View style={styles.gridOverlay} pointerEvents="none">
        {Array.from({ length: 8 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.gridLine,
              { top: (height / 8) * i, opacity: 0.035 }
            ]}
          />
        ))}
      </View>

      {/* Floating particles */}
      {PARTICLES.map(p => (
        <Particle key={p.id} x={p.x} delay={p.delay} size={p.size} />
      ))}

      {/* Content */}
      <SafeAreaView style={styles.safeArea}>
        {/* Top badge */}
        <Animated.View style={[styles.badge, { opacity: fadeAnim }]}>
          <View style={styles.badgeDot} />
          <Text style={styles.badgeText}>AI-POWERED BIOMECHANICS</Text>
        </Animated.View>

        {/* Center content */}
        <Animated.View style={[styles.center, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          {/* Large silhouette / brand mark */}
          <View style={styles.brandMark}>
            <View style={styles.brandOuter}>
              <View style={styles.brandInner}>
                <Text style={styles.brandLetter}>G</Text>
              </View>
            </View>
          </View>

          <Text style={styles.appName}>GaitIQ</Text>
          <Text style={styles.headline}>Movement{'\n'}Intelligence</Text>
          <Text style={styles.subtext}>
            Real-time analysis of posture,{'\n'}
            gait symmetry and performance.
          </Text>

          {/* Stats strip */}
          <View style={styles.statsRow}>
            {[
              { value: '10', label: 'Biomechanical\nFeatures' },
              { value: '20Hz', label: 'Sensor\nSampling' },
              { value: 'AI', label: 'LSTM Fatigue\nPrediction' },
            ].map((stat, i) => (
              <View key={i} style={styles.statItem}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Buttons */}
        <Animated.View style={[styles.buttons, { opacity: fadeAnim }]}>
          <OrangePillButton
            label="Start Assessment"
            onPress={() => navigation.navigate('SignUp')}
            size="lg"
          />
          <GlassButton
            label="Sign In"
            onPress={() => navigation.navigate('Login')}
            style={{ marginTop: 12 }}
          />
        </Animated.View>

        {/* Bottom disclaimer */}
        <Animated.Text style={[styles.disclaimer, { opacity: fadeAnim }]}>
          Clinical-grade wearable biomechanics
        </Animated.Text>
      </SafeAreaView>

      {/* Orange glow at very bottom */}
      <LinearGradient
        colors={['transparent', 'rgba(255,122,26,0.08)', 'rgba(255,122,26,0.02)']}
        style={styles.bottomGlow}
        pointerEvents="none"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050505' },
  safeArea: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 24, paddingHorizontal: 24 },
  gridOverlay: { ...StyleSheet.absoluteFillObject },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#FF7A1A' },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,122,26,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,122,26,0.25)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginTop: 8,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand.primary, marginRight: 7 },
  badgeText: { fontSize: 10, fontWeight: '700', color: colors.brand.primary, letterSpacing: 1.5 },

  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  brandMark: { marginBottom: 20 },
  brandOuter: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,122,26,0.12)',
    borderWidth: 1.5, borderColor: 'rgba(255,122,26,0.3)',
    alignItems: 'center', justifyContent: 'center',
  },
  brandInner: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: 'rgba(255,122,26,0.2)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.brand.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 20,
  },
  brandLetter: { fontSize: 32, fontWeight: '900', color: colors.brand.primary },

  appName: { fontSize: 13, fontWeight: '700', letterSpacing: 4, color: 'rgba(255,255,255,0.4)', marginBottom: 8 },
  headline: {
    fontSize: 52,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 56,
    marginBottom: 16,
  },
  subtext: {
    fontSize: typography.sizes.body,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 36,
  },

  statsRow: { flexDirection: 'row', gap: 28, marginBottom: 8 },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.brand.primary },
  statLabel: { fontSize: 10, color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginTop: 3, lineHeight: 14 },

  buttons: { width: '100%', paddingHorizontal: 8, marginBottom: 8 },
  disclaimer: { fontSize: 11, color: 'rgba(255,255,255,0.2)', letterSpacing: 0.5 },
  bottomGlow: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 200 },
});
