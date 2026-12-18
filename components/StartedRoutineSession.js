import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert, AccessibilityInfo, Image, Pressable, useWindowDimensions } from 'react-native';
import { Text, Button, ProgressBar, ActivityIndicator, Icon, Snackbar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SNACKBAR_WRAPPER } from '../lib/layout';
import { getToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';
import { useTheme } from '../context/ThemeContext';
import { EmptyState, ErrorBanner, formatMinutes } from './ui';
import { buildActivityImagePath } from '../utils/activityImage';
import { apiFetch } from '../lib/api';
import { rescheduleStepEnds, clearStepEnds, ensurePermission } from '../lib/notifications';
import { loadActiveSession, saveActiveSession, clearActiveSession } from '../lib/activeSession';
import {
    loadSoundSettings, loadSound, NO_SOUND, OVERTIME_NUDGE_MINUTES, OVERTIME_NUDGE_COUNT, cueFraction, resolveSoundId,
} from '../lib/sounds';
import { formatClockTime, isScheduledOn, parseTime } from '../lib/schedule';
import { useRoutineMusic } from '../lib/useRoutineMusic';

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

// Wie viele Überzeit-Erinnerungen bei diesem Stand schon fällig waren.
const nudgesDue = (stepMs, elapsedMs) => {
    if (stepMs <= 0 || elapsedMs < stepMs) return 0;
    const over = elapsedMs - stepMs;
    return Math.min(OVERTIME_NUDGE_COUNT, Math.floor(over / (OVERTIME_NUDGE_MINUTES * 60 * 1000)));
};

// Kleiner Knopf mit Symbol über der Beschriftung: drei passen nebeneinander,
// ohne dass Texte abgeschnitten werden.
const ToolButton = ({ icon, label, onPress, accessibilityLabel }) => {
    const { theme } = useTheme();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            android_ripple={{ color: theme.colors.surfaceVariant, borderless: false }}
            style={({ pressed }) => [
                styles.toolButton,
                { borderColor: theme.colors.outlineVariant, opacity: pressed ? 0.7 : 1 },
            ]}
        >
            <Icon source={icon} size={20} color={theme.colors.primary} />
            <Text
                variant="labelMedium"
                style={{ color: theme.colors.onSurface }}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
            >
                {label}
            </Text>
        </Pressable>
    );
};

// Zeile mit der laufenden Spotify-Musik. Tippen hilft weiter, wenn sie nicht
// startet (verbinden, Spotify öffnen, erneut versuchen); rechts stumm schalten.
const MUSIC_TEXT = {
    starting: 'Musik startet …',
    'no-device': 'Tippen, um Spotify zu öffnen',
    premium: 'Automatisch abspielen braucht Spotify Premium',
    error: 'Musik startet nicht · Tippen für neuen Versuch',
    muted: 'Musik aus',
};
const MusicBar = ({ music }) => {
    const { theme } = useTheme();
    const notConnected = music.connected === false;
    const info = notConnected ? 'Tippen, um Spotify zu verbinden' : MUSIC_TEXT[music.status];
    const onPress = notConnected
        ? music.connect
        : music.status === 'no-device' || music.status === 'premium'
            ? music.openSpotify
            : music.status === 'error'
                ? music.retry
                : music.status === 'muted'
                    ? music.toggleMute
                    : undefined;
    const problem = notConnected || ['no-device', 'premium', 'error'].includes(music.status);
    return (
        <View style={styles.musicRow}>
            <Pressable
                onPress={onPress}
                disabled={!onPress}
                accessibilityRole={onPress ? 'button' : undefined}
                accessibilityLabel={`Musik: ${music.title}${info ? `. ${info}` : ''}`}
                style={styles.musicInfo}
            >
                <Icon source="spotify" size={18} color={problem ? theme.colors.onSurfaceVariant : '#1DB954'} />
                <Text
                    variant="labelLarge"
                    numberOfLines={1}
                    style={[styles.flexShrink, { color: problem ? theme.colors.tertiary : theme.colors.onSurfaceVariant }]}
                    maxFontSizeMultiplier={1.3}
                >
                    {info ?? music.title}
                </Text>
            </Pressable>
            {!notConnected && (
                <Pressable
                    onPress={music.toggleMute}
                    accessibilityRole="button"
                    accessibilityLabel={music.muted ? 'Musik einschalten' : 'Musik ausschalten'}
                    hitSlop={12}
                    style={styles.musicToggle}
                >
                    <Icon
                        source={music.muted ? 'volume-off' : 'volume-high'}
                        size={20}
                        color={theme.colors.onSurfaceVariant}
                    />
                </Pressable>
            )}
        </View>
    );
};

