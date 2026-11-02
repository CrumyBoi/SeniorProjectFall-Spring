import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { getStationById, type Station } from '@/lib/stations';
import { getSupabaseClient } from '@/lib/supabase';
import { validateAndRedeemTicket } from '@/lib/tickets';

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
  const { stationId } = useLocalSearchParams<{ stationId?: string }>();
  const [station, setStation] = useState<Station | null>(null);
  const [stationLookupStatus, setStationLookupStatus] = useState<
    'waiting' | 'loading' | 'loaded' | 'not-found' | 'error'
  >(stationId ? 'waiting' : 'not-found');
  const [permission, requestPermission] = useCameraPermissions();
  const [scanMessage, setScanMessage] = useState('');
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationStatus, setLocationStatus] = useState('Requesting location permission...');
  const hasRequestedLocationRef = useRef(false);
  const hasScannedRef = useRef(false);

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

  const saveScanEvent = async (
    patientToken: string,
    currentStationId: string,
    currentLocation: Location.LocationObject
  ) => {
    const { error } = await getSupabaseClient().from('scan_events').insert({
      station_id: currentStationId,
      patient_token: patientToken,
      server_timestamp: new Date().toISOString(),
      latitude: currentLocation.coords.latitude,
      longitude: currentLocation.coords.longitude,
      status: 'success',
      ticket_id: null,
      failure_reason: null,
    });

    if (error) {
      throw error;
    }
  };

  const handleBarcodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (hasScannedRef.current) return;
    hasScannedRef.current = true;

    const trimmedData = data.trim();

    if (!trimmedData) {
      setScanMessage('This QR code is empty.');
      return;
    }

    if (!location) {
      setScanMessage('Location not available yet. Please wait a moment and scan again.');
      return;
    }

    try {
      const url = new URL(trimmedData);
      if (url && stationId) {
        setStationLookupStatus('loading');
        try {
          const result = await getStationById(stationId);
          setStation(result);
          setStationLookupStatus(result ? 'loaded' : 'not-found');

          if (!result) {
            setScanMessage('This station could not be found.');
            return;
          }

          if (!locationVerified) {
            setScanMessage('Scan failed: you must be within 100 meters of the station.');
            return;
          }

          await saveScanEvent(trimmedData, stationId, location);
          setScanMessage('Scan accepted and saved to the database.');
          return;
        } catch (error: unknown) {
          console.error('Failed to retrieve station from Supabase or save the scan.', error);
          setStationLookupStatus('error');
          setScanMessage('This scan could not be recorded in the database.');
          return;
        }
      }
    } catch {
      // treated as a raw ticket code instead of a URL
    }

    try {
      const result = await validateAndRedeemTicket({
        ticketCode: trimmedData,
        stationId: stationId ?? null,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      setScanMessage(`Ticket ${result.ticket_code} was redeemed successfully.`);
    } catch (error: unknown) {
      console.error('Ticket validation failed.', error);
      setScanMessage(
        error instanceof Error ? error.message : 'This ticket could not be validated.'
      );
    }
  };

  const scanAgain = () => {
    hasScannedRef.current = false;
    setScanMessage('');
    setStation(null);
    setStationLookupStatus(stationId ? 'waiting' : 'not-found');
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
          <ThemedText style={styles.welcomeMessage}>{welcomeMessage}</ThemedText>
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
                <Pressable
                  accessibilityRole="button"
                  onPress={scanAgain}
                  style={({ pressed }) => [styles.permissionButton, pressed && styles.buttonPressed]}>
                  <ThemedText style={styles.buttonText}>Scan another code</ThemedText>
                </Pressable>
              </View>
            )}
          </View>
          <ThemedText style={styles.locationText}>
            {location
              ? `${locationStatus} (${location.coords.latitude}, ${location.coords.longitude})`
              : locationStatus}
          </ThemedText>
          {locationVerified && (
            <ThemedText style={styles.verifiedText}>Location Verified</ThemedText>
          )}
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
  welcomeMessage: {
    color: '#F4F0E8',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.two,
    textAlign: 'center',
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
  verifiedText: {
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
    fontSize: 14,
    fontWeight: '700',
  },
});
