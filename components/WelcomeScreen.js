import React from 'react';
import { View, Image, StyleSheet, ScrollView } from 'react-native';
import { Text, Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

const WelcomeScreen = ({ navigation }) => {
  const { theme } = useTheme();

  return (
    // Links/rechts polstert die Navigation schon; hier nur oben und unten.
    // Scrollbar, damit bei großer Systemschrift oder kleinem Display nichts
    // abgeschnitten wird.
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <View style={styles.hero}>
          <Image
            source={require('../assets/icon.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            accessible={false}
          />
          <Text variant="displaySmall" style={[styles.title, { color: theme.colors.onSurface }]} accessibilityRole="header">
            Ein Schritt nach dem anderen.
          </Text>
          <Text variant="bodyLarge" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
            Dorroo führt dich durch deine Routinen: immer nur die nächste Aufgabe, mit Timer und sanfter Erinnerung.
          </Text>
        </View>

        <View style={styles.actions}>
          <Button
            mode="contained"
            onPress={() => navigation.navigate('Signup')}
            contentStyle={styles.buttonContent}
            labelStyle={styles.buttonLabel}
          >
            Konto erstellen
          </Button>
          <Button
            mode="text"
            onPress={() => navigation.navigate('Login')}
            contentStyle={styles.buttonContent}
            labelStyle={styles.buttonLabel}
          >
            Ich habe schon ein Konto
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  hero: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 24,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 22,
    marginBottom: 32,
  },
  title: {
    fontWeight: '700',
    marginBottom: 12,
  },
  subtitle: {
    lineHeight: 26,
  },
  actions: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: 8,
    paddingBottom: 16,
  },
  buttonContent: {
    minHeight: 52,
  },
  buttonLabel: {
    fontSize: 17,
  },
});

export default WelcomeScreen;
