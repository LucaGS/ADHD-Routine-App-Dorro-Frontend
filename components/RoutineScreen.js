import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Text, ActivityIndicator, Button, Snackbar } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SNACKBAR_WRAPPER } from '../lib/layout';
import { EmptyState, ErrorBanner, formatMinutes } from './ui';
import { BackendUrl } from '../constants';
import { getToken } from '../auth/tokenStorage';
import DraggableFlatList from 'react-native-draggable-flatlist';
import ActivityItem from './ActivityItem';
import ActivityAdder from './ActivityAdder';
import ActivityEditor from './ActivityEditor';
import { useTheme } from '../context/ThemeContext';
import { buildActivityImagePath } from '../utils/activityImage';

const RoutineScreen = ({ route, navigation }) => {
    const { routineId, routineName, routine } = route.params;
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    // Direkt nach dem Anlegen einer Routine geht es gleich mit dem ersten Schritt los.
    const [showActivityAdder, setShowActivityAdder] = useState(!!route.params?.openAdder);
    const [editingActivity, setEditingActivity] = useState(null);
    const [snackbar, setSnackbar] = useState(null);
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    useEffect(() => {
        fetchActivities();
    }, [routineId]);

    const fetchActivities = async () => {
        try {
            const token = await getToken();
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
                            activity_icon: activity.icon,
                            spotifyUri: activity.spotifyUri ?? null,
                            spotifyTitle: activity.spotifyTitle ?? null,
                            cuePercent: activity.cuePercent ?? null,
                            cueSound: activity.cueSound ?? null,
                            endSound: activity.endSound ?? null,
                        });
                    })
                    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
                setActivities(mappedActivities);
                setError(null);
            } else {
                throw new Error(`HTTP ${response.status}`);
            }
        } catch (err) {
            console.error('Error fetching activities:', err);
            setError('Die Aktivitäten konnten nicht geladen werden.');
        } finally {
            setLoading(false);
        }
    };

    const handleDragEnd = async ({ data, from, to }) => {
        if (from === to) return;
        const previous = activities;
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
            const token = await getToken();
            if (!token) {
                throw new Error('No authentication token found');
            }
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
        } catch (err) {
            console.error('Error updating activity positions:', err);
            setActivities(previous);
            setSnackbar('Die neue Reihenfolge konnte nicht gespeichert werden.');
        }
    };

    const confirmDeleteActivity = (activity) => {
        Alert.alert(
            `„${activity.activity_name}“ löschen?`,
            'Die Aktivität wird aus dieser Routine entfernt.',
            [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Löschen', style: 'destructive', onPress: () => handleDeleteActivity(activity.id) }
            ]
        );
    };

    const handleDeleteActivity = async (activityId) => {
        try {
            const token = await getToken();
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
                throw new Error(`HTTP ${response.status}`);
            }
        } catch (err) {
            console.error('Error deleting activity:', err);
            setSnackbar('Die Aktivität konnte nicht gelöscht werden. Versuche es erneut.');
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

    const totalMinutes = activities.reduce((sum, a) => sum + (Number(a.duration) || 0), 0);
    const startSession = () => navigation.navigate('StartedRoutineSession', { routineId, routineName, routine });

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    const hasActivities = activities.length > 0;

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <ErrorBanner message={error} onRetry={fetchActivities} />

            {hasActivities ? (
                <DraggableFlatList
                    data={activities}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={({ item, drag, isActive, getIndex }) => (
                        <ActivityItem
                            item={item}
                            drag={drag}
                            isActive={isActive}
                            index={getIndex?.()}
                            onDelete={confirmDeleteActivity}
                            onEdit={handleEditActivity}
                        />
                    )}
                    activationDistance={8}
                    onDragEnd={handleDragEnd}
                    ListHeaderComponent={
                        <Text variant="labelLarge" style={[styles.summary, { color: theme.colors.onSurfaceVariant }]}>
                            {activities.length} {activities.length === 1 ? 'Schritt' : 'Schritte'} · {formatMinutes(totalMinutes)}
                        </Text>
                    }
                    ListFooterComponent={
                        <Button
                            icon="plus"
                            mode="text"
                            onPress={() => setShowActivityAdder(true)}
                            contentStyle={styles.addContent}
                            style={styles.addButton}
                        >
                            Aktivität hinzufügen
                        </Button>
                    }
                    containerStyle={styles.listContainer}
                    contentContainerStyle={styles.listContent}
                />
            ) : (
                !error && (
                    <EmptyState
                        icon="format-list-numbered"
                        title="Noch keine Schritte"
                        message="Teile die Routine in kleine Aktivitäten mit fester Dauer auf. Die App führt dich dann nacheinander durch."
                        actionLabel="Erste Aktivität hinzufügen"
                        onAction={() => setShowActivityAdder(true)}
                    />
                )
            )}

            {hasActivities && (
                <View
                    style={[
                        styles.bottomBar,
                        {
                            backgroundColor: theme.colors.background,
                            borderTopColor: theme.colors.outlineVariant,
                            paddingBottom: 12 + insets.bottom,
                        },
                    ]}
                >
                    <Button
                        mode="contained"
                        icon="play"
                        onPress={startSession}
                        contentStyle={styles.startContent}
                        labelStyle={styles.startLabel}
                        style={styles.startButton}
                    >
                        Routine starten
                    </Button>
                </View>
            )}

            {showActivityAdder && (
                <ActivityAdder
                    routineId={routineId}
                    onClose={() => setShowActivityAdder(false)}
                    onActivityAdded={fetchActivities}
                    // Hinter den letzten Schritt, auch wenn vorher Schritte
                    // gelöscht wurden und die Positionen Lücken haben.
                    nextPosition={activities.reduce((max, a) => Math.max(max, Number(a.position) || 0), 0) + 1}
                />
            )}

            {editingActivity && (
                <ActivityEditor
                    activity={editingActivity}
                    onClose={() => setEditingActivity(null)}
                    onActivityUpdated={handleActivityUpdated}
                    onDeleteRequest={() => {
                        const activity = editingActivity;
                        setEditingActivity(null);
                        confirmDeleteActivity(activity);
                    }}
                />
            )}

            {/* Über der Leiste mit „Routine starten“ und der Navigationsleiste. */}
            <Snackbar
                visible={!!snackbar}
                onDismiss={() => setSnackbar(null)}
                duration={3500}
                wrapperStyle={SNACKBAR_WRAPPER}
                style={{ marginBottom: 8 + insets.bottom + (hasActivities ? BOTTOM_BAR_HEIGHT : 0) }}
            >
                {snackbar}
            </Snackbar>
        </View>
    );
};

// Höhe der Leiste unten ohne Navigationsleiste: Abstand oben/unten + Knopf.
const BOTTOM_BAR_HEIGHT = 12 + 56 + 12;

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    listContainer: {
        flex: 1,
    },
    listContent: {
        paddingHorizontal: 16,
        paddingTop: 4,
        paddingBottom: 24,
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    summary: {
        marginBottom: 12,
        marginLeft: 4,
    },
    addButton: {
        alignSelf: 'flex-start',
        marginTop: 4,
    },
    addContent: {
        minHeight: 48,
    },
    bottomBar: {
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    startButton: {
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    startContent: {
        minHeight: 56,
    },
    startLabel: {
        fontSize: 17,
    },
});

export default RoutineScreen;
