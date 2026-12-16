import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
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
import { ThemeProvider, useTheme } from './context/ThemeContext';
import * as Notifications from 'expo-notifications';
import { registerPushToken } from './utils/pushToken';
const Stack = createStackNavigator();

// Foreground-Verhalten der Notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const AppContent = () => {
  const [initialRoute, setInitialRoute] = useState('Welcome');
  const [loading, setLoading] = useState(true);
  const { theme, navigationTheme, isDarkMode } = useTheme();

  // Angemeldete Nutzer landen direkt bei ihren Routinen.
  useEffect(() => {
    AsyncStorage.getItem('token')
      .then((token) => {
        setInitialRoute(token ? 'Main' : 'Welcome');
        // Push-Token im Hintergrund registrieren, ohne den Start zu blockieren.
        if (token) registerPushToken(token);
      })
      .catch(() => setInitialRoute('Welcome'))
      .finally(() => setLoading(false));
  }, []);


 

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
      <NavigationContainer theme={navigationTheme}>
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
