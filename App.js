import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { addResponseListener, getLastResponse, routineFromResponse } from './lib/notifications';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import messaging from '@react-native-firebase/messaging';
import { BackendUrl } from './constants';
const Stack = createStackNavigator();
const navigationRef = createNavigationContainerRef();

const AppContent = () => {
  const [initialRoute, setInitialRoute] = useState('Welcome');
  const [loading, setLoading] = useState(true);
  const { theme, navigationTheme, isDarkMode } = useTheme();

  // Angemeldete Nutzer landen direkt bei ihren Routinen.
  useEffect(() => {
    AsyncStorage.getItem('token')
      .then((token) => setInitialRoute(token ? 'Main' : 'Welcome'))
      .catch(() => setInitialRoute('Welcome'))
      .finally(() => setLoading(false));
  }, []);


 
  useEffect(() => {
  const setupPush = async () => {
    try {
      // 1. Token direkt von Firebase holen
      await messaging().registerDeviceForRemoteMessages();
      const authStatus = await messaging().requestPermission();
      
      if (authStatus === messaging.AuthorizationStatus.AUTHORIZED) {
        const token = await messaging().getToken();
        console.log('Aktueller FCM Token:', token);

        // 2. Auth-Token aus dem Speicher holen
        const userAuthToken = await AsyncStorage.getItem('token');

        // 3. Wenn beides da ist, sofort ans Backend senden
        if (userAuthToken && token) {
          const response = await fetch(`${BackendUrl}/api/v1/auth/DeviceToken`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${userAuthToken}`,
              'Content-Type': 'application/json'   
            },
            body: JSON.stringify(token) // Wir senden es als JSON-String
          });

          if (response.ok) {
            console.log("Token erfolgreich synchronisiert!");
          }
        }
      }
    } catch (err) {
      console.error('Push Setup Fehler:', err);
    }
  };

  setupPush();
}, []);

  // Tipp auf eine Routine-Erinnerung startet die Routine direkt.
  const pendingRoutineRef = useRef(null);
  const openRoutineFromNotification = async (response) => {
    const routine = routineFromResponse(response);
    if (!routine) return;
    const token = await AsyncStorage.getItem('token');
    if (!token) return;
    if (!navigationRef.isReady()) {
      pendingRoutineRef.current = routine;
      return;
    }
    navigationRef.navigate('StartedRoutineSession', {
      routineId: routine.id,
      routineName: routine.name,
      routine,
    });
  };

  useEffect(() => {
    getLastResponse()
      .then((response) => response && openRoutineFromNotification(response))
      .catch(() => {});
    const subscription = addResponseListener(openRoutineFromNotification);
    return () => subscription.remove();
  }, []);

  const handleNavigationReady = () => {
    const routine = pendingRoutineRef.current;
    if (!routine) return;
    pendingRoutineRef.current = null;
    navigationRef.navigate('StartedRoutineSession', { routineId: routine.id, routineName: routine.name, routine });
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
            cardStyle: { backgroundColor: theme.colors.background },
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
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
