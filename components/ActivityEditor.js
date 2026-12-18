import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { getToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';
import { FormDialog, DurationPicker, TextField } from './ui';
import { IconPicker } from './pickers';
import { ACTIVITY_ICONS } from '../lib/appearance';
import { validateActivity } from './ActivityAdder';
import ActivityPhotoField from './ActivityPhotoField';
import SpotifyPicker from './SpotifyPicker';
import { buildActivityImagePath } from '../utils/activityImage';
import ActivityCueField from './ActivityCueField';
import { DEFAULT_CUE_PERCENT } from '../lib/sounds';

const ActivityEditor = ({ activity, onClose, onActivityUpdated, onDeleteRequest }) => {
    const [name, setName] = useState(activity?.activity_name ?? '');
    const [description, setDescription] = useState(activity?.activity_description ?? '');
    const [duration, setDuration] = useState(String(activity?.duration ?? ''));
    const [photo, setPhoto] = useState(
        activity?.imageName ? { name: activity.imageName, uri: buildActivityImagePath(activity.imageName) } : null
    );
    const [icon, setIcon] = useState(activity?.activity_icon ?? '');
    const [music, setMusic] = useState(
        activity?.spotifyUri ? { uri: activity.spotifyUri, title: activity.spotifyTitle || 'Spotify' } : null
    );
    // Halbzeit-Ton: Zeitpunkt und Töne nur für diese Aktivität (null = Standard).
    const [cue, setCue] = useState({
        cuePercent: activity?.cuePercent ?? null,
        cueSound: activity?.cueSound ?? null,
        endSound: activity?.endSound ?? null,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSave = async () => {
        const validationError = validateActivity(name, duration);
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const token = await getToken();
            const payload = {
                id: activity.id,
                name: name.trim(),
                description: description.trim(),
                duration: parseInt(duration, 10),
                position: activity.position ?? 1,
                imgName: photo?.name ?? '',
                icon,
                spotifyUri: music?.uri ?? '',
                spotifyTitle: music?.title ?? '',
                cuePercent: cue.cuePercent ?? DEFAULT_CUE_PERCENT,
                // Leer = wieder die Einstellung der App verwenden.
                cueSound: cue.cueSound ?? '',
                endSound: cue.endSound ?? '',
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
                throw new Error(`HTTP ${response.status}`);
            }

            onActivityUpdated?.({
                ...activity,
                activity_name: payload.name,
                activity_description: payload.description,
                duration: payload.duration,
                position: payload.position,
                imageName: payload.imgName || null,
                localImageUri: buildActivityImagePath(payload.imgName || null),
                activity_icon: icon || null,
                spotifyUri: music?.uri ?? null,
                spotifyTitle: music?.title ?? null,
                cuePercent: payload.cuePercent,
                cueSound: cue.cueSound,
                endSound: cue.endSound,
            });
        } catch (err) {
            console.error('Error updating activity:', err);
            setError('Die Änderungen konnten nicht gespeichert werden. Versuche es erneut.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormDialog
            title="Aktivität bearbeiten"
            error={error}
            onDismiss={onClose}
            onSubmit={handleSave}
            submitLabel="Speichern"
            loading={loading}
            destructiveLabel="Löschen"
            onDestructive={onDeleteRequest}
        >
            <TextField
                mode="outlined"
                label="Was ist zu tun?"
                value={name}
                onChangeText={(text) => { setName(text.replace(/\n/g, ' ')); setError(null); }}
                // Lange Namen umbrechen statt seitlich zu scrollen, Enter schließt die Tastatur
                multiline
                submitBehavior="blurAndSubmit"
                returnKeyType="done"
                autoCapitalize="sentences"
                maxLength={100}
                style={styles.input}
            />
            <TextField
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
            <ActivityCueField durationMinutes={parseInt(duration, 10) || 0} value={cue} onChange={setCue} />
        </FormDialog>
    );
};

const styles = StyleSheet.create({
    input: {
        marginBottom: 12,
    },
});

export default ActivityEditor;
