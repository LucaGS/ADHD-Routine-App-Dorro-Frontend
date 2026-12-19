import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";

const resolveBaseDir = () =>
  FileSystem.documentDirectory ??
  FileSystem.cacheDirectory ??
  // last-resort fallback for Expo dev client on Android
  'file:///data/user/0/host.exp.exponent/cache/';

// store under app-sandboxed folder that mirrors repo path "assets/images/"
const activityImageDir = () => {
  const base = resolveBaseDir();
  return base ? `${base}assets/images` : null;
};

export const ensureActivityImageDir = async () => {
  const dir = activityImageDir();
  if (!dir) {
    console.warn('[activityImage] Kein Datenverzeichnis verfuegbar, baseDir null');
    throw new Error('Kein Datenverzeichnis verfuegbar');
  }
  const dirInfo = await FileSystem.getInfoAsync(dir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  return dir;
};

export const buildActivityImagePath = (fileName) => {
  // Fotos liegen nur auf dem Handy. Im Browser gibt es sie nicht, und ein
  // file://-Pfad wuerde nur einen Ladefehler in der Konsole erzeugen.
  if (Platform.OS === 'web') return null;
  const dir = activityImageDir();
  if (!fileName || !dir) return null;
  return `${dir}/${fileName}`;
};

// Dateiendung aus Dateiname oder MIME-Typ (z. B. "IMG_1.png", "image/webp").
// Kamerafotos und unbekannte Formate landen als .jpg.
const pickExtension = (hint) => {
  const match = /(?:\.|\/)(jpe?g|png|webp|gif|heic|heif)$/i.exec(hint ?? '');
  if (!match) return 'jpg';
  const ext = match[1].toLowerCase();
  return ext === 'jpeg' ? 'jpg' : ext;
};

export const saveCameraAssetAsActivityImage = async (assetUri, nameHint) => {
  const dir = await ensureActivityImageDir();
  const fileName = `activity-${Date.now()}.${pickExtension(nameHint)}`;
  const destination = `${dir}/${fileName}`;
  await FileSystem.copyAsync({ from: assetUri, to: destination });
  return { fileName, localUri: destination };
};
