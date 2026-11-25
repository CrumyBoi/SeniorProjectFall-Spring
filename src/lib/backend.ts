const backendOrigin = process.env.EXPO_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, '');

export function backendApiUrl(path: string): string {
  if (!backendOrigin) {
    throw new Error('EXPO_PUBLIC_BACKEND_URL must be set to the backend origin.');
  }

  return `${backendOrigin}/${path.replace(/^\/+/, '')}`;
}
