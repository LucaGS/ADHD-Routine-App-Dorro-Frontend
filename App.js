import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Alert } from 'react-native';
import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Provider as PaperProvider, Text, ActivityIndicator } from 'react-native-paper';
import LoginScreen from './components/LoginScreen';
import WelcomeScreen from './components/WelcomeScreen';
import MainScreen from './components/MainScreen';
import SignupScreen from './components/SignupScreen';
import RoutineScreen from './components/RoutineScreen';
import StartedRoutineSession from './components/StartedRoutineSession';
import SettingsScreen from './components/SettingsScreen';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import messaging from '@react-native-firebase/messaging';
import { BackendUrl } from './constants';
const AppContent = () => {
  const Stack = createStackNavigator();
  const [initialRoute, setInitialRoute] = useState('Welcome');
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();
  const [deviceToken ,setDeviceToken] = useState('Test');


 
  useEffect(() => {
    const getFcmToken = async () => {
      try {
        await messaging().registerDeviceForRemoteMessages();

        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (!enabled) {
          console.log('FCM permission not granted:', authStatus);
          return;
        }

        const token = await messaging().getToken();
        setDeviceToken(token);
        console.log('FCM Token:', token);
        Alert.alert('Dein Device Token', token);
      } catch (err) {
        console.log('FCM setup error:', err);
      }
    };
    const sendDeviceToken = async () => {
      try{
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }
            const response = await fetch(`${BackendUrl}/api/v1/auth/DeviceToken`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                
                body: deviceToken
            });

            if (!response.ok) {
                throw new Error('Failed to Send Device Token');
            }
        } catch (error) {
            console.error('Failed to Send Device Token: ', error);
        }
    }
    const checkAuth = async () => {
      const token = await AsyncStorage.getItem('token');
      if (token) {
        console.log('Token found');
        setInitialRoute('Main');
      } else {
        console.log('No token found');
      }
      setLoading(false);
    };
    getFcmToken();
    checkAuth();
    sendDeviceToken();
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading...</Text>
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
            options={{ headerShown: true }}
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
              title: route.params?.routineName || 'Session'
            })}
          />
          <Stack.Screen 
            name="Settings" 
            component={SettingsScreen}
            options={{ 
              title: 'Einstellungen'
            }}
          />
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
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 10,
  },
});
