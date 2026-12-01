import Constants from 'expo-constants';

const fromExtra = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ??
  fromExtra ??
  'https://tectalk-api.onrender.com'
).replace(/\/+$/, '');

/** Nome do cabeçalho que leva o token. Só muda em testes atrás de proxies que barram o Authorization. */
export const AUTH_HEADER = process.env.EXPO_PUBLIC_AUTH_HEADER ?? 'Authorization';
