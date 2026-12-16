import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert, AccessibilityInfo, Image } from 'react-native';
import { Text, Button, ProgressBar, ActivityIndicator, Icon } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import { useTheme } from '../context/ThemeContext';
import { EmptyState, ErrorBanner, formatMinutes } from './ui';
import { buildActivityImagePath } from '../utils/activityImage';

export const SOUND_SETTING_KEY = 'settings.sound';

const formatClock = (totalSeconds) => {
    const s = Math.max(0, Math.round(totalSeconds));
    const minutes = Math.floor(s / 60);
    const seconds = s % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const spokenTime = (totalSeconds) => {
    const s = Math.max(0, Math.round(totalSeconds));
    const minutes = Math.floor(s / 60);
    const seconds = s % 60;
    const parts = [];
    if (minutes) parts.push(`${minutes} ${minutes === 1 ? 'Minute' : 'Minuten'}`);
    if (seconds || !minutes) parts.push(`${seconds} ${seconds === 1 ? 'Sekunde' : 'Sekunden'}`);
    return parts.join(' ');
};

// Der Fokus-Screen: immer nur ein Schritt, eine große Uhr, ein klarer
// nächster Knopf. Läuft die Zeit ab, ertönt ein Ton und es geht automatisch
// zum nächsten Schritt. Die Uhr rechnet über Zeitstempel, läuft also auch
// richtig weiter, wenn die App kurz im Hintergrund war.
const StartedRoutineSession = ({ route, navigation }) => {
    const { routineId } = route.params || {};
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activities, setActivities] = useState([]);
    const [index, setIndex] = useState(0);
    const [finished, setFinished] = useState(false);
    const [skipped, setSkipped] = useState(0);

    // Zeitmessung über Zeitstempel, damit die Uhr nicht abdriftet.
    const [elapsedBefore, setElapsedBefore] = useState(0);
    const [runStartedAt, setRunStartedAt] = useState(null);
    const [now, setNow] = useState(Date.now());
    const isPaused = runStartedAt === null;

    const soundRef = useRef(null);
    const soundEnabledRef = useRef(true);
    const halfwayPlayedRef = useRef(false);
    const endPlayedRef = useRef(false);
    const allowLeaveRef = useRef(false);

    // --- Daten ---------------------------------------------------------------
    const fetchActivities = useCallback(async () => {
        if (!routineId) {
            setError('Diese Routine wurde nicht gefunden.');
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const token = await AsyncStorage.getItem('token');
            const response = await fetch(`${BackendUrl}/api/v1/Activity/routine/${routineId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            const mapped = (Array.isArray(data) ? data : [])
                .map(activity => ({
                    id: activity.id,
                    name: activity.name,
                    description: activity.description,
                    duration: Number(activity.duration) || 0,
                    position: activity.position,
                    imageUri: buildActivityImagePath(
                        activity.imageName ?? activity.imgName ?? activity.image_file_name ?? activity.image ?? null
                    ),
                }))
                .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
            setActivities(mapped);
            setError(null);
            setElapsedBefore(0);
            setRunStartedAt(Date.now());
        } catch (err) {
            console.error('Error fetching activities:', err);
            setError('Die Schritte konnten nicht geladen werden.');
        } finally {
            setLoading(false);
        }
    }, [routineId]);

    useEffect(() => {
        fetchActivities();
    }, [fetchActivities]);

    // --- Ton -----------------------------------------------------------------
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const setting = await AsyncStorage.getItem(SOUND_SETTING_KEY);
                soundEnabledRef.current = setting !== 'off';
                if (!soundEnabledRef.current) return;
                const { sound } = await Audio.Sound.createAsync(
                    require('../assets/sounds/dark-future-logo-196217.mp3')
                );
                if (cancelled) {
                    sound.unloadAsync();
                } else {
                    soundRef.current = sound;
                }
            } catch (err) {
                console.error('Error loading sound:', err);
            }
        })();
        return () => {
            cancelled = true;
            soundRef.current?.unloadAsync();
        };
    }, []);

    const playSound = () => {
        if (!soundEnabledRef.current) return;
        soundRef.current?.replayAsync().catch((err) => console.error('Error playing sound:', err));
    };

    // --- Uhr -----------------------------------------------------------------
    useEffect(() => {
        if (isPaused || finished) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(timer);
    }, [isPaused, finished]);

    const current = activities[index];
    const next = activities[index + 1];
    const durationMs = (current?.duration ?? 0) * 60 * 1000;
    const hasTimer = durationMs > 0;
    const elapsedMs = elapsedBefore + (runStartedAt ? Math.max(0, now - runStartedAt) : 0);
    const remainingMs = durationMs - elapsedMs;
    const overtime = hasTimer && remainingMs <= 0;
    const progress = hasTimer ? Math.min(1, elapsedMs / durationMs) : 0;

    useEffect(() => {
        if (!hasTimer || finished) return;
        if (!halfwayPlayedRef.current && elapsedMs >= durationMs / 2 && remainingMs > 0) {
            halfwayPlayedRef.current = true;
            playSound();
        }
        if (!endPlayedRef.current && remainingMs <= 0) {
            // Zeit um: Ton, dann automatisch zum nächsten Schritt.
            endPlayedRef.current = true;
            playSound();
            goToStep(index + 1);
        }
    }, [elapsedMs, durationMs, remainingMs, hasTimer, finished]);

    const goToStep = (nextIndex) => {
        halfwayPlayedRef.current = false;
        endPlayedRef.current = false;
        setElapsedBefore(0);
        setNow(Date.now());
        if (nextIndex >= activities.length) {
            setRunStartedAt(null);
            setFinished(true);
            AccessibilityInfo.announceForAccessibility('Routine geschafft.');
            return;
        }
        setIndex(nextIndex);
        setRunStartedAt(Date.now());
        AccessibilityInfo.announceForAccessibility(
            `Schritt ${nextIndex + 1} von ${activities.length}: ${activities[nextIndex].name}`
        );
    };

    const togglePause = () => {
        if (isPaused) {
            setNow(Date.now());
            setRunStartedAt(Date.now());
        } else {
            setElapsedBefore(elapsedMs);
            setRunStartedAt(null);
        }
    };

    const handleDone = () => goToStep(index + 1);
    const handleSkip = () => {
        setSkipped((n) => n + 1);
        goToStep(index + 1);
    };

    // --- Versehentliches Verlassen abfangen ---------------------------------
    useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (e) => {
            if (allowLeaveRef.current || finished || loading || error || activities.length === 0) return;
            e.preventDefault();
            Alert.alert(
                'Routine beenden?',
                'Dein Fortschritt in diesem Durchlauf geht verloren.',
                [
                    { text: 'Weitermachen', style: 'cancel' },
                    {
                        text: 'Beenden',
                        style: 'destructive',
                        onPress: () => {
                            allowLeaveRef.current = true;
                            navigation.dispatch(e.data.action);
                        },
                    },
                ]
            );
        });
        return unsubscribe;
    }, [navigation, finished, loading, error, activities.length]);

    // --- Darstellung ---------------------------------------------------------
    const bg = { backgroundColor: theme.colors.background };

    if (loading) {
        return (
            <View style={[styles.center, bg]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    if (error) {
        return (
            <View style={[styles.flex, bg]}>
                <ErrorBanner message={error} onRetry={fetchActivities} />
            </View>
        );
    }

    if (activities.length === 0) {
        return (
            <View style={[styles.flex, bg]}>
                <EmptyState
                    icon="format-list-numbered"
                    title="Noch keine Schritte"
                    message="Füge dieser Routine zuerst Aktivitäten hinzu, dann kannst du sie starten."
                />
                <Button mode="contained" onPress={() => navigation.goBack()} style={styles.emptyBack} contentStyle={styles.tall}>
                    Zurück
                </Button>
            </View>
        );
    }

    if (finished) {
        const done = activities.length - skipped;
        return (
            <View style={[styles.flex, styles.finished, bg, { paddingBottom: 24 + insets.bottom }]}>
                <View style={styles.finishedBody}>
                    <View style={[styles.finishedIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                        <Icon source="check-bold" size={48} color={theme.colors.onPrimaryContainer} />
                    </View>
                    <Text variant="displaySmall" style={[styles.finishedTitle, { color: theme.colors.onSurface }]} accessibilityRole="header">
                        Geschafft!
                    </Text>
                    <Text variant="bodyLarge" style={[styles.centerText, { color: theme.colors.onSurfaceVariant }]}>
                        {done} von {activities.length} Schritten erledigt
                        {skipped > 0 ? `, ${skipped} übersprungen.` : '.'}
                    </Text>
                </View>
                <Button
                    mode="contained"
                    onPress={() => navigation.goBack()}
                    contentStyle={styles.primaryContent}
                    labelStyle={styles.primaryLabel}
                    style={styles.maxWidth}
                >
                    Fertig
                </Button>
            </View>
        );
    }

    const isLast = index === activities.length - 1;
    const timerColor = overtime ? theme.colors.tertiary : theme.colors.onSurface;

    return (
        <View style={[styles.flex, bg]}>
            {/* Fortschritt über alle Schritte */}
            <View
                style={styles.stepsRow}
                accessible
                accessibilityLabel={`Schritt ${index + 1} von ${activities.length}`}
            >
                {activities.map((a, i) => (
                    <View
                        key={a.id}
                        style={[
                            styles.stepSegment,
                            {
                                backgroundColor: i <= index ? theme.colors.primary : theme.colors.outlineVariant,
                                opacity: i === index ? 0.55 : 1,
                            },
                        ]}
                    />
                ))}
            </View>

            <ScrollView contentContainerStyle={styles.body}>
                <Text variant="labelLarge" style={[styles.eyebrow, { color: theme.colors.primary }]}>
                    Schritt {index + 1} von {activities.length}
                </Text>
                <Text variant="headlineMedium" style={[styles.activityName, { color: theme.colors.onSurface }]} accessibilityRole="header">
                    {current.name}
                </Text>
                {!!current.description && (
                    <Text variant="bodyLarge" style={[styles.centerText, { color: theme.colors.onSurfaceVariant }]}>
                        {current.description}
                    </Text>
                )}
                {!!current.imageUri && (
                    <Image
                        source={{ uri: current.imageUri }}
                        style={styles.activityImage}
                        resizeMode="cover"
                        accessible={false}
                    />
                )}

                {hasTimer ? (
                    <View style={styles.timerBlock}>
                        <Text
                            style={[styles.timer, { color: timerColor }]}
                            accessibilityRole="timer"
                            accessibilityLabel={
                                overtime
                                    ? `Zeit ist um, ${spokenTime(-remainingMs / 1000)} drüber`
                                    : `Noch ${spokenTime(remainingMs / 1000)}`
                            }
                        >
                            {overtime ? `+${formatClock(-remainingMs / 1000)}` : formatClock(Math.ceil(remainingMs / 1000))}
                        </Text>
                        <Text variant="labelLarge" style={{ color: overtime ? theme.colors.tertiary : theme.colors.onSurfaceVariant }}>
                            {overtime ? 'Zeit ist um' : isPaused ? 'Pausiert' : `von ${formatMinutes(current.duration)}`}
                        </Text>
                        <ProgressBar
                            progress={progress}
                            color={overtime ? theme.colors.tertiary : theme.colors.primary}
                            style={[styles.progressBar, { backgroundColor: theme.colors.surfaceVariant }]}
                        />
                    </View>
                ) : (
                    <Text variant="titleMedium" style={[styles.noTimer, { color: theme.colors.onSurfaceVariant }]}>
                        Ohne Zeitlimit
                    </Text>
                )}

                {!!next && (
                    <View style={[styles.nextCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                            ALS NÄCHSTES
                        </Text>
                        <Text variant="titleMedium" style={{ color: theme.colors.onSurface }} numberOfLines={1}>
                            {next.name}
                        </Text>
                        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                            {formatMinutes(next.duration)}
                        </Text>
                    </View>
                )}
            </ScrollView>

            <View style={[styles.controls, { paddingBottom: 16 + insets.bottom }]}>
                <Button
                    mode="contained"
                    icon={isLast ? 'flag-checkered' : 'check'}
                    onPress={handleDone}
                    contentStyle={styles.primaryContent}
                    labelStyle={styles.primaryLabel}
                    style={styles.maxWidth}
                >
                    {isLast ? 'Erledigt, Routine abschließen' : 'Erledigt, weiter'}
                </Button>
                <View style={[styles.secondaryRow, styles.maxWidth]}>
                    {hasTimer && (
                        <Button
                            mode="outlined"
                            icon={isPaused ? 'play' : 'pause'}
                            onPress={togglePause}
                            style={styles.secondaryButton}
                            contentStyle={styles.tall}
                        >
                            {isPaused ? 'Fortsetzen' : 'Pause'}
                        </Button>
                    )}
                    <Button
                        mode="text"
                        icon="skip-next"
                        onPress={handleSkip}
                        style={styles.secondaryButton}
                        contentStyle={styles.tall}
                    >
                        Überspringen
                    </Button>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    flex: {
        flex: 1,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    centerText: {
        textAlign: 'center',
    },
    tall: {
        minHeight: 48,
    },
    maxWidth: {
        width: '100%',
        maxWidth: 520,
        alignSelf: 'center',
    },
    stepsRow: {
        flexDirection: 'row',
        gap: 4,
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    stepSegment: {
        flex: 1,
        height: 6,
        borderRadius: 3,
    },
    body: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 24,
    },
    eyebrow: {
        marginBottom: 8,
        letterSpacing: 0.5,
    },
    activityName: {
        textAlign: 'center',
        fontWeight: '700',
        marginBottom: 8,
    },
    activityImage: {
        width: '100%',
        maxWidth: 420,
        height: 180,
        borderRadius: 16,
        marginTop: 20,
    },
    timerBlock: {
        alignItems: 'center',
        width: '100%',
        maxWidth: 420,
        marginTop: 32,
    },
    timer: {
        fontSize: 80,
        lineHeight: 92,
        fontWeight: '300',
        fontVariant: ['tabular-nums'],
        letterSpacing: -1,
    },
    progressBar: {
        height: 8,
        borderRadius: 4,
        marginTop: 20,
        width: '100%',
    },
    noTimer: {
        marginTop: 32,
    },
    nextCard: {
        marginTop: 40,
        width: '100%',
        maxWidth: 420,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 2,
    },
    controls: {
        paddingHorizontal: 16,
        paddingTop: 8,
        gap: 8,
    },
    primaryContent: {
        minHeight: 56,
    },
    primaryLabel: {
        fontSize: 17,
    },
    secondaryRow: {
        flexDirection: 'row',
        gap: 8,
    },
    secondaryButton: {
        flex: 1,
    },
    emptyBack: {
        margin: 24,
    },
    finished: {
        paddingHorizontal: 24,
    },
    finishedBody: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    finishedIcon: {
        width: 96,
        height: 96,
        borderRadius: 48,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    finishedTitle: {
        fontWeight: '700',
        marginBottom: 8,
    },
});

export default StartedRoutineSession;
