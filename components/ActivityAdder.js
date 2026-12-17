import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { getToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';
import { FormDialog, DurationPicker } from './ui';
import ActivityPhotoField from './ActivityPhotoField';
import { IconPicker } from './pickers';
import { ACTIVITY_ICONS } from '../lib/appearance';

export const validateActivity = (name, duration) => {
    if (!name.trim()) return 'Gib der Aktivität einen Namen.';
    const minutes = parseInt(duration, 10);
    if (!Number.isFinite(minutes) || minutes < 1) return 'Wähle eine Dauer von mindestens 1 Minute.';
    if (minutes > 1440) return 'Eine Aktivität kann höchstens 1440 Minuten (24 Std.) dauern.';
    return null;
};

const ActivityAdder = ({ routineId, onClose, onActivityAdded, currentActivityCount }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [duration, setDuration] = useState('5');
    const [photo, setPhoto] = useState(null);
    const [icon, setIcon] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async () => {
        const validationError = validateActivity(name, duration);
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const token = await getToken();
            const response = await fetch(`${BackendUrl}/api/v1/Activity`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    routineId,
                    name: name.trim(),
                    description: description.trim(),
                    duration: parseInt(duration, 10),
                    position: currentActivityCount + 1,
                    imgName: photo?.name ?? '',
                    icon
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            onActivityAdded?.();
            onClose();
        } catch (err) {
            console.error('[ActivityAdder] error adding activity', err);
            setError('Die Aktivität konnte nicht hinzugefügt werden. Versuche es erneut.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormDialog
            title="Neue Aktivität"
            error={error}
            onDismiss={onClose}
            onSubmit={handleSubmit}
            submitLabel="Hinzufügen"
            loading={loading}
        >
            <TextInput
                mode="outlined"
                label="Was ist zu tun?"
                placeholder="z. B. Zähne putzen"
                value={name}
                onChangeText={(text) => { setName(text.replace(/\n/g, ' ')); setError(null); }}
                // Lange Namen umbrechen statt seitlich zu scrollen, Enter schließt die Tastatur
                multiline
                submitBehavior="blurAndSubmit"
                returnKeyType="done"
                autoFocus
                autoCapitalize="sentences"
                maxLength={100}
                style={styles.input}
            />
            <TextInput
                mode="outlined"
                label="Notiz (optional)"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={2}
                maxLength={1000}
                style={styles.input}
            />
            <DurationPicker value={duration} onChange={(v) => { setDuration(v); setError(null); }} />
            <ActivityPhotoField value={photo} onChange={setPhoto} />
            <IconPicker value={icon} onChange={setIcon} icons={ACTIVITY_ICONS} label="Symbol (optional)" />
        </FormDialog>
    );
};

const styles = StyleSheet.create({
    input: {
        marginBottom: 12,
    },
});

export default ActivityAdder;
