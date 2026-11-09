import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { getSupabaseClient } from '@/lib/supabase';

type ScanEventRow = {
  event_id: string;
  station_id: string | null;
  patient_token: string | null;
  server_timestamp: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string | null;
  ticket_id: string | null;
  failure_reason: string | null;
};

export default function AdminIndex() {
  const [events, setEvents] = useState<ScanEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ensureAuthenticated = async () => {
      const {
        data: { session },
      } = await getSupabaseClient().auth.getSession();

      if (!session) {
        router.replace('/login');
        return;
      }

      try {
        const { data, error } = await getSupabaseClient()
          .from('scan_events')
          .select('*')
          .order('server_timestamp', { ascending: false });

        if (error) {
          throw error;
        }

        setEvents((data ?? []) as ScanEventRow[]);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load scan events.');
      } finally {
        setLoading(false);
      }
    };

    void ensureAuthenticated();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan Events</Text>

      {loading ? (
        <Text style={styles.message}>Loading scan events...</Text>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <ScrollView style={styles.list}>
          {events.length === 0 ? (
            <Text style={styles.message}>No events found.</Text>
          ) : (
            events.map((event) => (
              <View key={event.event_id} style={styles.eventCard}>
                <Text style={styles.eventTitle}>Event: {event.event_id}</Text>
                <Text>Station: {event.station_id ?? 'unknown'}</Text>
                <Text>Token: {event.patient_token ?? 'n/a'}</Text>
                <Text>Status: {event.status ?? 'unknown'}</Text>
                <Text>Timestamp: {event.server_timestamp ?? 'n/a'}</Text>
                <Text>Latitude: {event.latitude ?? 'n/a'}</Text>
                <Text>Longitude: {event.longitude ?? 'n/a'}</Text>
                <Text>Ticket: {event.ticket_id ?? 'n/a'}</Text>
                <Text>Failure: {event.failure_reason ?? 'n/a'}</Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#111827',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f9fafb',
    marginBottom: 16,
  },
  message: {
    color: '#d1d5db',
    fontSize: 16,
  },
  error: {
    color: '#fca5a5',
    fontSize: 16,
  },
  list: {
    flex: 1,
  },
  eventCard: {
    backgroundColor: '#1f2937',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#374151',
  },
  eventTitle: {
    color: '#f9fafb',
    fontWeight: '700',
    marginBottom: 6,
  },
});
