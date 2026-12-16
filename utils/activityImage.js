import * as FileSystem from "expo-file-system/legacy";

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
  const dir = activityImageDir();
  if (!fileName || !dir) return null;
  return `${dir}/${fileName}`;
};

export const saveCameraAssetAsActivityImage = async (assetUri) => {
  const dir = await ensureActivityImageDir();
  const fileName = `activity-${Date.now()}.jpg`;
  const destination = `${dir}/${fileName}`;
  await FileSystem.copyAsync({ from: assetUri, to: destination });
  return { fileName, localUri: destination };
};
