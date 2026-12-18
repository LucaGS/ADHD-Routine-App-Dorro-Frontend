import React, { useRef, useState } from 'react';
import { StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, HelperText } from 'react-native-paper';
import { setToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';
import { useTheme } from '../context/ThemeContext';
import { registerPushToken } from '../utils/pushToken';
import { TextField } from './ui';
import { useAndroidKeyboardPadding } from '../lib/layout';
import { fetchWhileWaking } from '../lib/wakeFetch';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LoginScreen = ({ navigation, route }) => {
  const expired = !!route?.params?.expired;
  const { theme } = useTheme();
  // Android zeichnet randlos: Platz für die Navigationsleiste lassen.
  const insets = useSafeAreaInsets();
  const keyboardPadding = useAndroidKeyboardPadding();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [waking, setWaking] = useState(false);
  const [secureTextEntry, setSecureTextEntry] = useState(true);
  const passwordRef = useRef(null);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !loading;

  const handleLogin = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      // Nach einer Pause muss der Server erst aufwachen, das dauert etwas.
      const response = await fetchWhileWaking(
        `${BackendUrl}/api/v1/auth/authenticate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password,
          }),
        },
        { onWaking: () => setWaking(true) }
      );

      if (response.status === 401 || response.status === 403) {
        setError('E-Mail oder Passwort stimmt nicht. Prüfe beides und versuche es noch einmal.');
        return;
      }
      if (response.status === 429) {
        const seconds = Number(response.headers.get('Retry-After')) || 900;
        const minutes = Math.max(1, Math.ceil(seconds / 60));
        setError(`Zu viele Fehlversuche. Bitte warte ${minutes} ${minutes === 1 ? 'Minute' : 'Minuten'} und versuche es dann erneut.`);
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      if (!data.token) {
        setError('E-Mail oder Passwort stimmt nicht. Prüfe beides und versuche es noch einmal.');
        return;
      }

      await setToken(data.token);
      registerPushToken(data.token);
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch (err) {
      console.error('Login error:', err);
      setError('Keine Verbindung zum Server. Prüfe deine Internetverbindung und versuche es erneut.');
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
        <Text variant="bodyLarge" style={[styles.intro, { color: theme.colors.onSurfaceVariant }]}>
          {expired
            ? 'Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.'
            : 'Schön, dass du wieder da bist.'}
        </Text>

        <TextField
          mode="outlined"
          label="E-Mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          style={styles.input}
        />

        <TextField
          ref={passwordRef}
          mode="outlined"
          label="Passwort"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={secureTextEntry}
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          right={
            <TextInput.Icon
              icon={secureTextEntry ? 'eye' : 'eye-off'}
              onPress={() => setSecureTextEntry(!secureTextEntry)}
              accessibilityLabel={secureTextEntry ? 'Passwort anzeigen' : 'Passwort verbergen'}
            />
          }
          style={styles.input}
        />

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
          onPress={handleLogin}
          loading={loading}
          disabled={!canSubmit}
          contentStyle={styles.buttonContent}
          labelStyle={styles.buttonLabel}
        >
          Anmelden
        </Button>

        <Button
          mode="text"
          onPress={() => navigation.replace('Signup')}
          contentStyle={styles.buttonContent}
          style={styles.linkButton}
        >
          Noch kein Konto? Konto erstellen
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
  intro: {
    marginBottom: 24,
  },
  input: {
    marginBottom: 12,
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

export default LoginScreen;
