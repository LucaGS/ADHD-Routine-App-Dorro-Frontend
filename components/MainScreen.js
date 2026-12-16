import { View, FlatList, Alert, StyleSheet, RefreshControl } from 'react-native';
import { ActivityIndicator, IconButton, FAB, Snackbar } from 'react-native-paper';
import { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RoutineItem from './RoutineItem';
import RoutineAdder from './RoutineAdder';
import RoutineEditor from './RoutineEditor';
import { useTheme } from '../context/ThemeContext';
import { EmptyState, ErrorBanner } from './ui';

const MainScreen = ({ navigation }) => {
    const [routines, setRoutines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [snackbar, setSnackbar] = useState(null);
    const [showRoutineAdder, setShowRoutineAdder] = useState(false);
    const [editingRoutine, setEditingRoutine] = useState(null);
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    useLayoutEffect(() => {
        navigation.setOptions({
            headerRight: () => (
                <IconButton
                    icon="cog-outline"
                    size={24}
                    onPress={() => navigation.navigate('Settings')}
                    iconColor={theme.colors.onSurface}
                    accessibilityLabel="Einstellungen"
                />
            ),
        });
    }, [navigation, theme]);

    const fetchRoutines = useCallback(async () => {
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
                return;
            }

            const response = await fetch(`${BackendUrl}/api/v1/Routine/all`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            setRoutines(Array.isArray(data) ? data : []);
            setError(null);
        } catch (err) {
            console.error('Error fetching routines:', err);
            setError('Deine Routinen konnten nicht geladen werden.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [navigation]);

    useEffect(() => {
        fetchRoutines();
    }, [fetchRoutines]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchRoutines();
    };

    const handleRoutineUpdated = (updatedRoutine) => {
        setRoutines(prev =>
            prev.map(routine => routine.id === updatedRoutine.id ? updatedRoutine : routine)
        );
        setEditingRoutine(null);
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
            const token = await AsyncStorage.getItem('token');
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
        navigation.navigate('StartedRoutineSession', { routineId: routine.id, routineName: routine.name });

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <ErrorBanner message={error} onRetry={fetchRoutines} />

            <FlatList
                data={routines}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                    <RoutineItem
                        routine={item}
                        onPress={() => navigation.navigate('Routine', { routineId: item.id, routineName: item.name })}
                        onStart={() => startRoutine(item)}
                        onEdit={() => setEditingRoutine(item)}
                        onDelete={() => confirmDelete(item)}
                    />
                )}
                ListEmptyComponent={
                    !error && (
                        <EmptyState
                            icon="playlist-check"
                            title="Noch keine Routinen"
                            message="Leg deine erste Routine an, zum Beispiel für den Morgen oder den Feierabend."
                            actionLabel="Erste Routine anlegen"
                            onAction={() => setShowRoutineAdder(true)}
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
                    onRoutineAdded={(routine) => {
                        fetchRoutines();
                        if (routine?.name) setSnackbar(`„${routine.name}“ angelegt.`);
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
    fab: {
        position: 'absolute',
        right: 16,
    },
});
