import React, { useRef, useState } from 'react';
import { View, ScrollView, StyleSheet, Pressable } from 'react-native';
import { Text, Portal, Dialog, Button, Icon } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import { TEMPLATES, templateMinutes } from '../lib/templates';
import { describeSchedule } from '../lib/schedule';
import { withAlpha } from '../lib/appearance';
import { apiFetch } from '../lib/api';
import { formatMinutes } from './ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialogFrame } from '../lib/layout';

// Vorlagen-Bibliothek: ansehen, übernehmen, danach frei anpassen.
const TemplatesScreen = ({ navigation }) => {
    const { theme } = useTheme();
    // Android zeichnet randlos: Platz für die Navigationsleiste lassen.
    const insets = useSafeAreaInsets();
    const { dialogStyle, bodyStyle } = useDialogFrame();
    const [selected, setSelected] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    // Bricht die Übernahme mittendrin ab (z. B. Netz weg), macht "Erneut
    // übernehmen" dort weiter, statt die Routine ein zweites Mal anzulegen.
    const progressRef = useRef(null);

    const adopt = async (template) => {
        setSaving(true);
        setError(null);
        try {
            const resume = progressRef.current?.key === template.key ? progressRef.current : null;
            const routine = resume ? resume.routine : await apiFetch('/api/v1/Routine', {
                method: 'POST',
                body: {
                    name: template.name,
                    description: template.description,
                    color: template.color,
                    icon: template.icon,
                    scheduleDays: template.scheduleDays ?? 0,
                    scheduleTime: template.scheduleTime ?? '',
                    // Erinnerung schaltet man bewusst selbst ein.
                    reminderEnabled: false,
                },
            });
            progressRef.current = { key: template.key, routine, done: resume ? resume.done : 0 };
            // Nacheinander, damit die Reihenfolge stimmt.
            for (let i = progressRef.current.done; i < template.activities.length; i += 1) {
                const a = template.activities[i];
                await apiFetch('/api/v1/Activity', {
                    method: 'POST',
                    body: {
                        routineId: routine.id,
                        name: a.name,
                        description: a.description ?? '',
                        duration: a.duration,
                        icon: a.icon ?? '',
                        position: i + 1,
                    },
                });
                progressRef.current.done = i + 1;
            }
            progressRef.current = null;
            setSelected(null);
            navigation.replace('Routine', { routineId: routine.id, routineName: routine.name, routine });
        } catch (err) {
            console.error('Error adopting template:', err);
            setError('Die Vorlage konnte nicht übernommen werden. Prüfe deine Verbindung und versuche es erneut.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={[styles.container, { paddingBottom: 40 + insets.bottom }]}>
                <Text variant="bodyLarge" style={[styles.intro, { color: theme.colors.onSurfaceVariant }]}>
                    Such dir einen Startpunkt aus. Danach kannst du jeden Schritt, jede Dauer und den Zeitplan ändern.
                </Text>
                {TEMPLATES.map((t) => (
                    <Pressable
                        key={t.key}
                        onPress={() => { setError(null); setSelected(t); }}
                        accessibilityRole="button"
                        accessibilityLabel={`Vorlage ${t.name}, ${t.activities.length} Schritte, ${formatMinutes(templateMinutes(t))}`}
                        style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
                    >
                        <View style={[styles.icon, { backgroundColor: withAlpha(t.color, 0.15) }]}>
                            <Text style={styles.iconText}>{t.icon}</Text>
                        </View>
                        <View style={styles.cardText}>
                            <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>{t.name}</Text>
                            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={2}>
                                {t.description}
                            </Text>
                            <Text variant="labelMedium" style={[styles.meta, { color: theme.colors.onSurfaceVariant }]}>
                                {t.activities.length} Schritte · {formatMinutes(templateMinutes(t))}
                                {describeSchedule(t) ? ` · ${describeSchedule(t)}` : ''}
                            </Text>
                        </View>
                        <Icon source="chevron-right" size={22} color={theme.colors.outline} />
                    </Pressable>
                ))}
            </ScrollView>

            {selected && (
                <Portal>
                    <Dialog visible onDismiss={saving ? undefined : () => setSelected(null)} style={dialogStyle}>
                        <View style={bodyStyle}>
                            <Dialog.Title>{selected.icon} {selected.name}</Dialog.Title>
                            <Dialog.ScrollArea style={styles.scrollArea}>
                                <ScrollView contentContainerStyle={styles.steps}>
                                    {selected.activities.map((a, i) => (
                                        <View key={i} style={styles.stepRow}>
                                            <Text style={styles.stepIcon}>{a.icon}</Text>
                                            <Text variant="bodyLarge" style={[styles.stepName, { color: theme.colors.onSurface }]}>{a.name}</Text>
                                            <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>{formatMinutes(a.duration)}</Text>
                                        </View>
                                    ))}
                                    {!!error && (
                                        <Text variant="bodyMedium" style={{ color: theme.colors.error, marginTop: 8 }}>{error}</Text>
                                    )}
                                </ScrollView>
                            </Dialog.ScrollArea>
                            <Dialog.Actions>
                                <Button onPress={() => setSelected(null)} disabled={saving}>Abbrechen</Button>
                                <Button mode="contained" onPress={() => adopt(selected)} loading={saving} disabled={saving}>
                                    Übernehmen
                                </Button>
                            </Dialog.Actions>
                        </View>
                    </Dialog>
                </Portal>
            )}
        </>
    );
};

const styles = StyleSheet.create({
    container: {
        padding: 16,
        paddingBottom: 40,
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    intro: {
        marginBottom: 16,
        marginHorizontal: 4,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 14,
        marginBottom: 12,
        gap: 12,
    },
    icon: {
        width: 52,
        height: 52,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconText: {
        fontSize: 26,
    },
    cardText: {
        flex: 1,
    },
    meta: {
        marginTop: 4,
    },
    scrollArea: {
        paddingHorizontal: 0,
        borderTopWidth: 0,
        borderBottomWidth: 0,
    },
    steps: {
        paddingHorizontal: 24,
    },
    stepRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
    },
    stepIcon: {
        fontSize: 20,
        width: 28,
        textAlign: 'center',
    },
    stepName: {
        flex: 1,
    },
});

export default TemplatesScreen;
