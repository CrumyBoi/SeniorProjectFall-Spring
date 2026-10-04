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
        const hasSupabaseConfig =
          Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL) &&
          Boolean(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

        if (!hasSupabaseConfig) {
          throw new Error(
            'Supabase environment variables are not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.'
          );
        }

        const rpcNames = ['list_public_tables', 'get_public_tables'];
        let names: string[] = [];
        let lastRpcError: any = null;

        for (const rpcName of rpcNames) {
          const { data, error: rpcError } = await supabase.rpc(rpcName);

          if (!rpcError) {
            names = (data ?? [])
              .map((row: any) => row?.tablename ?? row?.table_name ?? row)
              .filter((value: any): value is string => typeof value === 'string' && value.length > 0);
            break;
          }

          if (rpcError.message.includes('Could not find function')) {
            lastRpcError = rpcError;
            continue;
          }

          throw rpcError;
        }

        if (names.length === 0) {
          if (lastRpcError) {
            throw new Error(
              'No public table listing function was found in Supabase. Add a SQL helper like: create or replace function public.list_public_tables() returns table(tablename text) language sql as $$ select table_name::text from information_schema.tables where table_schema = \'public\' and table_type = \'BASE TABLE\' order by table_name; $$;'
            );
          }

          setTableNames([]);
          return;
        }

        setTableNames(names.sort());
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
