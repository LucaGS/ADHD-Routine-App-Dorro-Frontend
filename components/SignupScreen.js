import React, { useState } from 'react';
import { View } from 'react-native';
import { Text, TextInput, Button, Surface } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import 'react-native-gesture-handler';

const SignupScreen = ({ navigation }) => {
  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [userExists, setUserExists] = useState(false);

  const handleSignup = async () => {
    if (password !== confirmPassword) {
      console.log('Passwörter stimmen nicht überein');
      return;
    }

    try {
      const response = await fetch(`${BackendUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        
        body: JSON.stringify({
          firstname,
          lastname,
          email,
          password
        })
      });

      if (response.status === 409) {
        setUserExists(true);
        return;
      }

      if (!response.ok) {
        throw new Error('Registration failed');
      }

      const data = await response.json();
      
      if (data.token) {
        await AsyncStorage.setItem('token', data.token);
        console.log('Token saved successfully: ', data.token);
        
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' }],
        });
      } else {
        setUserExists(true);
      }
    } catch (error) {
      console.error('Registration error:', error);
      setUserExists(true);
    }
  };

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa', padding: 20 }}>
      <Surface style={{ padding: 20, borderRadius: 10, width: '100%', maxWidth: 400 }}>
        <Text variant="headlineMedium" style={{ marginBottom: 20 }}>Registrieren</Text>
        {userExists && (
          <Text style={{ color: 'red', marginBottom: 10 }}>Benutzer existiert bereits</Text>
        )}
        <TextInput
          mode="outlined"
          label="Vorname"
          value={firstname}
          onChangeText={setFirstname}
          autoCapitalize="none"
          style={{ marginBottom: 10 }}
        />
        <TextInput
          mode="outlined"
          label="Nachname"
          value={lastname}
          onChangeText={setLastname}
          autoCapitalize="none"
          style={{ marginBottom: 10 }}
        />
        <TextInput
          mode="outlined"
          label="Email"
          value={email}
          onChangeText={(text) => setEmail(text.toLowerCase())}
          autoCapitalize="none"
          style={{ marginBottom: 10 }}
        />
        <TextInput
          mode="outlined"
          label="Passwort"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          style={{ marginBottom: 10 }}
        />
        <TextInput
          mode="outlined"
          label="Passwort bestätigen"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          style={{ marginBottom: 20 }}
        />
        <Button
          mode="contained"
          onPress={handleSignup}
          style={{ marginBottom: 10 }}
        >
          Registrieren
        </Button>
        <Button
          mode="text"
          onPress={() => navigation.navigate('Login')}
        >
          Bereits ein Konto? Anmelden
        </Button>
      </Surface>
    </View>
  );
};

export default SignupScreen;
