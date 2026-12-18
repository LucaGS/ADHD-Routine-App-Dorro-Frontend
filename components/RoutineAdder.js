import React, { useState } from 'react';
import { FormDialog } from './ui';
import { apiFetch } from '../lib/api';
import { useRoutineForm, RoutineFormFields } from './RoutineForm';

const RoutineAdder = ({ onClose, onRoutineAdded }) => {
    const form = useRoutineForm(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async () => {
        const validationError = form.validate();
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const { payload, reminderDenied } = await form.resolveReminder(form.payload());
            const created = await apiFetch('/api/v1/Routine', { method: 'POST', body: payload });
            onRoutineAdded?.({ ...payload, ...(created ?? {}) }, { reminderDenied });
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
            submitLabel="Weiter"
            loading={loading}
        >
            <RoutineFormFields form={form} collapsible autoFocus onSubmitEditing={handleSubmit} onChange={() => setError(null)} />
        </FormDialog>
    );
};

export default RoutineAdder;
