import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';

const MIN_VISIBLE_MS = 1200;

interface AppSplashProps {
  ready: boolean;
  onFinish: () => void;
}

export const AppSplash: React.FC<AppSplashProps> = ({ ready, onFinish }) => {
  const [minElapsed, setMinElapsed] = useState(false);
  const [hideStarted, setHideStarted] = useState(false);

  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timeout = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 70,
        useNativeDriver: true,
      }),
      Animated.timing(progress, {
        toValue: 1,
        duration: MIN_VISIBLE_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start();
  }, [contentOpacity, logoScale, progress]);

  const hide = useCallback(() => {
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: 350,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        onFinish();
      }
    });
  }, [onFinish, overlayOpacity]);

  useEffect(() => {
    if (ready && minElapsed && !hideStarted) {
      setHideStarted(true);
      hide();
    }
  }, [hide, hideStarted, minElapsed, ready]);

  return (
    <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
      <StatusBar style="light" />
      <LinearGradient
        colors={['#0F766E', '#0B5F59', '#063C39']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={{ opacity: contentOpacity }}>
        <Animated.View style={[styles.logoRing, { transform: [{ scale: logoScale }] }]}>
          <Text style={styles.logoText}>Rs</Text>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.textBlock, { opacity: contentOpacity }]}>
        <Text style={styles.title}>PaisaTrack</Text>
        <Text style={styles.tagline}>Personal Finance & Accounts</Text>
      </Animated.View>

      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>

      <Text style={styles.footer}>Built for Pakistan</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10000,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 5,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 50,
    fontWeight: '800',
    letterSpacing: -2,
  },
  textBlock: {
    alignItems: 'center',
    marginTop: 26,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 6,
    letterSpacing: 0.2,
  },
  progressTrack: {
    width: 120,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    overflow: 'hidden',
    marginTop: 36,
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  footer: {
    position: 'absolute',
    bottom: 56,
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
});
