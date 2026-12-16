import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { List, Switch, Button, SegmentedButtons, Text } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logout } from '../auth/tokenStorage';
import { useTheme } from '../context/ThemeContext';
import { SOUND_SETTING_KEY } from './StartedRoutineSession';
import appConfig from '../app.json';

const Section = ({ title, children, footer }) => {
    const { theme } = useTheme();
    return (
        <View style={styles.sectionWrap}>
            <Text variant="labelLarge" style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
                {title}
            </Text>
            <View style={[styles.section, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                {children}
            </View>
            {!!footer && (
                <Text variant="bodySmall" style={[styles.sectionFooter, { color: theme.colors.onSurfaceVariant }]}>
                    {footer}
                </Text>
            )}
        </View>
    );
};

const SettingsScreen = ({ navigation }) => {
    const { theme, preference, setPreference } = useTheme();
    const [soundEnabled, setSoundEnabled] = useState(true);

    useEffect(() => {
        AsyncStorage.getItem(SOUND_SETTING_KEY).then((v) => setSoundEnabled(v !== 'off'));
    }, []);

    const toggleSound = async (value) => {
        setSoundEnabled(value);
        await AsyncStorage.setItem(SOUND_SETTING_KEY, value ? 'on' : 'off');
    };

    const handleLogout = async () => {
        try {
            // Am Server abmelden (entwertet alle Tokens) und Token lokal löschen
            await logout();
            navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        } catch (error) {
            console.error('Error during logout:', error);
        }
    };

    const version = appConfig?.expo?.version ?? '1.0.0';

    return (
        <ScrollView
            style={{ backgroundColor: theme.colors.background }}
            contentContainerStyle={styles.container}
        >
            <Section title="Darstellung" footer="„System“ folgt der Einstellung deines Geräts.">
                <View style={styles.segmentWrap}>
                    <SegmentedButtons
                        value={preference}
                        onValueChange={setPreference}
                        buttons={[
                            { value: 'system', label: 'System' },
                            { value: 'light', label: 'Hell' },
                            { value: 'dark', label: 'Dunkel' },
                        ]}
                    />
                </View>
            </Section>

            <Section
                title="Während einer Routine"
                footer="Ein kurzer Ton zur Halbzeit und wenn die Zeit eines Schritts um ist."
            >
                <List.Item
                    title="Erinnerungston"
                    titleStyle={{ color: theme.colors.onSurface }}
                    left={(props) => <List.Icon {...props} icon="bell-ring-outline" />}
                    right={() => (
                        <Switch
                            value={soundEnabled}
                            onValueChange={toggleSound}
                            accessibilityLabel="Erinnerungston"
                        />
                    )}
                    onPress={() => toggleSound(!soundEnabled)}
                />
            </Section>

            <Section title="Info">
                <List.Item
                    title="Version"
                    titleStyle={{ color: theme.colors.onSurface }}
                    left={(props) => <List.Icon {...props} icon="information-outline" />}
                    right={() => (
                        <Text variant="bodyLarge" style={[styles.value, { color: theme.colors.onSurfaceVariant }]}>
                            {version}
                        </Text>
                    )}
                />
            </Section>

            <Button
                mode="outlined"
                onPress={handleLogout}
                textColor={theme.colors.error}
                style={[styles.logoutButton, { borderColor: theme.colors.outlineVariant }]}
                contentStyle={styles.tall}
            >
                Abmelden
            </Button>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        padding: 16,
        paddingBottom: 40,
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    sectionWrap: {
        marginBottom: 24,
    },
    sectionTitle: {
        marginLeft: 16,
        marginBottom: 6,
    },
    section: {
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: 'hidden',
    },
    sectionFooter: {
        marginHorizontal: 16,
        marginTop: 6,
    },
    segmentWrap: {
        padding: 12,
    },
    value: {
        alignSelf: 'center',
    },
    logoutButton: {
        marginTop: 8,
    },
    tall: {
        minHeight: 48,
    },
});

export default SettingsScreen;
