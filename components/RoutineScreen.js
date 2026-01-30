import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Text, Surface, ActivityIndicator, FAB } from 'react-native-paper';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DraggableFlatList from 'react-native-draggable-flatlist';
import ActivityItem from './ActivityItem';
import ActivityAdder from './ActivityAdder';
import ActivityEditor from './ActivityEditor';
import { useTheme } from '../context/ThemeContext';
import { buildActivityImagePath } from '../utils/activityImage';

const RoutineScreen = ({ route, navigation }) => {
    const { routineId, routineName } = route.params;
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showActivityAdder, setShowActivityAdder] = useState(false);
    const [editingActivity, setEditingActivity] = useState(null);
    const { theme } = useTheme();

    useEffect(() => {
        fetchActivities();
    }, [routineId]);

    const fetchActivities = async () => {
        setLoading(true);
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Activity/routine/${routineId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                // Map and sort activities so the list always reflects the persisted order
                const mappedActivities = data
                    .map(activity => {
                        const imageName = activity.imageName ?? activity.imgName ?? activity.imageFileName ?? activity.image_file_name ?? activity.image ?? null;
                        return ({
                            id: activity.id,
                            activity_name: activity.name,
                            activity_description: activity.description,
                            duration: activity.duration,
                            position: activity.position,
                            imageName,
                            localImageUri: buildActivityImagePath(imageName),
                        });
                    })
                    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
                setActivities(mappedActivities);
                setError(null);
            } else {
                const errorText = await response.text();
                setError('Error fetching activities: ' + errorText);
            }
        } catch (error) {
            setError('Error fetching activities: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDragEnd = async ({ data }) => {
        // Keep UI and backend in sync with 1-based positions
        const updatedActivities = data.map((item, index) => ({
            ...item,
            position: index + 1,
        }));

        setActivities(updatedActivities);
        const positionChangeRequest = updatedActivities.map(activity => ({
            activityId: activity.id,
            position: activity.position
        }));
        
        try{
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }
            console.log(positionChangeRequest);
            const response = await fetch(`${BackendUrl}/api/v1/Activity/UpdateActivityOrder`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(positionChangeRequest)
            });

            if (!response.ok) {
                throw new Error('Failed to update activity positions');
            }
        } catch (error) {
            console.error('Error updating activity positions:', error);
            // Optionally show an error message to the user
        }
    };

    const confirmDeleteActivity = (activity) => {
        Alert.alert(
            'Aktivitaet loeschen',
            `"${activity.activity_name}" wirklich entfernen?`,
            [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Loeschen', style: 'destructive', onPress: () => handleDeleteActivity(activity.id) }
            ]
        );
    };

    const handleDeleteActivity = async (activityId) => {
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Activity/Delete`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(activityId)
            });

            if (response.ok) {
                setActivities(prev => prev.filter(activity => activity.id !== activityId));
                setError(null);
                if (editingActivity?.id === activityId) {
                    setEditingActivity(null);
                }
            } else {
                const errorText = await response.text();
                throw new Error(errorText || 'Failed to delete activity');
            }
        } catch (error) {
            console.error('Error deleting activity:', error);
            setError('Error deleting activity: ' + error.message);
        }
    };

    const handleEditActivity = (activity) => {
        setEditingActivity(activity);
    };

    const handleActivityUpdated = (updatedActivity) => {
        setActivities(prev =>
            prev.map(activity => activity.id === updatedActivity.id ? updatedActivity : activity)
        );
        setEditingActivity(null);
    };

    const handleActivityDeleted = (deletedId) => {
        setActivities(prev => prev.filter(activity => activity.id !== deletedId));
        setEditingActivity(null);
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <Surface style={[styles.header, { backgroundColor: theme.colors.surface }]}>
                <Text variant="headlineMedium" style={{ color: theme.colors.onSurface }}>
                    {routineName}
                </Text>
            </Surface>

            {error && <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text>}

            {loading ? (
                <ActivityIndicator size="large" style={{ marginTop: 20 }} />
            ) : (
                <View style={styles.content}>
                    <DraggableFlatList
                        data={activities}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item, drag, isActive, index }) => (
                            <ActivityItem
                                item={item}
                                drag={drag}
                                isActive={isActive}
                                index={index}
                                onDelete={confirmDeleteActivity}
                                onEdit={handleEditActivity}
                            />
                        )}
                        activationDistance={8}
                        ListHeaderComponent={() => (
                            <Text style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
                                Zum Umordnen einfach am Griff ziehen oder kurz halten und verschieben.
                            </Text>
                        )}
                        onDragEnd={handleDragEnd}
                        ListFooterComponent={() => (
                            <View style={styles.fabContainer}>
                                <FAB
                                    icon="plus"
                                    style={[styles.fab, { backgroundColor: theme.colors.primary }]}
                                    onPress={() => setShowActivityAdder(true)}
                                    label=""
                                />
                                <FAB
                                    icon="play"
                                    style={[styles.fab, { backgroundColor: '#4CAF50' }]}
                                    onPress={() => navigation.navigate('StartedRoutineSession', { routineId, routineName })}
                                    label=""
                                />
                            </View>
                        )}
                        contentContainerStyle={styles.listContent}
                    />
                </View>
            )}
    
            {showActivityAdder && (
                <ActivityAdder
                    routineId={routineId}
                    onClose={() => setShowActivityAdder(false)}
                    onActivityAdded={fetchActivities}
                    currentActivityCount={activities.length}
                />
            )}

            {editingActivity && (
                <ActivityEditor
                    activity={editingActivity}
                    onClose={() => setEditingActivity(null)}
                    onActivityUpdated={handleActivityUpdated}
                    onActivityDeleted={handleActivityDeleted}
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        padding: 20,
        elevation: 4,
    },
    content: {
        flex: 1,
        padding: 20,
    },
    listContent: {
        paddingBottom: 20,
    },
    hint: {
        marginBottom: 12,
        marginHorizontal: 4,
    },
    error: {
        margin: 20,
    },
    fabContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 20,
        marginTop: 20,
        marginBottom: 20,
    },
    fab: {
        borderRadius: 30,
    },
});

export default RoutineScreen;
