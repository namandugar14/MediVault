import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Href, Stack, useRouter, useSegments } from 'expo-router';
import { getCurrentUser, initDatabase } from '../src/database/db';

const AUTH_ROUTE = '/auth' as unknown as Href;
const TABS_ROUTE = '/(tabs)' as unknown as Href;

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        await initDatabase();
        const user = await getCurrentUser();
        if (!active) return;

        const firstSegment: string | undefined = segments[0];
        const inAuthScreen = firstSegment === 'auth';
        if (!user && !inAuthScreen) {
          router.replace(AUTH_ROUTE);
        } else if (user && inAuthScreen) {
          router.replace(TABS_ROUTE);
        }
      } catch (err) {
        console.warn('MediVault session check warning:', err);
      } finally {
        if (active) {
          setReady(true);
        }
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, [segments, router]);

  if (!ready) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#0D9488" />
        <Text style={styles.loaderText}>Loading MediVault…</Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="auth" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    gap: 12,
  },
  loaderText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
  },
});
