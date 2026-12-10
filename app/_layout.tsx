import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Href, Stack, useRouter, useSegments } from 'expo-router';
import * as Linking from 'expo-linking';
import { Session } from '@supabase/supabase-js';
import {
  initDatabase,
  logoutUser,
  syncCloudUserProfile,
} from '../src/database/db';
import {
  isPasswordRecoveryActive,
  parseSupabaseAuthUrl,
  setPasswordRecoveryActive,
  subscribePasswordRecovery,
  supabase,
} from '../src/lib/supabase';

const AUTH_ROUTE = '/auth' as unknown as Href;
const TABS_ROUTE = '/(tabs)' as unknown as Href;

function extractMetaProfile(session: Session) {
  const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
  const rawAge = typeof meta.age === 'number' ? meta.age : Number(meta.age);
  return {
    email: session.user.email ?? '',
    name: typeof meta.name === 'string' ? meta.name : undefined,
    age: Number.isFinite(rawAge) && rawAge > 0 ? rawAge : undefined,
    blood_group: typeof meta.blood_group === 'string' ? meta.blood_group : undefined,
    emergency_contact:
      typeof meta.emergency_contact === 'string' ? meta.emergency_contact : undefined,
  };
}

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const incomingUrl = Linking.useURL();

  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [recoveryActive, setRecoveryActive] = useState(isPasswordRecoveryActive());

  useEffect(() => {
    return subscribePasswordRecovery((active) => {
      setRecoveryActive(active);
    });
  }, []);

  useEffect(() => {
    if (!incomingUrl) return;
    const parsed = parseSupabaseAuthUrl(incomingUrl);
    if (parsed.type === 'recovery') {
      setPasswordRecoveryActive(true);
    }
  }, [incomingUrl]);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        await initDatabase();
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;

        const initialSession = data.session;
        if (initialSession?.user?.email && !isPasswordRecoveryActive()) {
          await syncCloudUserProfile(extractMetaProfile(initialSession));
        }
        if (mounted) {
          setSession(initialSession);
        }
      } catch (err) {
        console.warn('MediVault bootstrap warning:', err);
      } finally {
        if (mounted) {
          setReady(true);
        }
      }
    }

    bootstrap();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryActive(true);
        setSession(nextSession);
        return;
      }

      if (event === 'SIGNED_OUT') {
        setPasswordRecoveryActive(false);
        setSession(null);
        logoutUser().catch(() => undefined);
        return;
      }

      setSession(nextSession);
      if (nextSession?.user?.email && !isPasswordRecoveryActive()) {
        syncCloudUserProfile(extractMetaProfile(nextSession)).catch(() => undefined);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;

    const firstSegment: string | undefined = segments[0];
    const inAuthScreen = firstSegment === 'auth';

    if (recoveryActive) {
      if (!inAuthScreen) {
        router.replace(AUTH_ROUTE);
      }
      return;
    }

    if (!session && !inAuthScreen) {
      router.replace(AUTH_ROUTE);
    } else if (session && inAuthScreen) {
      router.replace(TABS_ROUTE);
    }
  }, [ready, session, recoveryActive, segments, router]);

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
