import { useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';

import { createStationAndToken } from '@/lib/stations';

export default function DevTestScreen() {
  const [status, setStatus] = useState('Ready');
  const [loading, setLoading] = useState(false);

  const handleCreateStation = async () => {
    setLoading(true);
    setStatus('Creating station...');

    try {
      const result = await createStationAndToken();
      setStatus(`Station created: ${result.station.station_name}`);
    } catch (error: any) {
      console.error('Failed to create station:', error);
      setStatus(error?.message ?? 'Failed to create station');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dev Test</Text>
      <Text style={styles.status}>{status}</Text>
      <Button title={loading ? 'Creating...' : 'Create Test Station'} onPress={handleCreateStation} disabled={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  status: {
    fontSize: 16,
    textAlign: 'center',
  },
});
