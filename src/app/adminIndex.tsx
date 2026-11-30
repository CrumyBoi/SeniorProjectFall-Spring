import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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

type SortOption = 'newest' | 'oldest' | 'station' | 'status';

export default function AdminIndex() {
  const [events, setEvents] = useState<ScanEventRow[]>([]);
  const [stationNames, setStationNames] = useState<Record<string, string>>({});
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const getStationLabel = (stationId: string | null) => {
    if (!stationId) return 'Unknown station';
    return stationNames[stationId] ?? stationId;
  };

  const stationCounts = events.reduce<Record<string, number>>((acc, event) => {
    const key = getStationLabel(event.station_id);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  const sortedStationCounts = Object.entries(stationCounts).sort((a, b) => b[1] - a[1]);
  const maxCount = Math.max(1, ...sortedStationCounts.map(([, count]) => count));

  const stationPerformance = Object.keys(stationCounts).map((stationName) => {
    const stationEvents = events.filter(
      (event) => getStationLabel(event.station_id) === stationName
    );
    const successful = stationEvents.filter(
      (event) => event.status === 'scanned_at_station'
    ).length;
    const failed = stationEvents.filter((event) => event.status === 'failed').length;
    const successRate =
      stationEvents.length === 0
        ? 0
        : Math.round((successful / stationEvents.length) * 100);

    return {
      stationName,
      total: stationEvents.length,
      successful,
      failed,
      successRate,
    };
  }).sort((a, b) => b.total - a.total);

  const handleLogout = async () => {
    const { error } = await getSupabaseClient().auth.signOut();

    if (error) {
      console.error('Logout failed:', error.message);
      return;
    }

    router.replace('/login');
  };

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
        const { data: stationData, error: stationError } = await getSupabaseClient()
          .from('stations')
          .select('station_id, station_name');

        if (stationError) {
          throw stationError;
        }

        const names = (stationData ?? []).reduce<Record<string, string>>((acc, station) => {
          acc[station.station_id] = station.station_name;
          return acc;
        }, {});
        setStationNames(names);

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

  const sortedEvents = [...events].sort((first, second) => {
    if (sortOption === 'station') {
      return getStationLabel(first.station_id).localeCompare(
        getStationLabel(second.station_id)
      );
    }

    if (sortOption === 'status') {
      return (first.status ?? 'unknown').localeCompare(second.status ?? 'unknown');
    }

    const firstTime = first.server_timestamp
      ? new Date(first.server_timestamp).getTime()
      : 0;
    const secondTime = second.server_timestamp
      ? new Date(second.server_timestamp).getTime()
      : 0;

    return sortOption === 'oldest'
      ? firstTime - secondTime
      : secondTime - firstTime;
  });

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        onPress={() => void handleLogout()}
        style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutButtonPressed]}>
        <Text style={styles.logoutButtonText}>Logout</Text>
      </Pressable>

      <Text style={styles.title}>Scan Events</Text>

      {loading ? (
        <Text style={styles.message}>Loading scan events...</Text>
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <ScrollView style={styles.list}>
          <View style={styles.summaryCard}>
            <Text style={styles.sectionTitle}>Scans by station</Text>
            {sortedStationCounts.length === 0 ? (
              <Text style={styles.message}>No station data yet.</Text>
            ) : (
              <>
                <View style={styles.chartHeaderRow}>
                  <Text style={styles.chartHeaderLeft}>Station</Text>
                  <Text style={styles.chartHeaderRight}>Scans</Text>
                </View>
                {sortedStationCounts.map(([stationId, count]) => (
                  <View key={stationId} style={styles.barRow}>
                    <Text style={styles.stationLabel}>{stationId}</Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${(count / maxCount) * 100}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.stationCount}>{count}</Text>
                  </View>
                ))}
              </>
            )}
          </View>

          <View style={styles.performanceCard}>
            <Text style={styles.sectionTitle}>Station performance</Text>
            {stationPerformance.length === 0 ? (
              <Text style={styles.message}>No station data yet.</Text>
            ) : (
              stationPerformance.map((station) => (
                <View key={station.stationName} style={styles.performanceRow}>
                  <View style={styles.performanceNameColumn}>
                    <Text style={styles.performanceStation}>{station.stationName}</Text>
                    <Text style={styles.performanceDetail}>
                      {station.successful} successful · {station.failed} failed
                    </Text>
                  </View>
                  <View style={styles.performanceStat}>
                    <Text style={styles.performanceValue}>{station.successRate}%</Text>
                    <Text style={styles.performanceDetail}>success rate</Text>
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.sortCard}>
            <Text style={styles.sectionTitle}>Sort events</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.sortRow}>
                {([
                  ['newest', 'Newest'],
                  ['oldest', 'Oldest'],
                  ['station', 'Station'],
                  ['status', 'Status'],
                ] as const).map(([option, label]) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    onPress={() => setSortOption(option)}
                    style={[
                      styles.sortButton,
                      sortOption === option && styles.sortButtonActive,
                    ]}>
                    <Text
                      style={[
                        styles.sortButtonText,
                        sortOption === option && styles.sortButtonTextActive,
                      ]}>
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          {sortedEvents.length === 0 ? (
            <Text style={styles.message}>No events found.</Text>
          ) : (
            sortedEvents.map((event) => (
              <View key={event.event_id} style={styles.eventCard}>
                <Text style={styles.eventTitle}>Event: {event.event_id}</Text>
                <Text style={styles.eventDetail}>Station: {getStationLabel(event.station_id)}</Text>
                <Text style={styles.eventDetail}>Token: {event.patient_token ?? 'n/a'}</Text>
                <Text style={styles.eventDetail}>Status: {event.status ?? 'unknown'}</Text>
                <Text style={styles.eventDetail}>Timestamp: {event.server_timestamp ?? 'n/a'}</Text>
                <Text style={styles.eventDetail}>Latitude: {event.latitude ?? 'n/a'}</Text>
                <Text style={styles.eventDetail}>Longitude: {event.longitude ?? 'n/a'}</Text>
                <Text style={styles.eventDetail}>Ticket: {event.ticket_id ?? 'n/a'}</Text>
                <Text style={styles.eventDetail}>Failure: {event.failure_reason ?? 'n/a'}</Text>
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
  logoutButton: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 10,
    minWidth: 100,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#f9fafb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutButtonPressed: {
    opacity: 0.8,
  },
  logoutButtonText: {
    color: '#f3f4f6',
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f9fafb',
    marginBottom: 16,
  },
  summaryCard: {
    backgroundColor: '#1f2937',
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#374151',
  },
  sectionTitle: {
    color: '#f9fafb',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  chartHeaderLeft: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '600',
  },
  chartHeaderRight: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '600',
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  stationLabel: {
    color: '#d1d5db',
    width: 90,
    fontSize: 12,
    fontWeight: '600',
  },
  barTrack: {
    flex: 1,
    height: 12,
    backgroundColor: '#374151',
    borderRadius: 999,
    overflow: 'hidden',
    marginRight: 10,
  },
  barFill: {
    height: '100%',
    backgroundColor: '#f97316',
    borderRadius: 999,
  },
  stationCount: {
    color: '#f9fafb',
    fontWeight: '700',
    width: 24,
    textAlign: 'right',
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
  eventDetail: {
    color: '#d1d5db',
    fontSize: 14,
    marginBottom: 4,
  },
  performanceCard: {
    backgroundColor: '#1f2937',
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#374151',
  },
  performanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  performanceNameColumn: {
    flex: 1,
    marginRight: 10,
  },
  performanceStation: {
    color: '#f9fafb',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 2,
  },
  performanceDetail: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '600',
  },
  performanceStat: {
    alignItems: 'flex-end',
  },
  performanceValue: {
    color: '#f97316',
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 2,
  },
  sortCard: {
    backgroundColor: '#1f2937',
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#374151',
  },
  sortRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sortButton: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#9ca3af',
    backgroundColor: '#111827',
  },
  sortButtonActive: {
    backgroundColor: '#f97316',
    borderColor: '#f97316',
  },
  sortButtonPressed: {
    opacity: 0.8,
  },
  sortButtonText: {
    color: '#d1d5db',
    fontSize: 13,
    fontWeight: '700',
  },
  sortButtonTextActive: {
    color: '#111827',
  },
});
