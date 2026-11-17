import { router } from 'expo-router';
import { ImageBackground, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const { width, height } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;

  return (
    <ImageBackground
      source={require('../../assets/images/landingpagebg.png')}
      resizeMode="stretch"
      style={[styles.container, { width, height }]}>
      <SafeAreaView style={styles.safeArea}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/login')}
          style={({ pressed }) => [styles.adminLoginButton, pressed && styles.adminLoginButtonPressed]}>
          <ThemedText style={styles.adminLoginButtonText}>Admin login</ThemedText>
        </Pressable>

        <View style={styles.content}>
          <View style={styles.mark} accessibilityElementsHidden>
            <View style={styles.finderTopLeft} />
            <View style={styles.finderTopRight} />
            <View style={styles.finderBottomLeft} />
            <View style={styles.codeDotOne} />
            <View style={styles.codeDotTwo} />
            <View style={styles.codeDotThree} />
            <View style={styles.codeDotFour} />
          </View>
          <View style={[styles.textCard, styles.locationCard]}>
            <ThemedText style={styles.eyebrow}>Kitfox landing page</ThemedText>
            <ThemedText style={styles.title}>Welcome to the KitFox Station check-in</ThemedText>
            <ThemedText style={styles.description}>
              Press the button below to open the QR scanner.
            </ThemedText>
          </View>

          {isDesktop && (
            <View style={styles.warning}>
              <ThemedText style={styles.warningTitle}>If you're seeing this that means you're not on a phone.</ThemedText>
              <ThemedText style={styles.warningText}>
                This website is made for Mobile, because you will have to scan a QR code. Duh.
              </ThemedText>
            </View>
          )}

          {!isDesktop && (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/qrscan')}
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
              <ThemedText style={styles.buttonText}>Open QR scanner</ThemedText>
              <ThemedText style={styles.buttonArrow}>&#8594;</ThemedText>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
      <ThemedText pointerEvents="none" style={styles.attribution}>
        Assets provided by Tom Egan, Found on Figma.com
      </ThemedText>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  attribution: {
    position: 'absolute',
    left: Spacing.three,
    bottom: Spacing.three,
    color: '#C0D1C8',
    fontSize: 12,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 440,
    alignItems: 'center',
    paddingVertical: Spacing.five,
  },
  mark: {
    width: 76,
    height: 76,
    marginBottom: Spacing.five,
    position: 'relative',
  },
  finderTopLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 30,
    height: 30,
    borderWidth: 5,
    borderColor: '#F4F0E8',
    borderRadius: 4,
  },
  finderTopRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 30,
    height: 30,
    borderWidth: 5,
    borderColor: '#F4F0E8',
    borderRadius: 4,
  },
  finderBottomLeft: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderWidth: 5,
    borderColor: '#F4F0E8',
    borderRadius: 4,
  },
  codeDotOne: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 11,
    height: 11,
    backgroundColor: '#F27B5B',
    borderRadius: 2,
  },
  codeDotTwo: {
    position: 'absolute',
    right: 18,
    bottom: 2,
    width: 8,
    height: 8,
    backgroundColor: '#F4F0E8',
    borderRadius: 2,
  },
  codeDotThree: {
    position: 'absolute',
    right: 2,
    bottom: 18,
    width: 8,
    height: 8,
    backgroundColor: '#F4F0E8',
    borderRadius: 2,
  },
  codeDotFour: {
    position: 'absolute',
    right: 19,
    bottom: 18,
    width: 7,
    height: 7,
    backgroundColor: '#F27B5B',
    borderRadius: 2,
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
  eyebrow: {
    color: '#FF9A52',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.three,
  },
  title: {
    color: '#F4F0E8',
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 42,
    textAlign: 'center',
    maxWidth: 380,
  },
  description: {
    color: '#C0D1C8',
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
    marginTop: Spacing.three,
    maxWidth: 340,
  },
  warning: {
    width: '100%',
    marginTop: Spacing.four,
    padding: Spacing.three,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D18A56',
    backgroundColor: '#202522',
  },
  warningTitle: {
    color: '#F4B27E',
    fontSize: 14,
    fontWeight: '700',
  },
  warningText: {
    color: '#D4DCD6',
    fontSize: 14,
    lineHeight: 20,
    marginTop: Spacing.one,
  },
  button: {
    width: '100%',
    minHeight: 56,
    marginTop: Spacing.five,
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
  buttonArrow: {
    color: '#FF9A52',
    fontSize: 19,
    fontWeight: '700',
  },
  adminLoginButton: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 10,
    minWidth: 108,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#f9fafb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminLoginButtonPressed: {
    opacity: 0.8,
  },
  adminLoginButtonText: {
    color: '#f3f4f6',
    fontSize: 14,
    fontWeight: '700',
  },
});
