import { Alert, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { BackendUrl } from '../constants';

// Holt Expo Push Token (immer frisch) und sendet ihn als text/plain an das Backend.
export const registerPushToken = async (jwt) => {
  try {
    if (!jwt) {
      console.log('Kein JWT vorhanden, Token wird nicht gesendet.');
      return null;
    }

    if (Platform.OS === 'web') {
      console.log('Push Notifications werden im Web nicht unterstützt.');
      return null;
    }

    // Hinweis: Constants.isDevice gibt es seit Expo SDK 51 nicht mehr (immer undefined),
    // deshalb wurde hier bisher nie ein Token geholt. Auf Emulatoren ohne Play-Dienste
    // schlägt getExpoPushTokenAsync fehl und landet im catch unten.

    // Berechtigung
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const permission = await Notifications.requestPermissionsAsync();
      finalStatus = permission.status;
    }
    if (finalStatus !== 'granted') {
      console.log('Push Permission verweigert');
      Alert.alert('Hinweis', 'Bitte aktiviere Benachrichtigungen in den Einstellungen.');
      return null;
    }

    // Android: Channel mit hoher Priorität setzen (für Timer/Reminder)
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('routine-timer', {
        name: 'Routine Timer',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF8A00',
      });
    }

    const getFreshToken = async () => {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;
      const { data } = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      );
      let token = data ?? '';
      if (token.startsWith('ExponentPushToken[')) {
        token = token.replace('ExponentPushToken[', 'ExpoPushToken[');
      }
      return token.trim();
    };

    const sendToken = async (token) => {
      return fetch(`${BackendUrl}/api/v1/auth/DeviceToken`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`,
          'Content-Type': 'text/plain',
        },
        body: token,
      });
    };

    // Immer frischen Token holen
    let token = await getFreshToken();
    if (!token.startsWith('ExpoPushToken[')) {
      console.warn('Unerwartetes Token-Präfix, Token wird nicht gesendet.');
      return null;
    }

    let response = await sendToken(token);

    if (response.status === 400) {
      console.warn('Backend 400 erhalten, hole neuen Token und versuche erneut ...');
      token = await getFreshToken();
      if (!token.startsWith('ExpoPushToken[')) {
        console.warn('Unerwartetes Token-Präfix beim Retry, Token wird nicht gesendet.');
        return null;
      }
      response = await sendToken(token);
    }

    if (response.ok) {
      console.log('Device Token erfolgreich synchronisiert');
    } else {
      const errorData = await response.text();
      console.error('Backend Fehler:', response.status, errorData);
    }

    return token;
  } catch (error) {
    console.error('Fehler bei registerPushToken:', error);
    return null;
  }
};
