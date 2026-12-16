import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, Surface, List, Switch, Divider, Button, useTheme } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logout } from '../auth/tokenStorage';
import { useTheme as useCustomTheme } from '../context/ThemeContext';

const SettingsScreen = ({ navigation }) => {
    const [notifications, setNotifications] = useState(true);
    const [sound, setSound] = useState(true);
    const { isDarkMode, toggleTheme } = useCustomTheme();
    const theme = useTheme();

    const handleLogout = async () => {
        try {
            // Reset theme to light mode
            await AsyncStorage.setItem('themePreference', 'light');
            // Am Server abmelden und Token lokal löschen
            await logout();
            // Navigate to welcome screen
            navigation.reset({
                index: 0,
                routes: [{ name: 'Welcome' }],
            });
        } catch (error) {
            console.error('Error during logout:', error);
        }
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <Surface style={[styles.section, { backgroundColor: theme.colors.surface }]}>
                <List.Section>
                    <List.Subheader style={{ color: theme.colors.onSurfaceVariant }}>Benachrichtigungen</List.Subheader>
                    <List.Item
                        title="Push-Benachrichtigungen"
                        titleStyle={{ color: theme.colors.onSurface }}
                        right={() => (
                            <Switch
                                value={notifications}
                                onValueChange={setNotifications}
                            />
                        )}
                    />
                    <List.Item
                        title="Sound"
                        titleStyle={{ color: theme.colors.onSurface }}
                        right={() => (
                            <Switch
                                value={sound}
                                onValueChange={setSound}
                            />
                        )}
                    />
                </List.Section>
            </Surface>

            <Surface style={[styles.section, { backgroundColor: theme.colors.surface }]}>
                <List.Section>
                    <List.Subheader style={{ color: theme.colors.onSurfaceVariant }}>Erscheinungsbild</List.Subheader>
                    <List.Item
                        title="Dunkles Theme"
                        titleStyle={{ color: theme.colors.onSurface }}
                        right={() => (
                            <Switch
                                value={isDarkMode}
                                onValueChange={toggleTheme}
                            />
                        )}
                    />
                </List.Section>
            </Surface>

            <Surface style={[styles.section, { backgroundColor: theme.colors.surface }]}>
                <List.Section>
                    <List.Subheader style={{ color: theme.colors.onSurfaceVariant }}>Konto</List.Subheader>
                    <List.Item
                        title="Profil bearbeiten"
                        titleStyle={{ color: theme.colors.onSurface }}
                        left={props => <List.Icon {...props} icon="account-edit" color={theme.colors.onSurfaceVariant} />}
                        onPress={() => {/* TODO: Implement profile editing */}}
                    />
                    <List.Item
                        title="Passwort ändern"
                        titleStyle={{ color: theme.colors.onSurface }}
                        left={props => <List.Icon {...props} icon="lock" color={theme.colors.onSurfaceVariant} />}
                        onPress={() => {/* TODO: Implement password change */}}
                    />
                </List.Section>
            </Surface>

            <Surface style={[styles.section, { backgroundColor: theme.colors.surface }]}>
                <List.Section>
                    <List.Subheader style={{ color: theme.colors.onSurfaceVariant }}>App-Informationen</List.Subheader>
                    <List.Item
                        title="Version"
                        titleStyle={{ color: theme.colors.onSurface }}
                        description="1.0.0"
                        descriptionStyle={{ color: theme.colors.onSurfaceVariant }}
                        left={props => <List.Icon {...props} icon="information" color={theme.colors.onSurfaceVariant} />}
                    />
                </List.Section>
            </Surface>

            <Button
                mode="contained"
                onPress={handleLogout}
                style={styles.logoutButton}
                buttonColor={theme.colors.error}
            >
                Abmelden
            </Button>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    section: {
        marginVertical: 8,
        marginHorizontal: 16,
        borderRadius: 8,
        elevation: 2,
    },
    logoutButton: {
        margin: 16,
    },
});

export default SettingsScreen; 