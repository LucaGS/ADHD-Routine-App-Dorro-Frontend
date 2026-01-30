import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Alert } from 'react-native';
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Provider as PaperProvider, Text, ActivityIndicator } from 'react-native-paper';
import * as Notifications from 'expo-notifications';

// Deine Komponenten
import LoginScreen from './components/LoginScreen';
import WelcomeScreen from './components/WelcomeScreen';
import MainScreen from './components/MainScreen';
import SignupScreen from './components/SignupScreen';
import RoutineScreen from './components/RoutineScreen';
import StartedRoutineSession from './components/StartedRoutineSession';
import SettingsScreen from './components/SettingsScreen';

// Kontext & Konstanten
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { BackendUrl } from './constants';
import { registerPushToken } from './utils/pushToken';

// Foreground-Behaviour der Notifications definieren
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const AppContent = () => {
  const Stack = createStackNavigator();
  const [initialRoute, setInitialRoute] = useState('Welcome');
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('--- Initialisierung startet ---');

        // 1. Authentifizierung prüfen (Initial Route festlegen)
        const userToken = await AsyncStorage.getItem('token');
        if (userToken) {
          console.log('User-Token gefunden');
          setInitialRoute('Main');
        } else {
          console.log('Kein User-Token gefunden');
        }

        // 2. Expo Push Token registrieren (nur wenn User eingeloggt)
        if (userToken) {
          await registerPushToken(userToken);
        }
      } catch (err) {
        console.error('Initialisierungsfehler:', err);
        Alert.alert("Fehler", "App konnte nicht vollständig initialisiert werden.");
      } finally {
        setLoading(false);
      }
    };

    initializeApp();
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme?.colors?.primary || '#6200ee'} />
        <Text style={styles.loadingText}>Lade App-Daten...</Text>
      </View>
    );
  }

  return (
    <PaperProvider theme={theme}>
      <NavigationContainer>
        <Stack.Navigator 
          initialRouteName={initialRoute}
          screenOptions={{
            headerStyle: {
              backgroundColor: theme.colors.primary,
            },
            headerTintColor: '#fff',
            headerTitleStyle: {
              fontWeight: 'bold',
            },
          }}
        >
          <Stack.Screen 
            name="Welcome" 
            component={WelcomeScreen} 
            options={{ headerShown: false }} 
          />
          <Stack.Screen 
            name="Login" 
            component={LoginScreen} 
            options={{ headerShown: false }} 
          />
          <Stack.Screen 
            name="Signup" 
            component={SignupScreen} 
            options={{ headerShown: true }} 
          />
          <Stack.Screen 
            name="Main" 
            component={MainScreen} 
            options={{ headerShown: true, title: 'Deine Routinen' }}
          />
          <Stack.Screen 
            name="Routine" 
            component={RoutineScreen} 
            options={{ headerShown: true }}
          />
          <Stack.Screen 
            name="StartedRoutineSession" 
            component={StartedRoutineSession}
            options={({ route }) => ({ 
              title: route.params?.routineName || 'Session läuft'
            })}
          />
          <Stack.Screen 
            name="Settings" 
            component={SettingsScreen}
            options={{ title: 'Einstellungen' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
      <StatusBar style="auto" />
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
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
}); 
