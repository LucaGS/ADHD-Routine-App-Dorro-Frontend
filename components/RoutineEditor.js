import React, { useState } from 'react';
import { FormDialog } from './ui';
import { apiFetch } from '../lib/api';
import { useRoutineForm, RoutineFormFields } from './RoutineForm';

// Löschen fragt der aufrufende Screen nach (onDeleteRequest), damit es in der
// ganzen App nur einen Lösch-Ablauf mit Bestätigung gibt.
const RoutineEditor = ({ routine, onClose, onRoutineUpdated, onDeleteRequest }) => {
    const form = useRoutineForm(routine);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSave = async () => {
        const validationError = form.validate();
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const { payload, reminderDenied } = await form.resolveReminder(form.payload());
            await apiFetch('/api/v1/Routine/Update', { method: 'PUT', body: { id: routine.id, ...payload } });
            onRoutineUpdated?.(
                {
                    ...routine,
                    ...payload,
                    color: payload.color || null,
                    icon: payload.icon || null,
                    scheduleTime: payload.scheduleTime || null,
                    spotifyUri: payload.spotifyUri || null,
                    spotifyTitle: payload.spotifyUri ? payload.spotifyTitle : null,
                },
                { reminderDenied }
            );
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
            <RoutineFormFields form={form} onSubmitEditing={handleSave} onChange={() => setError(null)} />
        </FormDialog>
    );
};

export default RoutineEditor;
