import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { List, Button, SegmentedButtons, Text, IconButton, Switch } from 'react-native-paper';
import { logout } from '../auth/tokenStorage';
import { useTheme } from '../context/ThemeContext';
import {
    SOUND_OPTIONS, NO_SOUND, END_SOUND_KEY, HALFWAY_SOUND_KEY,
    loadSoundSettings, saveSoundSetting, soundLabel, playPreview, stopPreview, saveOvertimeNudge,
} from '../lib/sounds';
import appConfig from '../app.json';
import { apiFetch, getToken } from '../lib/api';
import { registerPushToken } from '../utils/pushToken';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSpotifyConnected } from './SpotifyPicker';
import { connectSpotify, disconnectSpotify, isSpotifyConfigured } from '../lib/spotify';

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

const preview = async (id) => {
    const ok = await playPreview(id);
    if (!ok) Alert.alert('Ton nicht abspielbar', 'Der Ton konnte auf diesem Gerät nicht abgespielt werden.');
};

// Aufklappbare Tonauswahl: Tippen auf einen Ton wählt ihn und spielt ihn
// einmal vor, der Play-Knopf hört nur vor.
const SoundPicker = ({ title, icon, value, onChange, open, onToggle }) => {
    const { theme } = useTheme();
    return (
        <>
            <List.Item
                title={title}
                description={soundLabel(value)}
                titleStyle={{ color: theme.colors.onSurface }}
                descriptionStyle={{ color: theme.colors.onSurfaceVariant }}
                left={(props) => <List.Icon {...props} icon={icon} />}
                right={(props) => <List.Icon {...props} icon={open ? 'chevron-up' : 'chevron-down'} />}
                onPress={onToggle}
                accessibilityState={{ expanded: open }}
                accessibilityHint="Ton auswählen"
            />
            {open && (
                <View accessibilityRole="radiogroup" style={styles.soundList}>
                    {SOUND_OPTIONS.map((option) => {
                        const selected = option.id === value;
                        const silent = option.id === NO_SOUND;
                        return (
                            <List.Item
                                key={option.id}
                                title={option.label}
                                titleStyle={{
                                    color: selected ? theme.colors.primary : theme.colors.onSurface,
                                    fontWeight: selected ? '600' : '400',
                                }}
                                style={styles.soundOption}
                                left={(props) => (
                                    <List.Icon
                                        {...props}
                                        color={selected ? theme.colors.primary : theme.colors.onSurfaceVariant}
                                        icon={selected ? 'radiobox-marked' : 'radiobox-blank'}
                                    />
                                )}
                                right={() =>
                                    silent ? null : (
                                        <IconButton
                                            icon="play-circle-outline"
                                            accessibilityLabel={`${option.label} vorhören`}
                                            onPress={() => preview(option.id)}
                                            style={styles.previewButton}
                                        />
                                    )
                                }
                                onPress={() => {
                                    onChange(option.id);
                                    if (silent) stopPreview();
                                    else preview(option.id);
                                }}
                                accessibilityRole="radio"
                                accessibilityState={{ selected }}
                            />
                        );
                    })}
                </View>
            )}
        </>
    );
};

