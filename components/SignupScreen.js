import React, { useRef, useState } from 'react';
import { StyleSheet, ScrollView, KeyboardAvoidingView, Platform, View } from 'react-native';
import { Button, HelperText, TextInput } from 'react-native-paper';
import { setToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';
import { useTheme } from '../context/ThemeContext';
import { registerPushToken } from '../utils/pushToken';
import { TextField } from './ui';
import { useAndroidKeyboardPadding } from '../lib/layout';
import { fetchWhileWaking } from '../lib/wakeFetch';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MIN_PASSWORD_LENGTH = 8;
// Das Backend nimmt höchstens 72 Zeichen an (Grenze von BCrypt).
const MAX_PASSWORD_LENGTH = 72;

const SignupScreen = ({ navigation }) => {
  const { theme } = useTheme();
  // Android zeichnet randlos: Platz für die Navigationsleiste lassen.
  const insets = useSafeAreaInsets();
  const keyboardPadding = useAndroidKeyboardPadding();
  const [firstname, setFirstname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Ein Passwortfeld mit "Anzeigen" statt zweimal tippen.
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [waking, setWaking] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const emailInvalid = email.length > 0 && !/^\S+@\S+\.\S+$/.test(email.trim());
  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;

  const canSubmit =
    firstname.trim() && email.trim() && password &&
    !emailInvalid && !passwordTooShort && !loading;

  const handleSignup = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);

    try {
      // Nach einer Pause muss der Server erst aufwachen, das dauert etwas.
      const response = await fetchWhileWaking(
        `${BackendUrl}/api/v1/auth/register`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firstname: firstname.trim(),
            email: email.trim().toLowerCase(),
            password,
          }),
        },
        { onWaking: () => setWaking(true) }
      );

      if (response.status === 409) {
        setError('Für diese E-Mail gibt es schon ein Konto. Melde dich stattdessen an.');
        return;
      }
      if (response.status === 400) {
        setError('Bitte prüfe deine Angaben: gültige E-Mail, Namen bis 100 Zeichen, Passwort mit 8 bis 72 Zeichen.');
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      if (!data.token) {
        throw new Error('No token in response');
      }

      await setToken(data.token);
      registerPushToken(data.token);
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch (err) {
      console.error('Registration error:', err);
      setError('Das Konto konnte nicht erstellt werden. Prüfe deine Internetverbindung und versuche es erneut.');
    } finally {
      setLoading(false);
      setWaking(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background, paddingBottom: keyboardPadding }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <TextField
          mode="outlined"
          label="Vorname"
          value={firstname}
          onChangeText={setFirstname}
          autoCapitalize="words"
          textContentType="givenName"
          autoComplete="name-given"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          style={styles.first}
        />

        <TextField
          ref={emailRef}
          mode="outlined"
          label="E-Mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={emailInvalid}
          style={styles.input}
        />
        <HelperText type="error" visible={emailInvalid}>
          Das sieht nicht nach einer E-Mail-Adresse aus.
        </HelperText>

        <TextField
          ref={passwordRef}
          mode="outlined"
          label="Passwort"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          maxLength={MAX_PASSWORD_LENGTH}
          textContentType="newPassword"
          autoComplete="new-password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={handleSignup}
          error={passwordTooShort}
          style={styles.input}
          right={
            <TextInput.Icon
              icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              onPress={() => setShowPassword((v) => !v)}
              accessibilityLabel={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
              forceTextInputFocus={false}
            />
          }
        />
        <HelperText type={passwordTooShort ? 'error' : 'info'} visible>
          Mindestens {MIN_PASSWORD_LENGTH} Zeichen.
        </HelperText>

        <HelperText type="error" visible={!!error} accessibilityLiveRegion="polite">
          {error}
        </HelperText>
        {waking && (
          <HelperText type="info" visible accessibilityLiveRegion="polite">
            Der Server wird gerade gestartet. Das dauert nach einer Pause bis zu einer Minute.
          </HelperText>
        )}

        <Button
          mode="contained"
          onPress={handleSignup}
          loading={loading}
          disabled={!canSubmit}
          contentStyle={styles.buttonContent}
          labelStyle={styles.buttonLabel}
        >
          Konto erstellen
        </Button>
        <Button
          mode="text"
          onPress={() => navigation.replace('Login')}
          contentStyle={styles.buttonContent}
          style={styles.linkButton}
        >
          Schon ein Konto? Anmelden
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  first: {
    marginBottom: 24,
  },
  input: {
    marginTop: 0,
  },
  buttonContent: {
    minHeight: 52,
  },
  buttonLabel: {
    fontSize: 17,
  },
  linkButton: {
    marginTop: 8,
  },
});

export default SignupScreen;
