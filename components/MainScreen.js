import { View, FlatList, Alert, StyleSheet, RefreshControl } from 'react-native';
import { ActivityIndicator, IconButton, FAB, Snackbar, Button, Text } from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { useState, useLayoutEffect, useCallback, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackendUrl } from '../constants';
import { getToken } from '../auth/tokenStorage';
import RoutineItem from './RoutineItem';
import RoutineAdder from './RoutineAdder';
import RoutineEditor from './RoutineEditor';
import { useTheme } from '../context/ThemeContext';
import { EmptyState, ErrorBanner } from './ui';
import WeekPlan from './WeekPlan';
import { apiFetch } from '../lib/api';
import { syncReminders } from '../lib/notifications';
import { fetchWhileWaking } from '../lib/wakeFetch';

// Zuletzt geladene Routinen, damit die Liste beim Öffnen sofort da ist,
// auch wenn der Server erst aufwachen muss.
const ROUTINES_CACHE_KEY = 'routines-cache';

const MainScreen = ({ navigation }) => {
    const [routines, setRoutines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [snackbar, setSnackbar] = useState(null);
    const [showRoutineAdder, setShowRoutineAdder] = useState(false);
    const [editingRoutine, setEditingRoutine] = useState(null);
    const [runs, setRuns] = useState([]);
    const [selectedDate, setSelectedDate] = useState(() => new Date());
    const [waking, setWaking] = useState(false);
    const inFlight = useRef(false);
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    useLayoutEffect(() => {
        navigation.setOptions({
            headerRight: () => (
                <View style={styles.headerActions}>
                    <IconButton
                        icon="chart-timeline-variant"
                        size={24}
                        onPress={() => navigation.navigate('History')}
                        iconColor={theme.colors.onSurface}
                        accessibilityLabel="Verlauf und Erfolge"
                    />
                    <IconButton
                        icon="gift-outline"
                        size={24}
                        onPress={() => navigation.navigate('Rewards')}
                        iconColor={theme.colors.onSurface}
                        accessibilityLabel="Belohnungen"
                    />
                    <IconButton
                        icon="cog-outline"
                        size={24}
                        onPress={() => navigation.navigate('Settings')}
                        iconColor={theme.colors.onSurface}
                        accessibilityLabel="Einstellungen"
                    />
                </View>
            ),
        });
    }, [navigation, theme]);

    // Gespeicherte Liste sofort zeigen, der Server-Abruf aktualisiert sie danach.
    useEffect(() => {
        AsyncStorage.getItem(ROUTINES_CACHE_KEY)
            .then((saved) => {
                const list = saved ? JSON.parse(saved) : null;
                if (!Array.isArray(list)) return;
                setRoutines((current) => (current.length ? current : list));
                setLoading(false);
            })
            .catch(() => {});
    }, []);

    const fetchRoutines = useCallback(async () => {
        if (inFlight.current) return;
        inFlight.current = true;
        try {
            const token = await getToken();
            if (!token) {
                navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
                return;
            }

            const response = await fetchWhileWaking(
                `${BackendUrl}/api/v1/Routine/all`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                },
                { onWaking: () => setWaking(true) }
            );

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            const list = Array.isArray(data) ? data : [];
            setRoutines(list);
            setError(null);
            syncReminders(list);
            AsyncStorage.setItem(ROUTINES_CACHE_KEY, JSON.stringify(list)).catch(() => {});
        } catch (err) {
            console.error('Error fetching routines:', err);
            setError('Deine Routinen konnten nicht geladen werden.');
        } finally {
            inFlight.current = false;
            setWaking(false);
            setLoading(false);
            setRefreshing(false);
        }
    }, [navigation]);

    // Erledigte Durchläufe der letzten zwei Wochen für die Häkchen im Wochenplan.
    const fetchRuns = useCallback(async () => {
        try {
            const data = await apiFetch('/api/v1/RoutineRun/all?days=14');
            setRuns(Array.isArray(data) ? data : []);
        } catch (err) {
            // Nicht kritisch: Ohne Verlauf fehlen nur die Häkchen.
            console.error('Error fetching runs:', err);
        }
    }, []);

    // Bei jedem Zurückkehren neu laden: nach einer Session, einer Vorlage
    // oder Änderungen in einer Routine.
    useFocusEffect(
        useCallback(() => {
            fetchRoutines();
            fetchRuns();
        }, [fetchRoutines, fetchRuns])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchRoutines();
        fetchRuns();
    };

    const reminderHint = (meta) => {
        if (meta?.reminderDenied) {
            setSnackbar('Erinnerungen sind aus, weil Benachrichtigungen nicht erlaubt sind. Du kannst sie in den Geräte-Einstellungen erlauben.');
            return true;
        }
        return false;
    };

    const handleRoutineUpdated = (updatedRoutine, meta) => {
        setRoutines(prev => {
            const next = prev.map(routine => routine.id === updatedRoutine.id ? updatedRoutine : routine);
            syncReminders(next);
            return next;
        });
        setEditingRoutine(null);
        reminderHint(meta);
    };

    const confirmDelete = (routine) => {
        Alert.alert(
            `„${routine.name}“ löschen?`,
            'Die Routine und alle ihre Aktivitäten werden entfernt. Das lässt sich nicht rückgängig machen.',
            [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Löschen', style: 'destructive', onPress: () => deleteRoutine(routine) }
            ]
        );
    };

    const deleteRoutine = async (routine) => {
        try {
            const token = await getToken();
            const response = await fetch(`${BackendUrl}/api/v1/Routine/Delete`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(routine.id)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            setRoutines(prev => prev.filter(r => r.id !== routine.id));
            setEditingRoutine(current => current && current.id === routine.id ? null : current);
            setSnackbar(`„${routine.name}“ wurde gelöscht.`);
        } catch (err) {
            console.error('Error deleting routine:', err);
            setSnackbar('Die Routine konnte nicht gelöscht werden. Versuche es erneut.');
        }
    };

    const startRoutine = (routine) =>
        navigation.navigate('StartedRoutineSession', { routineId: routine.id, routineName: routine.name, routine });

    const hasSchedule = routines.some((r) => r.scheduleDays);

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                {waking && (
                    <Text
                        variant="bodyMedium"
                        style={[styles.wakingText, { color: theme.colors.onSurfaceVariant }]}
                        accessibilityLiveRegion="polite"
                    >
                        Der Server wird gerade gestartet. Das dauert nach einer Pause bis zu einer Minute.
                    </Text>
                )}
            </View>
        );
    }

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <ErrorBanner message={error} onRetry={fetchRoutines} />
            {waking && (
                <Text
                    variant="bodySmall"
                    style={[styles.wakingBar, { color: theme.colors.onSurfaceVariant }]}
                    accessibilityLiveRegion="polite"
                >
                    Server startet, deine Routinen werden gleich aktualisiert …
                </Text>
            )}

            <FlatList
                data={routines}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                    <RoutineItem
                        routine={item}
                        onPress={() => navigation.navigate('Routine', { routineId: item.id, routineName: item.name, routine: item })}
                        onStart={() => startRoutine(item)}
                        onEdit={() => setEditingRoutine(item)}
                        onDelete={() => confirmDelete(item)}
                    />
                )}
                ListHeaderComponent={
                    hasSchedule ? (
                        <WeekPlan
                            routines={routines}
                            runs={runs}
                            selectedDate={selectedDate}
                            onSelectDate={setSelectedDate}
                            onStart={startRoutine}
                        />
                    ) : null
                }
                ListFooterComponent={
                    routines.length > 0 ? (
                        <Button
                            icon="view-grid-plus-outline"
                            mode="text"
                            onPress={() => navigation.navigate('Templates')}
                            style={styles.templatesButton}
                            contentStyle={styles.tall}
                        >
                            Aus Vorlage erstellen
                        </Button>
                    ) : null
                }
                ListEmptyComponent={
                    !error && (
                        <EmptyState
                            icon="playlist-check"
                            title="Noch keine Routinen"
                            message="Leg deine erste Routine an, zum Beispiel für den Morgen oder den Feierabend."
                            actionLabel="Erste Routine anlegen"
                            onAction={() => setShowRoutineAdder(true)}
                            secondaryLabel="Mit einer Vorlage starten"
                            onSecondary={() => navigation.navigate('Templates')}
                        />
                    )
                }
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[theme.colors.primary]}
                        tintColor={theme.colors.primary}
                    />
                }
                contentContainerStyle={[
                    styles.listContent,
                    routines.length === 0 && styles.listEmpty,
                    { paddingBottom: 96 + insets.bottom },
                ]}
            />

            {routines.length > 0 && (
                <FAB
                    icon="plus"
                    label="Neue Routine"
                    onPress={() => setShowRoutineAdder(true)}
                    style={[styles.fab, { bottom: 16 + insets.bottom, backgroundColor: theme.colors.primary }]}
                    color={theme.colors.onPrimary}
                    accessibilityLabel="Neue Routine anlegen"
                />
            )}

            {showRoutineAdder && (
                <RoutineAdder
                    onClose={() => setShowRoutineAdder(false)}
                    onRoutineAdded={(routine, meta) => {
                        fetchRoutines();
                        if (!reminderHint(meta) && routine?.name) setSnackbar(`„${routine.name}“ angelegt.`);
                    }}
                />
            )}

            {editingRoutine && (
                <RoutineEditor
                    routine={editingRoutine}
                    onClose={() => setEditingRoutine(null)}
                    onRoutineUpdated={handleRoutineUpdated}
                    onDeleteRequest={() => {
                        const routine = editingRoutine;
                        setEditingRoutine(null);
                        confirmDelete(routine);
                    }}
                />
            )}

            <Snackbar
                visible={!!snackbar}
                onDismiss={() => setSnackbar(null)}
                duration={3000}
                style={{ marginBottom: insets.bottom }}
            >
                {snackbar}
            </Snackbar>
        </View>
    );
};

export default MainScreen;

const styles = StyleSheet.create({
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
    },
    wakingText: {
        marginTop: 16,
        textAlign: 'center',
    },
    wakingBar: {
        textAlign: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    listContent: {
        paddingHorizontal: 16,
        paddingTop: 8,
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    listEmpty: {
        flexGrow: 1,
    },
    headerActions: {
        flexDirection: 'row',
    },
    templatesButton: {
        alignSelf: 'flex-start',
        marginTop: 4,
    },
    tall: {
        minHeight: 48,
    },
    fab: {
        position: 'absolute',
        right: 16,
    },
});
