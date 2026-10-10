import { supabase } from './supabase';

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

const { error: tokenError } = await supabase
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
  ]);

if (tokenError) throw tokenError;