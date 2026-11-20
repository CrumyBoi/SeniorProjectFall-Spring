import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Location from 'expo-location';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ImageBackground,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getStationById, type Station } from '@/lib/stations';
import { getSupabaseClient } from '@/lib/supabase';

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

export default function QRScanScreen() {
  const { width, height } = useWindowDimensions();
  const { stationId } = useLocalSearchParams<{ stationId?: string }>();
  const [station, setStation] = useState<Station | null>(null);
  const [stationLookupStatus, setStationLookupStatus] = useState<
    'waiting' | 'loading' | 'loaded' | 'not-found' | 'error'
  >(stationId ? 'waiting' : 'not-found');
  const [permission, requestPermission] = useCameraPermissions();
  const [scanMessage, setScanMessage] = useState('');
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationStatus, setLocationStatus] = useState('Requesting location permission...');
  const [activationToken, setActivationToken] = useState<string | null>(null);
  const [checkedIn, setCheckedIn] = useState(false);
  const [sessionCheckComplete, setSessionCheckComplete] = useState(Platform.OS !== 'web');
  const hasRequestedLocationRef = useRef(false);
  const hasScannedRef = useRef(false);
  const hasActivationRequestRef = useRef(false);

  const welcomeMessage = station
    ? `Welcome to ${station.station_name}`
    : stationLookupStatus === 'loading'
      ? 'Loading station...'
      : stationLookupStatus === 'waiting'
        ? 'Scan a QR code to load station'
        : stationLookupStatus === 'error'
          ? 'Could not load station'
          : 'No Station Found';

  const locationVerified =
    location !== null &&
    station?.latitude !== null &&
    station?.latitude !== undefined &&
    station.longitude !== null &&
    station.longitude !== undefined &&
    Number.isFinite(station.latitude) &&
    Number.isFinite(station.longitude) &&
    getDistanceInMeters(
      location.coords.latitude,
      location.coords.longitude,
      station.latitude,
      station.longitude
    ) <= 100;

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    let cancelled = false;
    const checkStationSession = async () => {
      try {
        const response = await fetch('/api/station/me', {
          credentials: 'include',
        });

        if (response.status !== 401 && !response.ok) {
          throw new Error(`Station session check failed with status ${response.status}.`);
        }

        if (!cancelled) {
          setCheckedIn(response.ok);
          setSessionCheckComplete(true);
        }
      } catch (error: unknown) {
        console.error('Failed to check the station session.', error);
        if (!cancelled) setSessionCheckComplete(true);
      }
    };

    void checkStationSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      !sessionCheckComplete ||
      !locationVerified ||
      !activationToken ||
      checkedIn ||
      hasActivationRequestRef.current
    ) {
      return;
    }

    hasActivationRequestRef.current = true;
    const activateStation = async () => {
      try {
        const response = await fetch('/api/station/activate', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: activationToken }),
        });

        if (!response.ok) {
          throw new Error(`Station activation failed with status ${response.status}.`);
        }

        setCheckedIn(true);
      } catch (error: unknown) {
        console.error('Failed to activate the station session.', error);
        setScanMessage('Location verified, but check-in could not be completed.');
        hasActivationRequestRef.current = false;
      }
    };

    void activateStation();
  }, [activationToken, checkedIn, locationVerified, sessionCheckComplete]);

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

    try {
      await ensureLocationReady();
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

    const pathSegments = scannedUrl.pathname.split('/').filter(Boolean);
    if (pathSegments.length !== 2 || pathSegments[0] !== 's') {
      setScanMessage('This QR code is not a valid station link.');
      return;
    }

    setActivationToken(pathSegments[1]);
    setScanMessage('Valid link found.');

    if (!stationId) {
      setStationLookupStatus('not-found');
      return;
    }

    setStationLookupStatus('loading');
    try {
      const result = await getStationById(stationId);
      setStation(result);
      setStationLookupStatus(result ? 'loaded' : 'not-found');
    } catch (error: unknown) {
      console.error('Failed to retrieve station from Supabase.', error);
      setStationLookupStatus('error');
    }
  };

  const scanAgain = () => {
    hasScannedRef.current = false;
    hasActivationRequestRef.current = false;
    setActivationToken(null);
    setScanMessage('');
    setStation(null);
    setStationLookupStatus(stationId ? 'waiting' : 'not-found');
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
    const { error } = await getSupabaseClient().from('scan_events').insert([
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
    <ImageBackground
      source={require('../../assets/images/landingpagebg.png')}
      resizeMode="stretch"
      imageStyle={styles.backgroundImage}
      style={[styles.container, { width, height }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Link href="/" asChild>
            <Pressable accessibilityRole="button" style={styles.backButton}>
              <ThemedText style={styles.backArrow}>&#8592;</ThemedText>
              <ThemedText style={styles.backText}>Home</ThemedText>
            </Pressable>
          </Link>
          <View style={[styles.textCard, styles.headingCard]}>
            <ThemedText style={styles.welcomeMessage}>{welcomeMessage}</ThemedText>
            <ThemedText style={styles.eyebrow}>KITFOX / QUICK SCAN</ThemedText>
            <ThemedText style={styles.title}>QR Scanner</ThemedText>
          </View>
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
                <Pressable
                  accessibilityRole="button"
                  onPress={scanAgain}
                  style={({ pressed }) => [styles.permissionButton, pressed && styles.buttonPressed]}>
                  <ThemedText style={styles.buttonText}>Scan another code</ThemedText>
                </Pressable>
              </View>
            )}
          </View>
          <View style={[styles.textCard, styles.locationCard]}>
            <ThemedText style={styles.locationText}>
              {location
                ? `${locationStatus} (${location.coords.latitude}, ${location.coords.longitude})`
                : locationStatus}
            </ThemedText>
          </View>
          {locationVerified && (
            <ThemedText style={styles.verifiedText}>Location Verified</ThemedText>
          )}
          {checkedIn && (
            <ThemedText style={styles.checkedInText}>You&apos;re already checked in.</ThemedText>
          )}
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    transform: [{ scaleX: -1 }],
  },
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
  textCard: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  headingCard: {
    marginBottom: Spacing.four,
  },
  locationCard: {
    marginTop: Spacing.three,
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
  welcomeMessage: {
    color: '#F4F0E8',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  eyebrow: {
    color: '#FF9A52',
    fontSize: 18,
    fontWeight: '700',
  },
  title: {
    color: '#F4F0E8',
    fontSize: 25,
    fontWeight: '700',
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
  locationContainer: {
    marginTop: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 12,
    backgroundColor: '#666666',
  },
  locationText: {
    color: '#F4F0E8',
    fontSize: 18,
    textAlign: 'center',
  },
  verifiedText: {
    color: '#8FE3A1',
    fontSize: 16,
    fontWeight: '700',
    marginTop: Spacing.two,
    textAlign: 'center',
  },
  checkedInText: {
    color: '#8FE3A1',
    fontSize: 16,
    fontWeight: '700',
    marginTop: Spacing.two,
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
    fontSize: 16,
    fontWeight: '700',
  },
});
