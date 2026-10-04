const textEncoder = new TextEncoder();

async function bytesToHex(bytes: Uint8Array) {
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

async function digestSha256(value: string) {
  const data = textEncoder.encode(value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(hashBuffer));
}

async function hmacSha256(value: string, secret: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(value));
  return bytesToHex(new Uint8Array(signature));
}

export async function hashValue(value: string) {
  return digestSha256(value);
}

export async function hashSecret(value: string, secret: string) {
  return hmacSha256(value, secret);
}

export async function hashTokenForStorage(token: string) {
  const secret = process.env.EXPO_PUBLIC_HASH_SECRET ?? 'dev-secret';
  return hashSecret(token, secret);
}

export async function hashLinkForStorage(link: string) {
  return hashValue(link);
}
