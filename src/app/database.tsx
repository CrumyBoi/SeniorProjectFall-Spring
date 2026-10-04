import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/lib/supabase';

export default function DatabaseScreen() {
  const [tableNames, setTableNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTableNames = async () => {
      setLoading(true);
      setError(null);

      try {
        const { data, error: supabaseError } = await supabase
          .from('pg_tables')
          .select('tablename')
          .eq('schemaname', 'public');

        if (supabaseError) {
          throw supabaseError;
        }

        const names = (data ?? []).map((row: { tablename: string }) => row.tablename).sort();
        setTableNames(names);
      } catch (err: any) {
        console.error('Error fetching tables:', err);
        setError(err?.message ?? 'Unable to load tables.');
      } finally {
        setLoading(false);
      }
    };

    fetchTableNames();
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.title}>Database</Text>

        {loading ? (
          <ActivityIndicator size="small" style={styles.loader} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : tableNames.length === 0 ? (
          <Text style={styles.empty}>No tables found in public schema.</Text>
        ) : (
          <ScrollView contentContainerStyle={styles.list}>
            {tableNames.map((name) => (
              <View key={name} style={styles.row}>
                <Text style={styles.name}>{name}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 16,
  },
  loader: {
    marginTop: 20,
  },
  list: {
    gap: 10,
  },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#f3f4f6',
  },
  name: {
    fontSize: 16,
  },
  empty: {
    fontSize: 16,
    color: '#666',
  },
  error: {
    fontSize: 16,
    color: '#b91c1c',
  },
});
