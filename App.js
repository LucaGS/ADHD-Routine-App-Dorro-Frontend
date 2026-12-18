import { StatusBar } from 'expo-status-bar';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getToken, refreshToken } from './auth/tokenStorage';
import { Provider as PaperProvider, ActivityIndicator } from 'react-native-paper';
import LoginScreen from './components/LoginScreen';
import WelcomeScreen from './components/WelcomeScreen';
import MainScreen from './components/MainScreen';
import SignupScreen from './components/SignupScreen';
import RoutineScreen from './components/RoutineScreen';
import StartedRoutineSession from './components/StartedRoutineSession';
import SettingsScreen from './components/SettingsScreen';
import TemplatesScreen from './components/TemplatesScreen';
import HistoryScreen from './components/HistoryScreen';
import RewardsScreen from './components/RewardsScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addResponseListener, getLastResponse, routineFromResponse, isSnoozeResponse, snoozeReminder } from './lib/notifications';
import { loadActiveSession, sessionRouteParams } from './lib/activeSession';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { registerPushToken } from './utils/pushToken';
const Stack = createStackNavigator();
const navigationRef = createNavigationContainerRef();
const handledMarkers = new Set();

// Das Foreground-Verhalten der Notifications legt lib/notifications.js fest.

const AppContent = () => {
  const [initialRoute, setInitialRoute] = useState('Welcome');
  const [loading, setLoading] = useState(true);
  const { theme, navigationTheme, isDarkMode } = useTheme();
  // Quer auf Tablets/Foldables oder mit Kamera-Aussparung an der Seite:
  // Inhalte nicht unter Aussparung oder seitliche Navigationsleiste legen.
  // Oben und unten kümmern sich Kopfzeile und die einzelnen Screens.
  const insets = useSafeAreaInsets();

  // Angemeldete Nutzer landen direkt bei ihren Routinen.
  useEffect(() => {
    getToken()
      .then((token) => {
        setInitialRoute(token ? 'Main' : 'Welcome');
        // Push-Token im Hintergrund registrieren, ohne den Start zu blockieren.
        if (token) registerPushToken(token);
        // Login verlängern, damit man nicht nach Ablauf des Tokens plötzlich
        // vor einer Fehlermeldung steht. Ist es ungültig, schickt die
        // Startseite zur Anmeldung.
        if (token) refreshToken();
      })
      .catch(() => setInitialRoute('Welcome'))
      .finally(() => setLoading(false));
  }, []);


 

  // Beim Öffnen der App: Läuft noch eine Routine, geht es direkt dort weiter.
  // Tipp auf eine Routine-Erinnerung startet die Routine direkt.
  const pendingParamsRef = useRef(null);
  const openSession = (params) => {
    if (!navigationRef.isReady()) {
      pendingParamsRef.current = params;
      return;
    }
    navigationRef.navigate('StartedRoutineSession', params);
  };

  const resumeActiveSession = async () => {
    const token = await getToken();
    if (!token) return false;
    const session = await loadActiveSession();
    if (!session) return false;
    openSession(sessionRouteParams(session));
    return true;
  };

  // Android liefert die zuletzt angetippte Benachrichtigung bei jedem Start
  // erneut. Jede nur einmal behandeln, sonst würde eine alte Erinnerung die
  // laufende Routine überschreiben.
  const HANDLED_KEY = 'handled-notification';
  const openRoutineFromNotification = async (response) => {
    const id = response?.notification?.request?.identifier;
    const date = response?.notification?.date;
    const marker = `${id}:${date}`;
    if (id) {
      if (handledMarkers.has(marker)) return false;
      handledMarkers.add(marker);
      const handled = await AsyncStorage.getItem(HANDLED_KEY).catch(() => null);
      if (handled === marker) return false;
      await AsyncStorage.setItem(HANDLED_KEY, marker).catch(() => {});
    }
    // "In 10 Min.": neu planen und, falls gerade nichts läuft, die App gleich
    // wieder schließen. Die Erinnerung soll stören, nicht die App.
    if (isSnoozeResponse(response)) {
        await snoozeReminder(response).catch((err) => console.error('Snooze fehlgeschlagen:', err));
        const session = await loadActiveSession().catch(() => null);
        if (!session && Platform.OS === 'android') BackHandler.exitApp();
        // Läuft eine Routine, geht es mit ihr weiter.
        return !session;
    }
    const routine = routineFromResponse(response);
    if (!routine) return false;
    const token = await getToken();
    if (!token) return false;
    // Eine laufende Routine hat Vorrang vor einer neuen Erinnerung.
    if (await resumeActiveSession()) return true;
    openSession({ routineId: routine.id, routineName: routine.name, routine });
    return true;
  };

  useEffect(() => {
    getLastResponse()
      .then((response) => (response ? openRoutineFromNotification(response) : false))
      .catch(() => false)
      .then((opened) => opened || resumeActiveSession())
      .catch(() => {});
    const subscription = addResponseListener(openRoutineFromNotification);
    return () => subscription.remove();
  }, []);

  const handleNavigationReady = () => {
    const params = pendingParamsRef.current;
    if (!params) return;
    pendingParamsRef.current = null;
    navigationRef.navigate('StartedRoutineSession', params);
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <PaperProvider theme={theme}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
      <NavigationContainer theme={navigationTheme} ref={navigationRef} onReady={handleNavigationReady}>
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{
            headerStyle: {
              backgroundColor: theme.colors.background,
              elevation: 0,
              shadowOpacity: 0,
            },
            headerTintColor: theme.colors.primary,
            headerTitleStyle: {
              color: theme.colors.onSurface,
              fontWeight: '600',
            },
            headerBackTitle: 'Zurück',
            cardStyle: {
              backgroundColor: theme.colors.background,
              paddingLeft: insets.left,
              paddingRight: insets.right,
            },
          }}
        >
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Anmelden' }} />
          <Stack.Screen name="Signup" component={SignupScreen} options={{ title: 'Konto erstellen' }} />
          <Stack.Screen name="Main" component={MainScreen} options={{ title: 'Meine Routinen' }} />
          <Stack.Screen
            name="Routine"
            component={RoutineScreen}
            options={({ route }) => ({ title: route.params?.routineName || 'Routine' })}
          />
          <Stack.Screen
            name="StartedRoutineSession"
            component={StartedRoutineSession}
            options={({ route }) => ({
              title: route.params?.routineName || 'Routine',
              gestureEnabled: false,
            })}
          />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Einstellungen' }} />
          <Stack.Screen name="Templates" component={TemplatesScreen} options={{ title: 'Vorlagen' }} />
          <Stack.Screen name="History" component={HistoryScreen} options={{ title: 'Verlauf & Erfolge' }} />
          <Stack.Screen name="Rewards" component={RewardsScreen} options={{ title: 'Belohnungen' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </PaperProvider>
  );
};

export default function App() {
  return (
    // Ohne diese Wurzel erkennt react-native-gesture-handler keine Gesten:
    // Ziehen in den Listen (Aktivitäten, Routinen sortieren) tut dann nichts.
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
