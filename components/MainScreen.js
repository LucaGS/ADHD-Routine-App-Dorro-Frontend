import { View, FlatList, Alert, StyleSheet } from 'react-native';
import { Text, Surface, ActivityIndicator, IconButton, FAB } from 'react-native-paper';
import { useState, useEffect } from 'react';
import LogoutButton from './LogoutButton';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RoutineItem from './RoutineItem';
import RoutineAdder from './RoutineAdder';
import { useTheme } from '../context/ThemeContext';
import RoutineEditor from './RoutineEditor';

const MainScreen = ({ navigation }) => {
    const [routines, setRoutines] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [showRoutineAdder, setShowRoutineAdder] = useState(false);
    const [editingRoutine, setEditingRoutine] = useState(null);
    const { theme } = useTheme();

    const fetchRoutines = async () => {
        setLoading(true);
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Routine/all`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setRoutines(data);
            } else {
                const errorText = await response.text();
                setError('Error fetching routines: ' + errorText);
            }
        } catch (error) {
            setError('Error fetching routines: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRoutines();
    }, []);

    const refreshRoutines = () => {
        fetchRoutines();
    };

    const handleRoutineUpdated = (updatedRoutine) => {
        setRoutines(prev =>
            prev.map(routine => routine.id === updatedRoutine.id ? updatedRoutine : routine)
        );
        setEditingRoutine(null);
    };

    const handleRoutineDeleted = async (routine) => {
        Alert.alert(
            'Routine löschen',
            `\"${routine.name}\" wirklich entfernen?`,
            [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Löschen', style: 'destructive', onPress: () => deleteRoutine(routine.id) }
            ]
        );
    };

    const deleteRoutine = async (routineId) => {
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('Kein Authentifizierungstoken gefunden');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Routine/Delete`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(routineId)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Routine konnte nicht gelöscht werden');
            }

            setRoutines(prev => prev.filter(routine => routine.id !== routineId));
            setEditingRoutine(current => current && current.id === routineId ? null : current);
        } catch (err) {
            setError(err.message || 'Routine konnte nicht gelöscht werden');
        }
    };

    const renderAddButton = () => (
        <View style={styles.fabContainer}>
            <FAB
                icon="plus"
                style={[styles.fab, { backgroundColor: theme.colors.primary }]}
                onPress={() => setShowRoutineAdder(true)}
                label=""
            />
        </View>
    );

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <Surface style={{ 
                flexDirection: 'row', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                padding: 20, 
                elevation: 4,
                backgroundColor: theme.colors.surface
            }}>
                <Text variant="headlineMedium" style={{ color: theme.colors.onSurface }}>Meine Routinen</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <IconButton
                        icon="cog"
                        size={24}
                        onPress={() => navigation.navigate('Settings')}
                        iconColor={theme.colors.onSurface}
                    />
                </View>
            </Surface>

            {error && <Text style={{ color: theme.colors.error, margin: 20 }}>{error}</Text>}

            {loading ? (
                <ActivityIndicator size="large" style={{ marginTop: 20 }} />
            ) : (
                <View style={{ flex: 1, padding: 20 }}>
                    <FlatList
                        data={routines}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => (
                            <RoutineItem
                                routine={item}
                                onPress={() => navigation.navigate('Routine', { routineId: item.id, routineName: item.name })}
                                onEdit={() => setEditingRoutine(item)}
                                onDelete={() => handleRoutineDeleted(item)}
                            />
                        )}
                        ListFooterComponent={renderAddButton}
                        contentContainerStyle={{ paddingBottom: 20 }}
                    />
                </View>
            )}

            {showRoutineAdder && (
                <RoutineAdder
                    onClose={() => setShowRoutineAdder(false)}
                    onRoutineAdded={refreshRoutines}
                />
            )}

            {editingRoutine && (
                <RoutineEditor
                    routine={editingRoutine}
                    onClose={() => setEditingRoutine(null)}
                    onRoutineUpdated={handleRoutineUpdated}
                    onRoutineDeleted={(deletedId) => {
                        setRoutines(prev => prev.filter(routine => routine.id !== deletedId));
                        setEditingRoutine(null);
                    }}
                />
            )}
        </View>
    );
};

export default MainScreen;

const styles = StyleSheet.create({
    fabContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 20,
        marginBottom: 20,
    },
    fab: {
        borderRadius: 30,
    },
});
