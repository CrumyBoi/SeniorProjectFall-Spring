import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Location from 'expo-location';
import { Link } from 'expo-router';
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
import { backendApiUrl } from '@/lib/backend';

type StationSummary = {
  station_name: string;
  expires_at: string;
};

type ScanResult = {
  success: boolean;
  reason: string | null;
  message: string;
};

export default function QRScanScreen() {
  const { width, height } = useWindowDimensions();
  const [stationName, setStationName] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanMessage, setScanMessage] = useState('');
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationStatus, setLocationStatus] = useState('Requesting location permission...');
  const [checkedIn, setCheckedIn] = useState(false);
  const [sessionCheckError, setSessionCheckError] = useState(false);
  const [sessionCheckComplete, setSessionCheckComplete] = useState(Platform.OS !== 'web');
  const hasRequestedLocationRef = useRef(false);
  const hasScannedRef = useRef(false);

  const welcomeMessage = stationName
    ? `Welcome to ${stationName}`
    : !sessionCheckComplete
      ? 'Checking station session...'
      : checkedIn
        ? 'Station ready'
        : 'Station not activated';

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    let cancelled = false;
    const checkStationSession = async () => {
      try {
        const response = await fetch(backendApiUrl('/api/station/me'), {
          credentials: 'include',
        });

        if (response.status === 401) {
          if (!cancelled) {
            setCheckedIn(false);
            setStationName(null);
          }
          return;
        }

        if (!response.ok) {
          throw new Error(`Station session check failed with status ${response.status}.`);
        }

        if (!cancelled) {
          const station = (await response.json()) as StationSummary;
          setStationName(station.station_name);
          setCheckedIn(true);
        }
      } catch (error: unknown) {
        console.error('Failed to check the station session.', error);
        if (!cancelled) setSessionCheckError(true);
      } finally {
        if (!cancelled) setSessionCheckComplete(true);
      }
    };

    void checkStationSession();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const ensureLocationReady = async (): Promise<Location.LocationObject | null> => {
    if (location) return location;

    try {
      const permissionStatus = await Location.requestForegroundPermissionsAsync();
      if (permissionStatus.status !== 'granted') {
        setLocationStatus('Location permission was not granted; scan will be sent without location.');
        return null;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation);
      setLocationStatus('Your location is:');
      return currentLocation;
    } catch (error: unknown) {
      console.error('Could not get the current location.', error);
      setLocationStatus('Could not get current location; scan will be sent without location.');
      return null;
    }
  };

  const handleBarcodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (hasScannedRef.current) return;

    if (!sessionCheckComplete) {
      setScanMessage('Checking station session. Please wait.');
      return;
    }

    if (Platform.OS !== 'web' || !checkedIn) {
      setScanMessage(
        sessionCheckError
          ? 'Could not verify the station session. Check the connection and reload.'
          : 'Activate this station by opening its station link before scanning tickets.'
      );
      return;
    }

    hasScannedRef.current = true;

    const scannedPath = data
      .replace(/^[a-z][a-z\d+.-]*:\/\/[^/]+/i, '')
      .split(/[?#]/, 1)[0];
    const pathSegments = scannedPath.split('/').filter(Boolean);
    if (pathSegments.length !== 2 || pathSegments[0] !== 't') {
      setScanMessage('This QR code is not a valid ticket link.');
      return;
    }

    try {
      const scanLocation = location ?? (await ensureLocationReady());
      const response = await fetch(backendApiUrl('/api/scans'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticket_token: pathSegments[1],
          latitude: scanLocation?.coords.latitude ?? null,
          longitude: scanLocation?.coords.longitude ?? null,
          accuracy: scanLocation?.coords.accuracy ?? null,
        }),
      });

      if (response.status === 401) {
        setCheckedIn(false);
        setStationName(null);
        setScanMessage('Station session expired. Open the station link again.');
        return;
      }

      if (!response.ok) {
        throw new Error(`Scan request failed with status ${response.status}.`);
      }

      const result = (await response.json()) as ScanResult;
      setScanMessage(result.message);
    } catch (error: unknown) {
      console.error('Failed to submit ticket scan.', error);
      setScanMessage('Could not submit the scan. Check the backend connection and try again.');
    }
  };

  const scanAgain = () => {
    hasScannedRef.current = false;
    setScanMessage('');
  };

  // expo-camera on web captures the initial `onBarcodeScanned` callback when the scanner starts,
  // so delegate through a ref to always read the latest session and location state.
  const latestScanHandlerRef = useRef(handleBarcodeScanned);
  useEffect(() => {
    latestScanHandlerRef.current = handleBarcodeScanned;
  });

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
                onBarcodeScanned={
                  sessionCheckComplete
                    ? (result) => {
                        void latestScanHandlerRef.current(result);
                      }
                    : undefined
                }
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
          {checkedIn && (
            <ThemedText style={styles.checkedInText}>Station session active.</ThemedText>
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
