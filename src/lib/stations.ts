import { getSupabaseClient } from './supabase';

export type Station = {
  station_id: string;
  station_name: string;
  latitude: number | null;
  longitude: number | null;
};

function getDistanceInMeters(
  firstLatitude: number,
  firstLongitude: number,
  secondLatitude: number,
  secondLongitude: number
) {
  const earthRadiusMeters = 6_371_000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(secondLatitude - firstLatitude);
  const longitudeDifference = toRadians(secondLongitude - firstLongitude);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(firstLatitude)) *
      Math.cos(toRadians(secondLatitude)) *
      Math.sin(longitudeDifference / 2) ** 2;
  const clampedHaversine = Math.min(1, Math.max(0, haversine));

  return (
    earthRadiusMeters *
    2 *
    Math.atan2(Math.sqrt(clampedHaversine), Math.sqrt(1 - clampedHaversine))
  );
}

export async function getAllStations(): Promise<Station[]> {
  const { data, error } = await getSupabaseClient()
    .from('stations')
    .select('station_id, station_name, latitude, longitude');

  if (error) throw error;

  return (data ?? []) as Station[];
}

export function findNearbyStation(
  stations: Station[],
  latitude: number,
  longitude: number,
  maxDistanceMeters = 100
): Station | null {
  let closestStation: Station | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const station of stations) {
    if (station.latitude == null || station.longitude == null) continue;

    const distance = getDistanceInMeters(
      latitude,
      longitude,
      station.latitude,
      station.longitude
    );

    if (distance <= maxDistanceMeters && distance < closestDistance) {
      closestDistance = distance;
      closestStation = station;
    }
  }

  return closestStation;
}

export async function getStationById(stationId: string): Promise<Station | null> {
  const { data, error } = await getSupabaseClient()
    .from('stations')
    .select('station_id, station_name, latitude, longitude')
    .eq('station_id', stationId)
    .maybeSingle();

  if (error) throw error;

  return data;
}
