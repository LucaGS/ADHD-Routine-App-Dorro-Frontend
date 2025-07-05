import React from 'react';
import { View, Image } from 'react-native';
import { Text, Button, Surface } from 'react-native-paper';
import 'react-native-gesture-handler';

const WelcomeScreen = ({ navigation }) => {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa', padding: 20 }}>
      <Surface style={{ padding: 20, borderRadius: 10, alignItems: 'center', width: '100%', maxWidth: 400 }}>
        <Image 
          source={require('../assets/icon.png')} 
          style={{ width: 200, height: 200, marginBottom: 30 }} 
          resizeMode="contain"
        />
        <Text variant="headlineLarge" style={{ marginBottom: 10 }}>Willkommen!</Text>
        <Text variant="bodyLarge" style={{ textAlign: 'center', marginBottom: 40 }}>
          Beginnen Sie Ihre Reise mit uns. Melden Sie sich an oder erstellen Sie ein Konto, um fortzufahren.
        </Text>

        <Button 
          mode="contained" 
          onPress={() => navigation.navigate('Login')}
          style={{ marginBottom: 20, width: '100%' }}
        >
          Login
        </Button>

        <Button 
          mode="outlined" 
          onPress={() => navigation.navigate('Signup')}
          style={{ width: '100%' }}
        >
          Konto erstellen
        </Button>
      </Surface>
    </View>
  );
};

export default WelcomeScreen;
