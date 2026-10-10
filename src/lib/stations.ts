import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from './supabase';

const DEMO_STATION_KEY = 'demo_station_seeded';

export async function createStationAndToken() {
  const { data: station, error: stationError } = await supabase
    .from('stations')
    .insert([
      {
        station_id: crypto.randomUUID(),
        station_name: 'Nebo Test Station',
        manager_phone: '6613610242',
        latitude: 34.6967,
        longitude: -118.1539
      }
    ])
    .select()
    .single();

  if (stationError) throw stationError;

  const { data: token, error: tokenError } = await supabase
    .from('station_tokens')
    .insert([
      {
        station_token_id: crypto.randomUUID(),
        station_id: station.station_id,
        token_value: 'Link to scanner here',
        status: 'active',
        valid_from: new Date().toISOString(),
        valid_to: new Date(Date.now() + 86400000).toISOString()
      }
    ])
    .select()
    .single();

  if (tokenError) throw tokenError;

  return { station, token };
}

export async function ensureDemoStationExists() {
  const hasSeeded = await AsyncStorage.getItem(DEMO_STATION_KEY);

  if (hasSeeded === 'true') {
    return;
  }

  await createStationAndToken();
  await AsyncStorage.setItem(DEMO_STATION_KEY, 'true');
}
