import { View, Alert, StyleSheet, RefreshControl } from 'react-native';
import { ActivityIndicator, IconButton, FAB, Snackbar, Button, Text, Menu } from 'react-native-paper';
import DraggableFlatList from 'react-native-draggable-flatlist';
import { useFocusEffect } from '@react-navigation/native';
import { useState, useLayoutEffect, useCallback, useEffect, useRef, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackendUrl } from '../constants';
import { getToken, removeToken, isAuthError } from '../auth/tokenStorage';
import RoutineItem from './RoutineItem';
import RoutineAdder from './RoutineAdder';
import RoutineEditor from './RoutineEditor';
import { useTheme } from '../context/ThemeContext';
import { EmptyState, ErrorBanner } from './ui';
import WeekPlan from './WeekPlan';
import { apiFetch } from '../lib/api';
import { syncReminders } from '../lib/notifications';
import { fetchWhileWaking } from '../lib/wakeFetch';
import { SORT_OPTIONS, sortOptionFor, sortRoutines } from '../lib/routineSort';
import { loadActiveSession, clearActiveSession } from '../lib/activeSession';

// Zuletzt geladene Routinen, damit die Liste beim Öffnen sofort da ist,
// auch wenn der Server erst aufwachen muss.
const ROUTINES_CACHE_KEY = 'routines-cache';
// Gewählte Sortierung und, für ältere Server ohne Positionsfeld, die eigene
// Reihenfolge als Liste von Routinen-IDs.
const SORT_KEY = 'routines-sort';
const ORDER_KEY = 'routines-order';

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
    const [sortKey, setSortKey] = useState('manual');
    const [localOrder, setLocalOrder] = useState(null);
    const [sortMenuVisible, setSortMenuVisible] = useState(false);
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

    useEffect(() => {
        AsyncStorage.multiGet([SORT_KEY, ORDER_KEY])
            .then(([[, sort], [, order]]) => {
                if (sort && SORT_OPTIONS.some((o) => o.key === sort)) setSortKey(sort);
                const ids = order ? JSON.parse(order) : null;
                if (Array.isArray(ids)) setLocalOrder(ids);
            })
            .catch(() => {});
    }, []);

    const sortedRoutines = useMemo(
        () => sortRoutines(routines, sortKey, localOrder),
        [routines, sortKey, localOrder]
    );
    const canReorder = sortKey === 'manual';

    const chooseSort = (key) => {
        setSortMenuVisible(false);
        setSortKey(key);
        AsyncStorage.setItem(SORT_KEY, key).catch(() => {});
    };

    // Neue Reihenfolge sofort zeigen, lokal merken und an den Server schicken.
    const saveOrder = async (ordered) => {
        const previous = routines;
        const ids = ordered.map((r) => r.id);
        const next = ordered.map((r, i) => ({ ...r, position: i }));
        setRoutines(next);
        setLocalOrder(ids);
        AsyncStorage.setItem(ORDER_KEY, JSON.stringify(ids)).catch(() => {});
        AsyncStorage.setItem(ROUTINES_CACHE_KEY, JSON.stringify(next)).catch(() => {});
        try {
            await apiFetch('/api/v1/Routine/Order', { method: 'PUT', body: { routineIds: ids } });
        } catch (err) {
            // Ältere Server kennen den Endpunkt noch nicht: dann bleibt die
            // Reihenfolge nur auf diesem Gerät gespeichert.
            if (err?.status === 404 || err?.status === 405) return;
            console.error('Error saving routine order:', err);
            setRoutines(previous);
            setSnackbar('Die neue Reihenfolge konnte nicht gespeichert werden.');
        }
    };

    const moveRoutine = (index, delta) => {
        const target = index + delta;
        if (target < 0 || target >= sortedRoutines.length) return;
        const ordered = [...sortedRoutines];
        const [item] = ordered.splice(index, 1);
        ordered.splice(target, 0, item);
        saveOrder(ordered);
    };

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

            // Login abgelaufen oder auf einem anderen Gerät abgemeldet:
            // zur Anmeldung, statt dauerhaft einen Ladefehler zu zeigen.
            if (isAuthError(response.status)) {
                await removeToken();
                navigation.reset({
                    index: 1,
                    routes: [{ name: 'Welcome' }, { name: 'Login', params: { expired: true } }],
                });
                return;
            }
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

            setRoutines(prev => {
                const next = prev.filter(r => r.id !== routine.id);
                // Erinnerungen der gelöschten Routine sofort abbestellen.
                syncReminders(next);
                AsyncStorage.setItem(ROUTINES_CACHE_KEY, JSON.stringify(next)).catch(() => {});
                return next;
            });
            setEditingRoutine(current => current && current.id === routine.id ? null : current);
            // Eine angefangene Session dieser Routine nicht beim nächsten Start fortsetzen.
            const active = await loadActiveSession();
            if (active?.routineId === routine.id) clearActiveSession();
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

            <DraggableFlatList
                data={sortedRoutines}
                keyExtractor={(item) => item.id.toString()}
                activationDistance={8}
                onDragEnd={({ data, from, to }) => {
                    if (from !== to) saveOrder(data);
                }}
                renderItem={({ item, drag, isActive, getIndex }) => {
                    const index = getIndex?.() ?? -1;
                    return (
                        <RoutineItem
                            routine={item}
                            drag={drag}
                            isActive={isActive}
                            canReorder={canReorder}
                            onMoveUp={index > 0 ? () => moveRoutine(index, -1) : undefined}
                            onMoveDown={index >= 0 && index < sortedRoutines.length - 1 ? () => moveRoutine(index, 1) : undefined}
                            onReorderHint={() => setSnackbar('Zum Verschieben oben „Sortieren: Eigene“ wählen.')}
                            onPress={() => navigation.navigate('Routine', { routineId: item.id, routineName: item.name, routine: item })}
                            onStart={() => startRoutine(item)}
                            onEdit={() => setEditingRoutine(item)}
                            onDelete={() => confirmDelete(item)}
                        />
                    );
                }}
                ListHeaderComponent={
                    <>
                        {hasSchedule && (
                            <WeekPlan
                                routines={routines}
                                runs={runs}
                                selectedDate={selectedDate}
                                onSelectDate={setSelectedDate}
                                onStart={startRoutine}
                            />
                        )}
                        {routines.length > 0 && (
                            <View style={[styles.listToolbar, hasSchedule && styles.listToolbarSpaced]}>
                                <Text
                                    variant="titleSmall"
                                    style={[styles.listTitle, { color: theme.colors.onSurface }]}
                                    numberOfLines={1}
                                    maxFontSizeMultiplier={1.25}
                                >
                                    Alle Routinen
                                </Text>
                                {routines.length > 1 && (
                                    <Menu
                                        visible={sortMenuVisible}
                                        onDismiss={() => setSortMenuVisible(false)}
                                        anchor={
                                            <Button
                                                compact
                                                icon="sort"
                                                onPress={() => setSortMenuVisible(true)}
                                                maxFontSizeMultiplier={1.25}
                                                accessibilityLabel={`Sortierung ändern, aktuell ${sortOptionFor(sortKey).label}`}
                                            >
                                                {sortOptionFor(sortKey).short}
                                            </Button>
                                        }
                                    >
                                        {SORT_OPTIONS.map((option) => (
                                            <Menu.Item
                                                key={option.key}
                                                leadingIcon={option.key === sortKey ? 'check' : option.icon}
                                                title={option.label}
                                                onPress={() => chooseSort(option.key)}
                                            />
                                        ))}
                                    </Menu>
                                )}
                            </View>
                        )}
                        {canReorder && routines.length > 1 && !localOrder && (
                            <Text
                                variant="labelSmall"
                                style={[styles.reorderHint, { color: theme.colors.onSurfaceVariant }]}
                                maxFontSizeMultiplier={1.25}
                            >
                                Tipp: Routine gedrückt halten, um sie zu verschieben.
                            </Text>
                        )}
                    </>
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
                containerStyle={styles.listContainer}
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
    listContainer: {
        flex: 1,
    },
    listToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 4,
        marginBottom: 2,
        paddingLeft: 4,
    },
    listToolbarSpaced: {
        marginTop: 4,
    },
    listTitle: {
        flexShrink: 1,
        marginRight: 8,
        fontWeight: '600',
    },
    reorderHint: {
        marginBottom: 6,
        marginLeft: 4,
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
