import React, { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { getToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';
import { FormDialog, DurationPicker, TextField } from './ui';
import ActivityPhotoField from './ActivityPhotoField';
import SpotifyPicker from './SpotifyPicker';
import { IconPicker } from './pickers';
import { ACTIVITY_ICONS } from '../lib/appearance';

export const validateActivity = (name, duration) => {
    if (!name.trim()) return 'Gib der Aktivität einen Namen.';
    const minutes = parseInt(duration, 10);
    // 0 = ohne Timer
    if (!Number.isFinite(minutes) || minutes < 0) return 'Wähle eine Dauer oder „Ohne Timer“.';
    if (minutes > 1440) return 'Eine Aktivität kann höchstens 1440 Minuten (24 Std.) dauern.';
    return null;
};

const ActivityAdder = ({ routineId, onClose, onActivityAdded, nextPosition }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [duration, setDuration] = useState('5');
    const [photo, setPhoto] = useState(null);
    const [icon, setIcon] = useState('');
    const [music, setMusic] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    // Mit "Speichern & nächste" bleibt der Dialog offen. Die Felder sind
    // ungesteuert, deshalb werden sie über einen neuen key geleert.
    const [formKey, setFormKey] = useState(0);
    const [addedCount, setAddedCount] = useState(0);
    const startPosition = useRef(nextPosition ?? 1);

    const handleSubmit = async (keepOpen = false) => {
        // "Fertig" mit leerem Feld nach schon angelegten Schritten: einfach schließen.
        if (!keepOpen && addedCount > 0 && !name.trim()) {
            onClose();
            return;
        }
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
                    position: startPosition.current + addedCount,
                    imgName: photo?.name ?? '',
                    icon,
                    spotifyUri: music?.uri ?? '',
                    spotifyTitle: music?.title ?? ''
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            onActivityAdded?.();
            if (keepOpen) {
                // Dauer und Symbol bleiben als Vorschlag für den nächsten Schritt.
                setAddedCount((n) => n + 1);
                setName('');
                setDescription('');
                setPhoto(null);
                setMusic(null);
                setFormKey((k) => k + 1);
            } else {
                onClose();
            }
        } catch (err) {
            console.error('[ActivityAdder] error adding activity', err);
            setError('Die Aktivität konnte nicht hinzugefügt werden. Versuche es erneut.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormDialog
            title={addedCount > 0 ? `Neue Aktivität (${addedCount} hinzugefügt)` : 'Neue Aktivität'}
            error={error}
            onDismiss={onClose}
            onSubmit={() => handleSubmit(false)}
            submitLabel={addedCount > 0 ? 'Fertig' : 'Hinzufügen'}
            secondarySubmitLabel="+ Nächste"
            onSecondarySubmit={() => handleSubmit(true)}
            loading={loading}
        >
            <TextField
                key={`name-${formKey}`}
                mode="outlined"
                label="Was ist zu tun?"
                placeholder="z. B. Zähne putzen"
                value={name}
                onChangeText={(text) => { setName(text.replace(/\n/g, ' ')); setError(null); }}
                // Lange Namen umbrechen statt seitlich zu scrollen, Enter schließt die Tastatur
                multiline
                submitBehavior="blurAndSubmit"
                returnKeyType="next"
                onSubmitEditing={() => handleSubmit(true)}
                autoFocus
                autoCapitalize="sentences"
                maxLength={100}
                style={styles.input}
            />
            <TextField
                key={`note-${formKey}`}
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
            <IconPicker value={icon} onChange={setIcon} icons={ACTIVITY_ICONS} label="Symbol (optional)" suggestFor={name} />
            <SpotifyPicker
                value={music}
                onChange={setMusic}
                label="Eigene Musik für diesen Schritt (optional)"
                hint="Ersetzt bei diesem Schritt die Musik der Routine."
            />
        </FormDialog>
    );
};

const styles = StyleSheet.create({
    input: {
        marginBottom: 12,
    },
});

export default ActivityAdder;
