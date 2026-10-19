import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { Link } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

const MAX_STATION_DISTANCE_METERS = 100;

type StationLocationRow = {
  station_id: string;
  station_name: string;
  latitude: number | null;
  longitude: number | null;
};

function getDistanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const earthRadiusMeters = 6371000;
  const toRadians = (value: number) => (value * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusMeters * c;
}

async function findNearbyStation(
  latitude: number,
  longitude: number,
  maxDistanceMeters = MAX_STATION_DISTANCE_METERS
) {
  const { data, error } = await supabase
    .from('stations')
    .select('station_id, station_name, latitude, longitude');

  if (error) {
    throw error;
  }

  const stations = (data ?? []) as StationLocationRow[];

  let closestStation: StationLocationRow | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const station of stations) {
    if (station.latitude == null || station.longitude == null) continue;

    const distance = getDistanceInMeters(latitude, longitude, station.latitude, station.longitude);
    if (distance <= maxDistanceMeters && distance < closestDistance) {
      closestDistance = distance;
      closestStation = station;
    }
  }

  return closestStation;
}

export default function QRScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanMessage, setScanMessage] = useState('');
  const [isOpeningLink, setIsOpeningLink] = useState(false);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationStatus, setLocationStatus] = useState('Requesting location permission...');
  const hasRequestedLocationRef = useRef(false);
  const hasScannedRef = useRef(false);

  useEffect(() => {
    if (hasRequestedLocationRef.current) return;
    hasRequestedLocationRef.current = true;

    const getLocationOnce = async () => {
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status !== 'granted') {
          setLocationStatus('Location permission was not granted.');
          return;
        }

        const currentLocation = await Location.getCurrentPositionAsync({});
        setLocation(currentLocation);
        setLocationStatus('Your location is:');
      } catch {
        setLocationStatus('Could not get the current location.');
      }
    };

    void getLocationOnce();
  }, []);

  const ensureLocationReady = async () => {
    if (location) return location;

    const permissionStatus = await Location.requestForegroundPermissionsAsync();
    if (permissionStatus.status !== 'granted') {
      setLocationStatus('Location permission was not granted.');
      throw new Error('Location permission not granted');
    }

    const currentLocation = await Location.getCurrentPositionAsync({});
    setLocation(currentLocation);
    setLocationStatus('Your location is:');
    return currentLocation;
  };

  const handleBarcodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (hasScannedRef.current) return;
    hasScannedRef.current = true;

    let currentLocation: Location.LocationObject;
    try {
      currentLocation = await ensureLocationReady();
    } catch {
      setScanMessage('Location not available yet.');
      hasScannedRef.current = false;
      return;
    }

    let scannedUrl: URL;
    try {
      scannedUrl = new URL(data);
    } catch {
      setScanMessage('This QR code does not contain a valid web link.');
      return;
    }

    if (scannedUrl.protocol !== 'http:' && scannedUrl.protocol !== 'https:') {
      setScanMessage('Only HTTP and HTTPS links can be opened.');
      return;
    }

    try {
      const nearbyStation = await findNearbyStation(
        currentLocation.coords.latitude,
        currentLocation.coords.longitude,
        MAX_STATION_DISTANCE_METERS
      );

      if (!nearbyStation) {
        await saveScanEvent({
          patientToken: data,
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
          stationId: null,
          status: 'out_of_range',
        });

        setScanMessage('This location is more than 100 meters from a valid station.');
        return;
      }

      await saveScanEvent({
        patientToken: data,
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        stationId: nearbyStation.station_id,
        status: 'scanned_at_station',
      });

      setIsOpeningLink(true);
      setScanMessage(`Opening link from ${nearbyStation.station_name}...`);
      await Linking.openURL(scannedUrl.toString());
      setScanMessage(`Link opened from ${nearbyStation.station_name}.`);
    } catch (error) {
      console.error('Failed to validate station scan:', error);
      setScanMessage('Could not validate this scan location.');
    } finally {
      setIsOpeningLink(false);
    }
  };

  const scanAgain = () => {
    hasScannedRef.current = false;
    setScanMessage('');
  };

  // helper function to save sacn even in database
  const saveScanEvent = async ({
    patientToken,
    stationId,
    latitude,
    longitude,
    status,
  }: {
    patientToken: string;
    stationId?: string | null;
    latitude: number;
    longitude: number;
    status?: string;
  }) => {
    const { error } = await supabase.from('scan_events').insert([
      {
        event_id: crypto.randomUUID(),
        station_id: stationId ?? null,
        patient_token: patientToken,
        server_timestamp: new Date().toISOString(),
        latitude,
        longitude,
        status: status ?? 'scanned',
        ticket_id: null,
        failure_reason: null,
      },
    ]);

    if (error) throw error;
  };

  return (
    <LinearGradient
      colors={['#FF7A00', '#6d2803', '#000000']}
      locations={[0, 0.48, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Link href="/" asChild>
            <Pressable accessibilityRole="button" style={styles.backButton}>
              <ThemedText style={styles.backArrow}>&#8592;</ThemedText>
              <ThemedText style={styles.backText}>Home</ThemedText>
            </Pressable>
          </Link>
          <ThemedText style={styles.eyebrow}>KITFOX / QUICK SCAN</ThemedText>
          <ThemedText style={styles.title}>QR scanner</ThemedText>
          <View style={styles.scanFrame}>
            {permission?.granted ? (
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={handleBarcodeScanned}
              />
            ) : (
              <View style={styles.permissionPrompt}>
                <ThemedText style={styles.scanPrompt}>
                  {permission === null
                    ? 'Checking camera permission...'
                    : permission.canAskAgain
                      ? 'Allow camera access to use the scanner.'
                      : 'Camera access is blocked. Enable it in your device settings to scan.'}
                </ThemedText>
                {permission !== null && permission.canAskAgain && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void requestPermission()}
                    style={({ pressed }) => [styles.permissionButton, pressed && styles.buttonPressed]}>
                    <ThemedText style={styles.buttonText}>Allow camera access</ThemedText>
                  </Pressable>
                )}
              </View>
            )}
            <View style={styles.cornerTopLeft} />
            <View style={styles.cornerTopRight} />
            <View style={styles.cornerBottomLeft} />
            <View style={styles.cornerBottomRight} />
            {scanMessage !== '' && (
              <View style={styles.scanFeedback}>
                <ThemedText style={styles.scanPrompt}>{scanMessage}</ThemedText>
                {!isOpeningLink && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={scanAgain}
                    style={({ pressed }) => [styles.permissionButton, pressed && styles.buttonPressed]}>
                    <ThemedText style={styles.buttonText}>Scan another code</ThemedText>
                  </Pressable>
                )}
              </View>
            )}
          </View>
          <ThemedText style={styles.locationText}>
            {location
              ? `${locationStatus} (${location.coords.latitude}, ${location.coords.longitude})`
              : locationStatus}
          </ThemedText>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 440,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButton: {
    position: 'absolute',
    top: Spacing.three,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
  },
  backArrow: {
    color: '#FF9A52',
    fontSize: 22,
  },
  backText: {
    color: '#F4F0E8',
    fontSize: 15,
  },
  eyebrow: {
    color: '#000000',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.two,
  },
  title: {
    color: '#F4F0E8',
    fontSize: 30,
    fontWeight: '700',
    marginBottom: Spacing.four,
  },
  scanFrame: {
    width: '100%',
    aspectRatio: 1,
    maxWidth: 340,
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: {
    ...StyleSheet.absoluteFill,
  },
  permissionPrompt: {
    flex: 1,
    padding: Spacing.four,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
  },
  scanFeedback: {
    ...StyleSheet.absoluteFill,
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
  },
  cornerTopLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 40,
    height: 40,
    borderLeftWidth: 4,
    borderTopWidth: 4,
    borderColor: '#F27B5B',
    borderTopLeftRadius: 8,
  },
  cornerTopRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 40,
    height: 40,
    borderRightWidth: 4,
    borderTopWidth: 4,
    borderColor: '#F27B5B',
    borderTopRightRadius: 8,
  },
  cornerBottomLeft: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 40,
    height: 40,
    borderLeftWidth: 4,
    borderBottomWidth: 4,
    borderColor: '#F27B5B',
    borderBottomLeftRadius: 8,
  },
  cornerBottomRight: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 40,
    height: 40,
    borderRightWidth: 4,
    borderBottomWidth: 4,
    borderColor: '#F27B5B',
    borderBottomRightRadius: 8,
  },
  scanPrompt: {
    color: '#F4F0E8',
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  locationText: {
    color: '#F4F0E8',
    fontSize: 13,
    marginTop: Spacing.three,
    textAlign: 'center',
  },
  permissionButton: {
    minHeight: 48,
    paddingHorizontal: Spacing.four,
    borderRadius: 6,
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: '#F27B5B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  buttonPressed: {
    opacity: 0.82,
  },
  buttonText: {
    color: '#FF9A52',
    fontSize: 14,
    fontWeight: '700',
  },
});
