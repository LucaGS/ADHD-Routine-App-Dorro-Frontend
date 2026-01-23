import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Surface, ActivityIndicator, IconButton, FAB } from 'react-native-paper';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DraggableFlatList from 'react-native-draggable-flatlist';
import ActivityItem from './ActivityItem';
import ActivityAdder from './ActivityAdder';
import { useTheme } from '../context/ThemeContext';

const RoutineScreen = ({ route, navigation }) => {
    const { routineId, routineName } = route.params;
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showActivityAdder, setShowActivityAdder] = useState(false);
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
                    .map(activity => ({
                        id: activity.id,
                        activity_name: activity.name,
                        activity_description: activity.description,
                        duration: activity.duration,
                        position: activity.position
                    }))
                    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
                setActivities(mappedActivities);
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

    const handleDeleteActivity = async (activityId) => {
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Activity/${activityId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                setActivities(activities.filter(activity => activity.id !== activityId));
            } else {
                throw new Error('Failed to delete activity');
            }
        } catch (error) {
            console.error('Error deleting activity:', error);
            // Optionally show an error message to the user
        }
    };

    const handleEditActivity = (activity) => {
        // TODO: Implement activity editing
        console.log('Edit activity:', activity);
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
                                onDelete={handleDeleteActivity}
                                onEdit={handleEditActivity}
                            />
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
