import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import { FormDialog } from './ui';

// Löschen fragt der aufrufende Screen nach (onDeleteRequest), damit es in der
// ganzen App nur einen Lösch-Ablauf mit Bestätigung gibt.
const RoutineEditor = ({ routine, onClose, onRoutineUpdated, onDeleteRequest }) => {
    const [name, setName] = useState(routine?.name ?? '');
    const [description, setDescription] = useState(routine?.description ?? '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSave = async () => {
        if (!name.trim()) {
            setError('Gib deiner Routine einen Namen.');
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const token = await AsyncStorage.getItem('token');
            const response = await fetch(`${BackendUrl}/api/v1/Routine/Update`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    id: routine.id,
                    name: name.trim(),
                    description: description.trim()
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            onRoutineUpdated?.({ ...routine, name: name.trim(), description: description.trim() });
            onClose();
        } catch (err) {
            console.error('Error updating routine:', err);
            setError('Die Änderungen konnten nicht gespeichert werden. Versuche es erneut.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormDialog
            title="Routine bearbeiten"
            error={error}
            onDismiss={onClose}
            onSubmit={handleSave}
            submitLabel="Speichern"
            loading={loading}
            destructiveLabel="Löschen"
            onDestructive={onDeleteRequest}
        >
            <TextInput
                mode="outlined"
                label="Name"
                value={name}
                onChangeText={(text) => { setName(text); setError(null); }}
                autoCapitalize="sentences"
                returnKeyType="done"
                onSubmitEditing={handleSave}
                maxLength={100}
                style={styles.input}
            />
            <TextInput
                mode="outlined"
                label="Beschreibung (optional)"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                maxLength={1000}
                style={styles.input}
            />
        </FormDialog>
    );
};

const styles = StyleSheet.create({
    input: {
        marginBottom: 12,
    },
});

export default RoutineEditor;
