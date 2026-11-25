import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { backendApiUrl } from '@/lib/backend';

export default function StationActivationScreen() {
  const { token: routeToken } = useLocalSearchParams<{ token?: string | string[] }>();
  const token = Array.isArray(routeToken) ? routeToken[0] : routeToken;
  const router = useRouter();
  const attemptedToken = useRef<string | null>(null);
  const [message, setMessage] = useState('Activating station link...');

  useEffect(() => {
    if (!token) {
      setMessage('This station link is missing its token.');
      return;
    }

    if (attemptedToken.current === token) return;
    attemptedToken.current = token;

    const activate = async () => {
      try {
        const response = await fetch(backendApiUrl('/api/station/activate'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });

        if (response.status === 401) {
          setMessage('This station link has expired or is invalid.');
          return;
        }

        if (!response.ok) {
          throw new Error(`Station activation failed with status ${response.status}.`);
        }

        router.replace('/qrscan');
      } catch (error: unknown) {
        console.error('Failed to activate the station link.', error);
        setMessage('Could not activate this station. Please try again later.');
      }
    };

    void activate();
  }, [router, token]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {message === 'Activating station link...' && <ActivityIndicator />}
        <ThemedText style={styles.message}>{message}</ThemedText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  message: {
    marginTop: 16,
    textAlign: 'center',
  },
});