const SettingsScreen = ({ navigation }) => {
    const { theme, preference, setPreference } = useTheme();
    // Android zeichnet randlos: Platz für die Navigationsleiste lassen.
    const insets = useSafeAreaInsets();
    const [sounds, setSounds] = useState({ end: 'klassik', halfway: 'klassik', nudge: true });
    const [openPicker, setOpenPicker] = useState(null); // 'end' | 'halfway' | null
    const [sendingTest, setSendingTest] = useState(false);
    const spotifyConnected = useSpotifyConnected();

    const toggleSpotify = async () => {
        if (spotifyConnected) {
            Alert.alert('Spotify trennen?', 'Musik in Routinen startet dann nicht mehr automatisch.', [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Trennen', style: 'destructive', onPress: () => disconnectSpotify() },
            ]);
            return;
        }
        try {
            await connectSpotify();
        } catch (error) {
            console.error('Spotify-Anmeldung fehlgeschlagen:', error);
            Alert.alert('Nicht verbunden', 'Die Anmeldung bei Spotify hat nicht geklappt. Bitte versuche es erneut.');
        }
    };

    useEffect(() => {
        loadSoundSettings().then(setSounds);
        return () => {
            stopPreview();
        };
    }, []);

    const chooseSound = (moment, id) => {
        setSounds((prev) => ({ ...prev, [moment]: id }));
        saveSoundSetting(moment === 'end' ? END_SOUND_KEY : HALFWAY_SOUND_KEY, id);
    };

    const togglePicker = (moment) => {
        stopPreview();
        setOpenPicker((current) => (current === moment ? null : moment));
    };

    // Meldet das Gerät (erneut) am Server an und lässt den Server eine Push-Nachricht schicken.
    const sendTestPush = async () => {
        setSendingTest(true);
        try {
            const token = await registerPushToken(await getToken());
            if (!token) {
                Alert.alert('Nicht möglich', 'Bitte erlaube Benachrichtigungen für Dorroo und versuche es erneut.');
                return;
            }
            const result = await apiFetch('/api/v1/push/test', { method: 'POST' });
            if (result?.sent > 0) {
                Alert.alert('Gesendet', 'Die Test-Benachrichtigung sollte in ein paar Sekunden ankommen.');
            } else if (!result?.devices) {
                Alert.alert('Kein Gerät gefunden', 'Dein Gerät ist noch nicht am Server angemeldet. Versuche es gleich noch einmal.');
            } else {
                Alert.alert('Fehlgeschlagen', `Der Push-Dienst meldet: ${(result.errors ?? []).join(', ') || 'unbekannter Fehler'}`);
            }
        } catch (error) {
            console.error('Test-Push fehlgeschlagen:', error);
            Alert.alert('Fehlgeschlagen', 'Der Server war nicht erreichbar. Bitte später erneut versuchen.');
        } finally {
            setSendingTest(false);
        }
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
            contentContainerStyle={[styles.container, { paddingBottom: 40 + insets.bottom }]}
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
                title="Töne während einer Routine"
                footer="Der Ton bei „Zeit ist um“ kommt auch, wenn die App im Hintergrund ist oder das Display aus ist."
            >
                <SoundPicker
                    title="Wenn die Zeit um ist"
                    icon="bell-ring-outline"
                    value={sounds.end}
                    onChange={(id) => chooseSound('end', id)}
                    open={openPicker === 'end'}
                    onToggle={() => togglePicker('end')}
                />
                <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />
                <SoundPicker
                    title="Zur Halbzeit"
                    icon="timer-sand"
                    value={sounds.halfway}
                    onChange={(id) => chooseSound('halfway', id)}
                    open={openPicker === 'halfway'}
                    onToggle={() => togglePicker('halfway')}
                />
                <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />
                <List.Item
                    title="Bei Überzeit erneut erinnern"
                    description="Alle 5 Min., höchstens dreimal"
                    titleStyle={{ color: theme.colors.onSurface }}
                    descriptionStyle={{ color: theme.colors.onSurfaceVariant }}
                    left={(props) => <List.Icon {...props} icon="bell-badge-outline" />}
                    right={() => (
                        <Switch
                            value={sounds.nudge}
                            onValueChange={(nudge) => {
                                setSounds((prev) => ({ ...prev, nudge }));
                                saveOvertimeNudge(nudge);
                            }}
                            accessibilityLabel="Bei Überzeit erneut erinnern"
                        />
                    )}
                    onPress={() => {
                        const nudge = !sounds.nudge;
                        setSounds((prev) => ({ ...prev, nudge }));
                        saveOvertimeNudge(nudge);
                    }}
                />
            </Section>

            {isSpotifyConfigured() && (
                <Section
                    title="Musik"
                    footer="Mit Spotify Premium startet Dorroo die Musik deiner Routinen und Schritte automatisch und pausiert sie mit dem Timer. Die Spotify-App muss auf dem Handy installiert sein."
                >
                    <List.Item
                        title={spotifyConnected ? 'Spotify verbunden' : 'Mit Spotify verbinden'}
                        description={spotifyConnected ? 'Tippen zum Trennen' : 'Für automatische Musik in Routinen'}
                        titleStyle={{ color: theme.colors.onSurface }}
                        descriptionStyle={{ color: theme.colors.onSurfaceVariant }}
                        left={(props) => <List.Icon {...props} icon="spotify" color={spotifyConnected ? '#1DB954' : props.color} />}
                        onPress={toggleSpotify}
                    />
                </Section>
            )}

            <Section
                title="Benachrichtigungen"
                footer="Schickt eine Nachricht über den Server an dieses Gerät."
            >
                <List.Item
                    title={sendingTest ? 'Wird gesendet …' : 'Test-Benachrichtigung senden'}
                    titleStyle={{ color: theme.colors.onSurface }}
                    left={(props) => <List.Icon {...props} icon="bell-outline" />}
                    onPress={sendingTest ? undefined : sendTestPush}
                    disabled={sendingTest}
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
    divider: {
        height: StyleSheet.hairlineWidth,
        marginLeft: 16,
    },
    soundList: {
        paddingBottom: 4,
    },
    soundOption: {
        paddingLeft: 24,
        paddingVertical: 2,
    },
    previewButton: {
        margin: 0,
    },
    logoutButton: {
        marginTop: 8,
    },
    tall: {
        minHeight: 48,
    },
});

export default SettingsScreen;
