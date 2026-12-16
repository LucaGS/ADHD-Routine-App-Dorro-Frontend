import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import { FormDialog } from './ui';

const RoutineAdder = ({ onClose, onRoutineAdded }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async () => {
        if (!name.trim()) {
            setError('Gib deiner Routine einen Namen.');
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const token = await AsyncStorage.getItem('token');
            const response = await fetch(`${BackendUrl}/api/v1/Routine`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name: name.trim(), description: description.trim() })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            onRoutineAdded?.({ name: name.trim() });
            onClose();
        } catch (err) {
            console.error('Error adding routine:', err);
            setError('Die Routine konnte nicht angelegt werden. Prüfe deine Verbindung und versuche es erneut.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormDialog
            title="Neue Routine"
            error={error}
            onDismiss={onClose}
            onSubmit={handleSubmit}
            submitLabel="Anlegen"
            loading={loading}
        >
            <TextInput
                mode="outlined"
                label="Name"
                placeholder="z. B. Morgenroutine"
                value={name}
                onChangeText={(text) => { setName(text); setError(null); }}
                autoFocus
                autoCapitalize="sentences"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                maxLength={100}
                style={styles.input}
            />
            <TextInput
                mode="outlined"
                label="Beschreibung (optional)"
                placeholder="Wofür ist diese Routine?"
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

export default RoutineAdder;
