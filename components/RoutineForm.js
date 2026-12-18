import React, { useState } from 'react';
import { Button } from 'react-native-paper';
import { StyleSheet } from 'react-native';
import { TextField } from './ui';
import { ColorPicker, IconPicker, ScheduleEditor, validateSchedule } from './pickers';
import { ROUTINE_ICONS } from '../lib/appearance';
import { ensurePermission } from '../lib/notifications';
import SpotifyPicker from './SpotifyPicker';

// Gemeinsamer Zustand für "Neue Routine" und "Routine bearbeiten".
export const useRoutineForm = (routine) => {
    const [values, setValues] = useState({
        name: routine?.name ?? '',
        description: routine?.description ?? '',
        color: routine?.color ?? '',
        icon: routine?.icon ?? '',
        scheduleDays: routine?.scheduleDays ?? 0,
        scheduleTime: routine?.scheduleTime ?? '',
        reminderEnabled: !!routine?.reminderEnabled,
        music: routine?.spotifyUri ? { uri: routine.spotifyUri, title: routine.spotifyTitle || 'Spotify' } : null,
    });
    const set = (patch) => setValues((v) => ({ ...v, ...patch }));

    const validate = () => {
        if (!values.name.trim()) return 'Gib deiner Routine einen Namen.';
        return validateSchedule(values.scheduleDays, values.scheduleTime);
    };

    // Für das Backend: leere Strings entfernen Werte, ohne Tage keine Erinnerung.
    const payload = () => {
        const scheduled = values.scheduleDays !== 0;
        return {
            name: values.name.trim(),
            description: values.description.trim(),
            color: values.color || '',
            icon: values.icon || '',
            scheduleDays: values.scheduleDays,
            scheduleTime: scheduled ? values.scheduleTime || '' : '',
            reminderEnabled: scheduled && !!values.scheduleTime && values.reminderEnabled,
            // Leer entfernt die Musik.
            spotifyUri: values.music?.uri ?? '',
            spotifyTitle: values.music?.title ?? '',
        };
    };

    // Erinnerung braucht die Erlaubnis für Benachrichtigungen. Wird sie
    // verweigert, speichern wir trotzdem, nur eben ohne Erinnerung.
    const resolveReminder = async (p) => {
        if (!p.reminderEnabled) return { payload: p, reminderDenied: false };
        const granted = await ensurePermission();
        return granted
            ? { payload: p, reminderDenied: false }
            : { payload: { ...p, reminderEnabled: false }, reminderDenied: true };
    };

    return { values, set, validate, payload, resolveReminder };
};

// collapsible: Beim Anlegen nur Name und Symbol zeigen, der Rest steckt
// hinter "Mehr Optionen". So geht der Start schnell, Details kommen später.
export const RoutineFormFields = ({ form, onSubmitEditing, autoFocus, onChange, collapsible }) => {
    const { values, set } = form;
    const [showMore, setShowMore] = useState(!collapsible);
    const update = (patch) => {
        set(patch);
        onChange?.();
    };
    return (
        <>
            <TextField
                mode="outlined"
                label="Name"
                placeholder="z. B. Morgenroutine"
                value={values.name}
                onChangeText={(name) => update({ name })}
                autoFocus={autoFocus}
                autoCapitalize="sentences"
                returnKeyType="done"
                onSubmitEditing={onSubmitEditing}
                maxLength={100}
                style={styles.input}
            />
            <IconPicker value={values.icon} onChange={(icon) => update({ icon })} icons={ROUTINE_ICONS} suggestFor={values.name} />
            {!showMore && (
                <Button
                    icon="chevron-down"
                    mode="text"
                    onPress={() => setShowMore(true)}
                    style={styles.more}
                    accessibilityLabel="Mehr Optionen zeigen: Beschreibung, Farbe, Zeitplan und Musik"
                >
                    Mehr Optionen (Zeitplan, Musik …)
                </Button>
            )}
            {showMore && (
            <>
            <TextField
                mode="outlined"
                label="Beschreibung (optional)"
                placeholder="Wofür ist diese Routine?"
                value={values.description}
                onChangeText={(description) => update({ description })}
                multiline
                numberOfLines={2}
                maxLength={1000}
                style={styles.input}
            />
            <ColorPicker value={values.color} onChange={(color) => update({ color })} />
            <ScheduleEditor
                days={values.scheduleDays}
                time={values.scheduleTime}
                reminder={values.reminderEnabled}
                onChange={({ days, time, reminder }) =>
                    update({
                        ...(days !== undefined && { scheduleDays: days }),
                        ...(time !== undefined && { scheduleTime: time }),
                        ...(reminder !== undefined && { reminderEnabled: reminder }),
                    })
                }
            />
            <SpotifyPicker
                value={values.music}
                onChange={(music) => update({ music })}
                hint="Läuft automatisch, sobald du die Routine startest."
            />
            </>
            )}
        </>
    );
};

const styles = StyleSheet.create({
    input: {
        marginBottom: 12,
    },
    more: {
        alignSelf: 'flex-start',
        marginBottom: 4,
    },
});
