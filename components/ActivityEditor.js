import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Text, TextInput, Button, Surface, Portal, Modal } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import { useTheme } from '../context/ThemeContext';

const ActivityEditor = ({ activity, onClose, onActivityUpdated, onActivityDeleted }) => {
    const [name, setName] = useState(activity?.activity_name ?? '');
    const [description, setDescription] = useState(activity?.activity_description ?? '');
    const [duration, setDuration] = useState(String(activity?.duration ?? ''));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const { theme } = useTheme();

    const handleSave = async () => {
        if (!name.trim()) {
            setError('Name wird benoetigt');
            return;
        }

        if (!duration.trim() || isNaN(parseInt(duration, 10))) {
            setError('Gueltige Dauer wird benoetigt');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const payload = {
                id: activity.id,
                name: name.trim(),
                description: description.trim(),
                duration: parseInt(duration, 10),
                position: activity.position ?? 1
            };

            const response = await fetch(`${BackendUrl}/api/v1/Activity/Update`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Failed to update activity');
            }

            onActivityUpdated?.({
                ...activity,
                activity_name: payload.name,
                activity_description: payload.description,
                duration: payload.duration,
                position: payload.position
            });
        } catch (err) {
            setError('Error updating activity: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const confirmDelete = () => {
        Alert.alert(
            'Aktivitaet loeschen',
            `"${activity?.activity_name}" entfernen?`,
            [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Loeschen', style: 'destructive', onPress: handleDelete }
            ]
        );
    };

    const handleDelete = async () => {
        setLoading(true);
        setError(null);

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
                body: JSON.stringify(activity.id)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Failed to delete activity');
            }

            onActivityDeleted?.(activity.id);
        } catch (err) {
            setError('Error deleting activity: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Portal>
            <Modal
                visible={true}
                onDismiss={onClose}
                contentContainerStyle={[
                    styles.modal,
                    { backgroundColor: theme.colors.surface }
                ]}
            >
                <Surface style={[styles.container, { backgroundColor: theme.colors.surface }]}>
                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onSurface }]}>
                        Aktivitaet bearbeiten
                    </Text>

                    {error && (
                        <Text style={[styles.error, { color: theme.colors.error }]}>
                            {error}
                        </Text>
                    )}

                    <TextInput
                        label="Name"
                        value={name}
                        onChangeText={setName}
                        style={styles.input}
                        mode="outlined"
                    />

                    <TextInput
                        label="Beschreibung"
                        value={description}
                        onChangeText={setDescription}
                        style={styles.input}
                        mode="outlined"
                        multiline
                        numberOfLines={3}
                    />

                    <TextInput
                        label="Dauer (Minuten)"
                        value={duration}
                        onChangeText={setDuration}
                        style={styles.input}
                        mode="outlined"
                        keyboardType="numeric"
                    />

                    <View style={styles.buttonContainer}>
                        <Button
                            mode="outlined"
                            onPress={onClose}
                            style={styles.button}
                            disabled={loading}
                        >
                            Abbrechen
                        </Button>
                        <Button
                            mode="contained-tonal"
                            onPress={confirmDelete}
                            style={styles.button}
                            disabled={loading}
                        >
                            Loeschen
                        </Button>
                        <Button
                            mode="contained"
                            onPress={handleSave}
                            loading={loading}
                            style={styles.button}
                        >
                            Speichern
                        </Button>
                    </View>
                </Surface>
            </Modal>
        </Portal>
    );
};

const styles = StyleSheet.create({
    modal: {
        margin: 20,
        borderRadius: 8,
        padding: 20,
    },
    container: {
        padding: 20,
        borderRadius: 8,
    },
    title: {
        marginBottom: 20,
    },
    input: {
        marginBottom: 16,
    },
    buttonContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: 20,
    },
    button: {
        marginLeft: 10,
    },
    error: {
        marginBottom: 16,
    },
});

export default ActivityEditor;
