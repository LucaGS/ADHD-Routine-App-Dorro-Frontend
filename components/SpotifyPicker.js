import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, Image } from 'react-native';
import { Text, Button, IconButton, ActivityIndicator, Icon, TextInput } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import { TextField } from './ui';
import {
    isSpotifyConfigured,
    isSpotifyConnected,
    onSpotifyConnectionChange,
    connectSpotify,
    searchSpotify,
    parseSpotifyLink,
    describeSpotifyUri,
    spotifyType,
    TYPE_LABELS,
} from '../lib/spotify';

const SPOTIFY_GREEN = '#1DB954';

export const useSpotifyConnected = () => {
    const [connected, setConnected] = useState(null);
    useEffect(() => {
        let alive = true;
        isSpotifyConnected().then((c) => alive && setConnected(c));
        const off = onSpotifyConnectionChange((c) => alive && setConnected(c));
        return () => {
            alive = false;
            off();
        };
    }, []);
    return connected;
};

// Auswahl von Spotify-Musik für eine Routine oder einen Schritt.
// value: { uri, title } oder null. Suche braucht die Spotify-Verbindung,
// einen geteilten Link kann man auch ohne einfügen.
const SpotifyPicker = ({ value, onChange, label = 'Musik (Spotify)', hint }) => {
    const { theme } = useTheme();
    const connected = useSpotifyConnected();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const searchId = useRef(0);

    // Suche mit kurzer Verzögerung beim Tippen; ein Link wird direkt übernommen.
    useEffect(() => {
        if (!open) return undefined;
        const text = query.trim();
        const linked = parseSpotifyLink(text);
        if (linked) {
            const id = ++searchId.current;
            setBusy(true);
            (connected ? describeSpotifyUri(linked).catch(() => null) : Promise.resolve(null)).then((item) => {
                if (id !== searchId.current) return;
                setBusy(false);
                choose({ uri: linked, title: item?.title ?? `Spotify-${TYPE_LABELS[spotifyType(linked)] ?? 'Musik'}` });
            });
            return undefined;
        }
        if (!connected || text.length < 2) {
            setResults([]);
            return undefined;
        }
        const id = ++searchId.current;
        const timer = setTimeout(async () => {
            setBusy(true);
            setMessage(null);
            try {
                const items = await searchSpotify(text);
                if (id === searchId.current) setResults(items);
            } catch (err) {
                if (id === searchId.current) setMessage('Die Suche hat nicht geklappt. Prüfe deine Verbindung.');
            } finally {
                if (id === searchId.current) setBusy(false);
            }
        }, 400);
        return () => clearTimeout(timer);
    }, [query, open, connected]);

    const choose = (item) => {
        onChange(item ? { uri: item.uri, title: item.title } : null);
        setOpen(false);
        setQuery('');
        setResults([]);
    };

    const connect = async () => {
        setMessage(null);
        try {
            await connectSpotify();
        } catch (err) {
            setMessage('Die Anmeldung bei Spotify hat nicht geklappt.');
        }
    };

    return (
        <View style={styles.block}>
            <Text variant="labelLarge" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
                {label}
            </Text>
            <Pressable
                onPress={() => setOpen((o) => !o)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={value ? `${label}: ${value.title}. Ändern` : `${label} auswählen`}
                style={[styles.current, { borderColor: theme.colors.outlineVariant }]}
            >
                <Icon source="spotify" size={22} color={value ? SPOTIFY_GREEN : theme.colors.onSurfaceVariant} />
                <Text
                    variant="bodyLarge"
                    numberOfLines={1}
                    style={[styles.flex, { color: value ? theme.colors.onSurface : theme.colors.onSurfaceVariant }]}
                >
                    {value ? value.title : 'Keine Musik'}
                </Text>
                {value ? (
                    <IconButton
                        icon="close"
                        size={18}
                        style={styles.noMargin}
                        accessibilityLabel="Musik entfernen"
                        onPress={() => choose(null)}
                    />
                ) : (
                    <Icon source={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.colors.onSurfaceVariant} />
                )}
            </Pressable>
            {!!hint && !open && (
                <Text variant="bodySmall" style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
                    {hint}
                </Text>
            )}

            {open && (
                <View style={styles.panel}>
                    {!isSpotifyConfigured() ? (
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                            Spotify ist in dieser App-Version noch nicht eingerichtet. Du kannst trotzdem einen
                            geteilten Spotify-Link einfügen.
                        </Text>
                    ) : connected === false ? (
                        <View style={styles.connectRow}>
                            <Text variant="bodySmall" style={[styles.flex, { color: theme.colors.onSurfaceVariant }]}>
                                Verbinde Spotify, um zu suchen. Oder füge unten einen geteilten Link ein.
                            </Text>
                            <Button mode="contained-tonal" icon="spotify" onPress={connect} compact>
                                Verbinden
                            </Button>
                        </View>
                    ) : null}
                    <TextField
                        mode="outlined"
                        dense
                        label={connected ? 'Lied, Playlist oder Link' : 'Spotify-Link einfügen'}
                        placeholder={connected ? 'z. B. Lofi Beats' : 'https://open.spotify.com/…'}
                        value={query}
                        onChangeText={(text) => {
                            setQuery(text);
                            setMessage(null);
                        }}
                        autoCapitalize="none"
                        autoCorrect={false}
                        right={busy ? <TextInput.Icon icon={() => <ActivityIndicator size={16} />} /> : undefined}
                        style={styles.search}
                    />
                    {!!query.trim() && !connected && !parseSpotifyLink(query) && (
                        <Text variant="bodySmall" style={{ color: theme.colors.error }}>
                            Das ist kein Spotify-Link. In Spotify: Teilen → Link kopieren.
                        </Text>
                    )}
                    {!!message && (
                        <Text variant="bodySmall" style={{ color: theme.colors.error }}>
                            {message}
                        </Text>
                    )}
                    {results.map((item) => (
                        <Pressable
                            key={item.uri}
                            onPress={() => choose(item)}
                            accessibilityRole="button"
                            accessibilityLabel={`${item.name}, ${item.subtitle}`}
                            style={({ pressed }) => [styles.result, { opacity: pressed ? 0.6 : 1 }]}
                        >
                            {item.image ? (
                                <Image source={{ uri: item.image }} style={styles.cover} />
                            ) : (
                                <View style={[styles.cover, { backgroundColor: theme.colors.surfaceVariant }]} />
                            )}
                            <View style={styles.flex}>
                                <Text variant="bodyLarge" numberOfLines={1} style={{ color: theme.colors.onSurface }}>
                                    {item.name}
                                </Text>
                                <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                                    {item.subtitle}
                                </Text>
                            </View>
                        </Pressable>
                    ))}
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    block: { marginBottom: 12 },
    label: { marginBottom: 6 },
    flex: { flex: 1 },
    noMargin: { margin: 0 },
    current: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 48,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderRadius: 8,
    },
    hint: { marginTop: 4 },
    panel: { marginTop: 8, gap: 6 },
    connectRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    search: { marginTop: 2 },
    result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
    cover: { width: 40, height: 40, borderRadius: 4 },
});

export default SpotifyPicker;
