import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, TextInput, Button, Surface, Portal, Modal } from 'react-native-paper';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';

const ActivityAdder = ({ routineId, onClose, onActivityAdded }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [duration, setDuration] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const { theme } = useTheme();

    const handleSubmit = async () => {
        if (!name.trim()) {
            setError('Name is required');
            return;
        }

        if (!duration.trim() || isNaN(parseInt(duration))) {
            setError('Valid duration is required');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Routine/${routineId}/activities`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: name.trim(),
                    description: description.trim(),
                    duration: parseInt(duration)
                })
            });

            if (response.ok) {
                onActivityAdded();
                onClose();
            } else {
                const errorText = await response.text();
                setError('Error adding activity: ' + errorText);
            }
        } catch (error) {
            setError('Error adding activity: ' + error.message);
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
                        Neue Aktivität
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
                        >
                            Abbrechen
                        </Button>
                        <Button
                            mode="contained"
                            onPress={handleSubmit}
                            loading={loading}
                            style={styles.button}
                        >
                            Hinzufügen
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

export default ActivityAdder;