// Der Fokus-Screen: immer nur ein Schritt, eine große Uhr, ein klarer
// nächster Knopf. Läuft die Zeit ab, ertönt ein Ton und die Uhr zählt als
// Überzeit weiter, bis man den Schritt selbst bestätigt. Die Uhr rechnet über Zeitstempel und der Stand wird
// auf dem Gerät gespeichert: Nach dem Wechsel in eine andere App oder einem
// Neustart geht es genau dort weiter, die Zeit dazwischen zählt mit.
const StartedRoutineSession = ({ route, navigation }) => {
    const { routineId, routineName, routine } = route.params || {};
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();
    // Alles soll ohne Scrollen auf einen Bildschirm passen, auch auf kleinen
    // Handys und mit großer Systemschrift: Foto und Uhr richten sich nach der
    // Bildschirmhöhe.
    // Auf Tablets und Foldables mit genug Höhe darf die Uhr deutlich größer
    // sein: Sie soll aus ein paar Metern Entfernung lesbar bleiben.
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const compact = windowHeight < 760;
    const large = Math.min(windowWidth, windowHeight) >= 600 && windowHeight >= 700;
    const imageHeight = Math.round(Math.min(large ? 240 : 160, Math.max(72, windowHeight * 0.16)));
    const timerSize = large ? 88 : compact ? 48 : 56;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activities, setActivities] = useState([]);
    const [index, setIndex] = useState(0);
    const [finished, setFinished] = useState(false);
    const [skipped, setSkipped] = useState(0);
    // Zusätzliche Zeit für den aktuellen Schritt ("+1 Min.")
    const [extraMs, setExtraMs] = useState(0);
    const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | failed

    // Zeitmessung über Zeitstempel, damit die Uhr nicht abdriftet.
    const [elapsedBefore, setElapsedBefore] = useState(0);
    const [runStartedAt, setRunStartedAt] = useState(null);
    const [now, setNow] = useState(Date.now());
    const isPaused = runStartedAt === null;

    // Töne für Halbzeit und Zeitende: Einstellung, pro Aktivität änderbar.
    // Geladene Töne nach ID, damit jeder Schritt seinen eigenen nutzen kann.
    const soundCacheRef = useRef(new Map());
    const soundSettingsRef = useRef({ halfway: NO_SOUND, end: NO_SOUND });
    const halfwayPlayedRef = useRef(false);
    const endPlayedRef = useRef(false);
    const allowLeaveRef = useRef(false);
    const sessionStartRef = useRef(null);
    const activeMsRef = useRef(0); // Summe der gebrauchten Zeit abgeschlossener Schritte
    const stepNotificationRef = useRef(null);
    const runPayloadRef = useRef(null);
    const skippedRef = useRef(0);
    const [soundsReady, setSoundsReady] = useState(false);
    // Erneute Erinnerung bei Überzeit (Einstellung) und wie viele schon kamen.
    const nudgeEnabledRef = useRef(true);
    const nudgesPlayedRef = useRef(0);
    // Rückgängig nach "Erledigt"/"Überspringen": Stand vor dem Tippen.
    const undoRef = useRef(null);
    const [undoText, setUndoText] = useState(null);

    // --- Daten ---------------------------------------------------------------
    const fetchActivities = useCallback(async () => {
        if (!routineId) {
            setError('Diese Routine wurde nicht gefunden.');
            setLoading(false);
            return;
        }
        setLoading(true);
        // Läuft diese Routine schon? Dann genau dort weitermachen.
        const saved = await loadActiveSession();
        if (saved && saved.routineId === routineId) {
            restoreSession(saved);
            setLoading(false);
            return;
        }
        try {
            const token = await getToken();
            const response = await fetch(`${BackendUrl}/api/v1/Activity/routine/${routineId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (response.status === 404) {
                // z. B. Tipp auf eine alte Erinnerung einer gelöschten Routine
                setError('Diese Routine gibt es nicht mehr.');
                return;
            }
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
                    icon: activity.icon,
                    spotifyUri: activity.spotifyUri ?? null,
                    spotifyTitle: activity.spotifyTitle ?? null,
                    cuePercent: activity.cuePercent ?? null,
                    cueSound: activity.cueSound ?? null,
                    endSound: activity.endSound ?? null,
                }))
                .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
            setActivities(mapped);
            setError(null);
            setIndex(0);
            setSkipped(0);
            skippedRef.current = 0;
            setExtraMs(0);
            setFinished(false);
            setElapsedBefore(0);
            setNow(Date.now());
            setRunStartedAt(Date.now());
            sessionStartRef.current = new Date();
            activeMsRef.current = 0;
            halfwayPlayedRef.current = false;
            endPlayedRef.current = false;
        } catch (err) {
            console.error('Error fetching activities:', err);
            setError('Die Schritte konnten nicht geladen werden.');
        } finally {
            setLoading(false);
        }
    }, [routineId]);

    const restoreSession = (saved) => {
        const savedIndex = Math.min(Math.max(0, saved.index ?? 0), saved.activities.length - 1);
        const step = saved.activities[savedIndex];
        const stepMs = (step?.duration ?? 0) * 60 * 1000 + (saved.extraMs ?? 0);
        const elapsed = (saved.elapsedBefore ?? 0) + (saved.runStartedAt ? Math.max(0, Date.now() - saved.runStartedAt) : 0);
        setActivities(saved.activities);
        setIndex(savedIndex);
        setSkipped(saved.skipped ?? 0);
        skippedRef.current = saved.skipped ?? 0;
        setExtraMs(saved.extraMs ?? 0);
        setElapsedBefore(saved.elapsedBefore ?? 0);
        setRunStartedAt(saved.runStartedAt ?? null);
        setNow(Date.now());
        setFinished(false);
        sessionStartRef.current = saved.sessionStart ? new Date(saved.sessionStart) : new Date();
        activeMsRef.current = saved.activeMs ?? 0;
        // Ton für Halbzeit nicht nachholen, wenn sie schon vorbei ist.
        halfwayPlayedRef.current = stepMs > 0 && elapsed >= stepMs * cueFraction(step);
        endPlayedRef.current = stepMs > 0 && elapsed >= stepMs;
        nudgesPlayedRef.current = nudgesDue(stepMs, elapsed);
        setError(null);
    };

    useEffect(() => {
        fetchActivities();
    }, [fetchActivities]);

    // Ohne Erlaubnis gibt es keine Meldung, wenn die Zeit im Hintergrund
    // abläuft. Fragt nur, wenn noch nicht erlaubt und noch nicht abgelehnt.
    useEffect(() => {
        ensurePermission().catch(() => {});
    }, []);

    // --- Ton -----------------------------------------------------------------
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const settings = await loadSoundSettings();
                soundSettingsRef.current = { halfway: settings.halfway, end: settings.end };
                nudgeEnabledRef.current = settings.nudge !== false;
            } catch (err) {
                console.error('Error loading sound settings:', err);
            }
            if (!cancelled) setSoundsReady(true);
        })();
        const cache = soundCacheRef.current;
        return () => {
            cancelled = true;
            cache.forEach((sound) => sound?.unloadAsync().catch(() => {}));
            cache.clear();
            // Töne, die erst nach dem Verlassen fertig laden, gleich wieder freigeben.
            soundCacheRef.current = new Map();
        };
    }, []);

    // Welcher Ton gilt für diesen Schritt? Eigene Wahl, sonst die Einstellung.
    const stepSoundId = (step, moment) =>
        resolveSoundId(moment === 'halfway' ? step?.cueSound : step?.endSound, soundSettingsRef.current[moment]);

    // Alle Töne laden, die in dieser Routine vorkommen.
    useEffect(() => {
        if (!soundsReady || activities.length === 0) return;
        const cache = soundCacheRef.current;
        const ids = new Set();
        for (const step of activities) {
            ids.add(stepSoundId(step, 'halfway'));
            ids.add(stepSoundId(step, 'end'));
        }
        (async () => {
            for (const id of ids) {
                if (id === NO_SOUND || cache.has(id)) continue;
                cache.set(id, null);
                try {
                    const sound = await loadSound(id);
                    if (soundCacheRef.current !== cache) {
                        sound?.unloadAsync().catch(() => {});
                        return;
                    }
                    cache.set(id, sound);
                } catch (err) {
                    cache.delete(id);
                    console.error('Error loading sound:', err);
                }
            }
        })();
    }, [soundsReady, activities]);

    const playSound = (moment) => {
        const id = stepSoundId(activities[index], moment);
        soundCacheRef.current.get(id)?.replayAsync().catch((err) => console.error('Error playing sound:', err));
    };

    // --- Uhr -----------------------------------------------------------------
    useEffect(() => {
        if (isPaused || finished) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(timer);
    }, [isPaused, finished]);

    const current = activities[index];
    const next = activities[index + 1];
    const baseDurationMs = (current?.duration ?? 0) * 60 * 1000;
    const hasTimer = baseDurationMs > 0;
    const durationMs = baseDurationMs + extraMs;
    const elapsedMs = elapsedBefore + (runStartedAt ? Math.max(0, now - runStartedAt) : 0);
    const remainingMs = durationMs - elapsedMs;
    const overtime = hasTimer && remainingMs <= 0;
    const progress = hasTimer ? Math.min(1, elapsedMs / durationMs) : 0;
    const elapsedMsRef = useRef(0);
    elapsedMsRef.current = elapsedMs;

    // Spotify-Musik der Routine bzw. des Schritts
    const music = useRoutineMusic({
        routineId,
        routine,
        step: current,
        isPaused,
        finished,
        active: !loading && !error && activities.length > 0,
    });

    useEffect(() => {
        if (!hasTimer || finished) return;
        const cueMs = durationMs * cueFraction(current);
        if (!halfwayPlayedRef.current && elapsedMs >= cueMs && remainingMs > 0) {
            halfwayPlayedRef.current = true;
            // Nach Rückkehr aus dem Hintergrund keinen verspäteten Ton.
            if (elapsedMs - cueMs < 3000) playSound('halfway');
        }
        if (!endPlayedRef.current && remainingMs <= 0) {
            // Zeit um: Ton, dann läuft die Uhr als Überzeit weiter. Weiter geht
            // es erst, wenn man selbst "Erledigt" oder "Überspringen" tippt.
            endPlayedRef.current = true;
            // Ton nur, wenn das Ende gerade eben war; im Hintergrund hat sich
            // schon die Benachrichtigung gemeldet.
            if (remainingMs > -3000) playSound('end');
            AccessibilityInfo.announceForAccessibility(`Zeit ist um: ${current?.name ?? ''}`);
        }
        // Weiter über der Zeit: alle paar Minuten sanft nachfragen.
        if (nudgeEnabledRef.current && remainingMs <= 0) {
            const due = nudgesDue(durationMs, elapsedMs);
            if (due > nudgesPlayedRef.current) {
                nudgesPlayedRef.current = due;
                const sinceDue = -remainingMs - due * OVERTIME_NUDGE_MINUTES * 60 * 1000;
                if (sinceDue < 3000) {
                    playSound('end');
                    AccessibilityInfo.announceForAccessibility(`Noch dabei? ${current?.name ?? ''}`);
                }
            }
        }
    }, [elapsedMs, durationMs, remainingMs, hasTimer, finished]);

    const goToStep = (nextIndex) => {
        const stepStart = Date.now();
        halfwayPlayedRef.current = false;
        endPlayedRef.current = false;
        nudgesPlayedRef.current = 0;
        activeMsRef.current += elapsedMs;
        setExtraMs(0);
        setElapsedBefore(0);
        setNow(Date.now());
        if (nextIndex >= activities.length) {
            setRunStartedAt(null);
            setFinished(true);
            AccessibilityInfo.announceForAccessibility('Routine geschafft.');
            const plannedSeconds = activities.reduce((sum, a) => sum + a.duration * 60, 0);
            runPayloadRef.current = {
                routineId,
                startedAt: (sessionStartRef.current ?? new Date()).toISOString(),
                finishedAt: new Date(stepStart).toISOString(),
                plannedSeconds,
                actualSeconds: Math.round(activeMsRef.current / 1000),
                stepsTotal: activities.length,
                stepsDone: activities.length - skippedRef.current,
                stepsSkipped: skippedRef.current,
            };
            clearActiveSession();
            clearStepEnds();
            saveRun();
            return;
        }
        setIndex(nextIndex);
        setRunStartedAt(stepStart);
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

    // Weiter zum nächsten Schritt. Bis zum letzten Schritt lässt sich das ein
    // paar Sekunden lang rückgängig machen, falls man sich vertippt hat.
    const advance = (skip) => {
        const isFinal = index + 1 >= activities.length;
        undoRef.current = isFinal ? null : {
            index,
            extraMs,
            elapsedAtTap: elapsedMs,
            tapAt: Date.now(),
            wasPaused: isPaused,
            activeMs: activeMsRef.current,
            skipped: skippedRef.current,
        };
        if (skip) {
            skippedRef.current += 1;
            setSkipped((n) => n + 1);
        }
        goToStep(index + 1);
        setUndoText(isFinal ? null : `„${current?.name ?? ''}“ ${skip ? 'übersprungen' : 'erledigt'}`);
    };
    const handleDone = () => advance(false);
    const handleSkip = () => advance(true);

    const undo = () => {
        const snap = undoRef.current;
        undoRef.current = null;
        setUndoText(null);
        if (!snap) return;
        const t = Date.now();
        const step = activities[snap.index];
        const stepMs = (step?.duration ?? 0) * 60 * 1000 + snap.extraMs;
        // Die Zeit seit dem Vertippen zählt für den Schritt, an dem man ja noch war.
        const elapsed = snap.elapsedAtTap + (snap.wasPaused ? 0 : t - snap.tapAt);
        skippedRef.current = snap.skipped;
        setSkipped(snap.skipped);
        activeMsRef.current = snap.activeMs;
        halfwayPlayedRef.current = stepMs > 0 && elapsed >= stepMs * cueFraction(step);
        endPlayedRef.current = stepMs > 0 && elapsed >= stepMs;
        nudgesPlayedRef.current = nudgesDue(stepMs, elapsed);
        setIndex(snap.index);
        setExtraMs(snap.extraMs);
        setElapsedBefore(snap.elapsedAtTap);
        setRunStartedAt(snap.wasPaused ? null : snap.tapAt);
        setNow(t);
        AccessibilityInfo.announceForAccessibility(`Zurück bei ${step?.name ?? ''}`);
    };

    // Mehr Zeit für den aktuellen Schritt, ohne den Plan neu anzulegen.
    const addMinute = () => {
        setExtraMs((ms) => ms + 60 * 1000);
        endPlayedRef.current = false;
        nudgesPlayedRef.current = 0;
        AccessibilityInfo.announceForAccessibility('Eine Minute mehr.');
    };

    // Durchlauf im Verlauf speichern; bei Fehler kann man es erneut versuchen.
    const saveRun = async () => {
        if (!runPayloadRef.current) return;
        setSaveState('saving');
        try {
            await apiFetch('/api/v1/RoutineRun', { method: 'POST', body: runPayloadRef.current });
            setSaveState('saved');
        } catch (err) {
            console.error('Error saving run:', err);
            setSaveState('failed');
        }
    };

    // --- Benachrichtigung, wenn die Zeit im Hintergrund abläuft -----------
    // Wird auch bei geschlossener App ausgelöst. Nach dem Öffnen geht es mit
    // demselben Schritt in Überzeit weiter, bis man ihn bestätigt.
    useEffect(() => {
        if (loading || !soundsReady || activities.length === 0) return;
        const msLeft = durationMs - elapsedMs;
        if (finished || isPaused || !hasTimer || !current) {
            clearStepEnds();
            return;
        }
        // Zeitende plus, falls eingeschaltet, erneute Erinnerungen bei Überzeit.
        const count = nudgeEnabledRef.current ? OVERTIME_NUDGE_COUNT : 0;
        const due = [];
        for (let k = 0; k <= count; k++) {
            const atMs = msLeft + k * OVERTIME_NUDGE_MINUTES * 60 * 1000;
            if (atMs >= 1000) due.push({ seconds: atMs / 1000, name: current.name, overMinutes: k * OVERTIME_NUDGE_MINUTES });
        }
        if (due.length === 0) {
            clearStepEnds();
            return;
        }
        rescheduleStepEnds(due, stepSoundId(current, 'end'));
        // Neu planen bei Schrittwechsel, Pause/Fortsetzen und "+1 Min."
    }, [loading, soundsReady, activities, index, isPaused, finished, durationMs, hasTimer]);

    // --- Stand speichern, damit es nach einem Neustart weitergeht -----------
    useEffect(() => {
        if (loading || error || finished || activities.length === 0 || allowLeaveRef.current) return;
        saveActiveSession({
            routineId,
            routineName: routineName ?? routine?.name,
            routine: routine ?? null,
            activities,
            index,
            skipped,
            extraMs,
            elapsedBefore,
            runStartedAt,
            sessionStart: sessionStartRef.current ? sessionStartRef.current.toISOString() : null,
            activeMs: activeMsRef.current,
        });
    }, [loading, error, finished, activities, index, skipped, extraMs, elapsedBefore, runStartedAt]);

    // --- Versehentliches Verlassen abfangen ---------------------------------
    useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (e) => {
            if (allowLeaveRef.current || finished || loading || error || activities.length === 0) return;
            e.preventDefault();
            // Abgehakte Schritte zählen auch, wenn man vorher aufhört.
            const doneSoFar = Math.max(0, index - skippedRef.current);
            Alert.alert(
                'Routine beenden?',
                doneSoFar > 0
                    ? `Du hast ${doneSoFar} von ${activities.length} Schritten geschafft. Das wird gespeichert und bringt dir ${doneSoFar} ${doneSoFar === 1 ? 'Stern' : 'Sterne'}.`
                    : 'Du hast noch keinen Schritt abgehakt. Du kannst die Routine jederzeit neu starten.',
                [
                    { text: 'Weitermachen', style: 'cancel' },
                    {
                        text: 'Beenden',
                        onPress: () => {
                            allowLeaveRef.current = true;
                            if (doneSoFar > 0) savePartialRun(doneSoFar);
                            clearActiveSession();
                            clearStepEnds();
                            navigation.dispatch(e.data.action);
                        },
                    },
                ]
            );
        });
        return unsubscribe;
    }, [navigation, finished, loading, error, activities, index]);

    // Teil-Durchlauf speichern: Läuft im Hintergrund weiter, während der
    // Bildschirm schon geschlossen wird.
    const savePartialRun = (doneSoFar) => {
        const finishedAt = new Date();
        apiFetch('/api/v1/RoutineRun', {
            method: 'POST',
            body: {
                routineId,
                startedAt: (sessionStartRef.current ?? finishedAt).toISOString(),
                finishedAt: finishedAt.toISOString(),
                plannedSeconds: activities.reduce((sum, a) => sum + a.duration * 60, 0),
                actualSeconds: Math.round((activeMsRef.current + elapsedMsRef.current) / 1000),
                stepsTotal: activities.length,
                stepsDone: doneSoFar,
                stepsSkipped: skippedRef.current,
            },
        }).catch((err) => console.error('Error saving partial run:', err));
    };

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
                    actionLabel="Schritte hinzufügen"
                    onAction={() =>
                        navigation.replace('Routine', { routineId, routineName, routine, openAdder: true })
                    }
                />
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
                    {done > 0 && (
                        <View style={[styles.starsPill, { backgroundColor: theme.colors.primaryContainer }]}>
                            <Icon source="star" size={20} color={theme.colors.onPrimaryContainer} />
                            <Text variant="titleMedium" style={{ color: theme.colors.onPrimaryContainer }}>
                                +{done} {done === 1 ? 'Stern' : 'Sterne'}
                            </Text>
                        </View>
                    )}
                    {saveState === 'failed' && (
                        <View style={styles.saveFailed}>
                            <Text variant="bodyMedium" style={[styles.centerText, { color: theme.colors.error }]}>
                                Der Durchlauf konnte nicht im Verlauf gespeichert werden.
                            </Text>
                            <Button mode="text" onPress={saveRun}>Erneut versuchen</Button>
                        </View>
                    )}
                </View>
                {saveState === 'saved' && done > 0 && (
                    <Button
                        mode="outlined"
                        icon="gift-outline"
                        onPress={() => navigation.replace('Rewards')}
                        contentStyle={styles.tall}
                        style={[styles.maxWidth, styles.rewardsButton]}
                    >
                        Belohnungen ansehen
                    </Button>
                )}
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

    // Gesamtuhr: Wann bin ich fertig, und liege ich im Plan?
    const futureMs = activities.slice(index + 1).reduce((sum, a) => sum + a.duration * 60 * 1000, 0);
    const totalLeftMs = Math.max(0, remainingMs) + futureMs;
    const projectedEnd = new Date(now + totalLeftMs);
    const plannedTotalMs = activities.reduce((sum, a) => sum + a.duration * 60 * 1000, 0);
    let targetEnd = null;
    const scheduled = parseTime(routine?.scheduleTime);
    const sessionStart = sessionStartRef.current;
    if (scheduled && sessionStart && isScheduledOn(routine, sessionStart)) {
        const planStart = new Date(sessionStart);
        planStart.setHours(scheduled.hours, scheduled.minutes, 0, 0);
        // Nur als Ziel nehmen, wenn die Session ungefähr zur geplanten Zeit läuft.
        if (Math.abs(sessionStart - planStart) <= 2 * 60 * 60 * 1000) {
            targetEnd = new Date(planStart.getTime() + plannedTotalMs);
        }
    }
    if (!targetEnd && sessionStart) targetEnd = new Date(sessionStart.getTime() + plannedTotalMs);
    const deltaMin = targetEnd ? Math.round((targetEnd - projectedEnd) / 60000) : 0;
    const paceText =
        deltaMin >= 1 ? `${deltaMin} Min. Vorsprung` : deltaMin <= -1 ? `${-deltaMin} Min. hinter Plan` : 'genau im Plan';
    const paceColor = deltaMin <= -1 ? theme.colors.tertiary : theme.colors.primary;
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

            <View
                style={styles.overall}
                accessible
                accessibilityLabel={`Alles fertig um etwa ${formatClockTime(projectedEnd)}, ${paceText}`}
            >
                <Icon source="flag-checkered" size={16} color={theme.colors.onSurfaceVariant} />
                <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                    Fertig ca. {formatClockTime(projectedEnd)}
                </Text>
                <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>·</Text>
                <Text variant="labelLarge" style={{ color: paceColor }}>{paceText}</Text>
            </View>

            {music.hasMusic && <MusicBar music={music} />}

            <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
                <Text variant="labelLarge" style={[styles.eyebrow, { color: theme.colors.primary }]}>
                    {current.icon ? `${current.icon}  ` : ''}Schritt {index + 1} von {activities.length}
                </Text>
                <Text
                    variant={large ? 'headlineMedium' : compact ? 'titleLarge' : 'headlineSmall'}
                    style={[styles.activityName, { color: theme.colors.onSurface }]}
                    accessibilityRole="header"
                    maxFontSizeMultiplier={1.3}
                >
                    {current.name}
                </Text>
                {!!current.description && (
                    <Text
                        variant="bodyMedium"
                        style={[styles.centerText, { color: theme.colors.onSurfaceVariant }]}
                        numberOfLines={3}
                        maxFontSizeMultiplier={1.3}
                    >
                        {current.description}
                    </Text>
                )}
                {!!current.imageUri && (
                    <Image
                        source={{ uri: current.imageUri }}
                        style={[styles.activityImage, large && styles.wide, { height: imageHeight }]}
                        resizeMode="cover"
                        accessible={false}
                    />
                )}

                {hasTimer ? (
                    <View style={[styles.timerBlock, large && styles.wide]}>
                        <Text
                            style={[styles.timer, { color: timerColor, fontSize: timerSize, lineHeight: Math.round(timerSize * 1.15) }]}
                            maxFontSizeMultiplier={1.2}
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
                    <View style={[styles.nextCard, large && styles.wide, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }} maxFontSizeMultiplier={1.3}>
                            DANACH
                        </Text>
                        <Text
                            variant="bodyLarge"
                            style={[styles.nextName, { color: theme.colors.onSurface }]}
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.3}
                        >
                            {next.icon ? `${next.icon} ` : ''}{next.name}
                        </Text>
                        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }} maxFontSizeMultiplier={1.3}>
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
                        <ToolButton
                            icon={isPaused ? 'play' : 'pause'}
                            label={isPaused ? 'Fortsetzen' : 'Pause'}
                            accessibilityLabel={isPaused ? 'Fortsetzen' : 'Pause'}
                            onPress={togglePause}
                        />
                    )}
                    {hasTimer && (
                        <ToolButton
                            icon="plus"
                            label="1 Min."
                            accessibilityLabel="Eine Minute mehr für diesen Schritt"
                            onPress={addMinute}
                        />
                    )}
                    <ToolButton icon="skip-next" label="Überspringen" onPress={handleSkip} />
                </View>
            </View>
            <Snackbar
                visible={!!undoText}
                onDismiss={() => {
                    setUndoText(null);
                    undoRef.current = null;
                }}
                duration={5000}
                action={{ label: 'Rückgängig', onPress: undo }}
                wrapperStyle={[SNACKBAR_WRAPPER, { bottom: 150 + insets.bottom }]}
            >
                {undoText}
            </Snackbar>
        </View>
    );
};

const styles = StyleSheet.create({
    musicRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 16,
        marginTop: 2,
    },
    musicInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexShrink: 1,
        minHeight: 32,
    },
    musicToggle: {
        padding: 4,
    },
    flexShrink: {
        flexShrink: 1,
    },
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
    wide: {
        maxWidth: 520,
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
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    eyebrow: {
        marginBottom: 4,
        letterSpacing: 0.5,
    },
    activityName: {
        textAlign: 'center',
        fontWeight: '700',
        marginBottom: 4,
    },
    activityImage: {
        width: '100%',
        maxWidth: 420,
        borderRadius: 14,
        marginTop: 10,
    },
    timerBlock: {
        alignItems: 'center',
        width: '100%',
        maxWidth: 420,
        marginTop: 4,
    },
    timer: {
        fontWeight: '300',
        fontVariant: ['tabular-nums'],
        letterSpacing: -1,
    },
    progressBar: {
        height: 8,
        borderRadius: 4,
        marginTop: 12,
        width: '100%',
    },
    noTimer: {
        marginTop: 16,
    },
    nextCard: {
        marginTop: 16,
        width: '100%',
        maxWidth: 420,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 14,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    nextName: {
        flex: 1,
    },
    controls: {
        paddingHorizontal: 16,
        paddingTop: 8,
        gap: 8,
    },
    primaryContent: {
        minHeight: 52,
    },
    primaryLabel: {
        fontSize: 17,
    },
    secondaryRow: {
        flexDirection: 'row',
        gap: 8,
    },
    toolButton: {
        flex: 1,
        minHeight: 52,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: 'hidden',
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
    overall: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: 6,
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    starsPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        marginTop: 20,
    },
    saveFailed: {
        alignItems: 'center',
        marginTop: 16,
    },
    rewardsButton: {
        marginBottom: 8,
    },
    finishedTitle: {
        fontWeight: '700',
        marginBottom: 8,
    },
});

export default StartedRoutineSession;
