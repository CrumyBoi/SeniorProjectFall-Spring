import { getSupabaseClient } from './supabase';

export type Station = {
  station_id: string;
  station_name: string;
  latitude: number | null;
  longitude: number | null;
};

export async function getStationById(stationId: string): Promise<Station | null> {
  const { data, error } = await getSupabaseClient()
    .from('stations')
    .select('station_id, station_name, latitude, longitude')
    .eq('station_id', stationId)
    .maybeSingle();

  if (error) throw error;

  return data;
}
