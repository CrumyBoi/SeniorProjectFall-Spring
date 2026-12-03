import { Platform } from 'react-native';

const backendOrigin = process.env.EXPO_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, '');

export function backendApiUrl(path: string): string {
  const normalizedPath = `/${path.replace(/^\/+/, '')}`;

  if (!backendOrigin) {
    if (Platform.OS === 'web') {
      return normalizedPath;
    }
    throw new Error('EXPO_PUBLIC_BACKEND_URL must be set to the backend origin.');
  }

  return `${backendOrigin}${normalizedPath}`;
}
