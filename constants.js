import { Platform } from 'react-native';

const ServerUrl = "https://spring-boot-production-3256.up.railway.app";

// Im Web laufen die Aufrufe über denselben Server, der die Seite ausliefert
// (Caddy leitet /api an das Backend weiter, siehe web/Caddyfile). So braucht
// das Backend keine CORS-Freigabe.
export const BackendUrl = Platform.OS === 'web' ? '' : ServerUrl;
