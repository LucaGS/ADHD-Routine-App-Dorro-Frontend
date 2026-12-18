import React, { useRef } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Keyboard, TextInput as NativeTextInput } from 'react-native';
import { Text, Button, Icon, Portal, Dialog, HelperText, Chip, TextInput } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';

// Leerer Zustand: sagt, was hier hingehört, und bietet den nächsten Schritt an.
export const EmptyState = ({ icon, title, message, actionLabel, onAction, secondaryLabel, onSecondary }) => {
    const { theme } = useTheme();
    return (
        <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon source={icon} size={36} color={theme.colors.onPrimaryContainer} />
            </View>
            <Text variant="titleLarge" style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
                {title}
            </Text>
            {!!message && (
                <Text variant="bodyLarge" style={[styles.emptyMessage, { color: theme.colors.onSurfaceVariant }]}>
                    {message}
                </Text>
            )}
            {!!actionLabel && (
                <Button mode="contained" icon="plus" onPress={onAction} contentStyle={styles.tall}>
                    {actionLabel}
                </Button>
            )}
            {!!secondaryLabel && (
                <Button mode="text" onPress={onSecondary} contentStyle={styles.tall} style={styles.secondary}>
                    {secondaryLabel}
                </Button>
            )}
        </View>
    );
};

// Fehlermeldung im Layout statt Alert, mit "Erneut versuchen".
export const ErrorBanner = ({ message, onRetry }) => {
    const { theme } = useTheme();
    if (!message) return null;
    return (
        <View
            style={[styles.banner, { backgroundColor: theme.colors.errorContainer }]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
        >
            <Icon source="alert-circle-outline" size={20} color={theme.colors.onErrorContainer} />
            <Text variant="bodyMedium" style={[styles.bannerText, { color: theme.colors.onErrorContainer }]}>
                {message}
            </Text>
            {!!onRetry && (
                <Button compact mode="text" textColor={theme.colors.onErrorContainer} onPress={onRetry}>
                    Erneut versuchen
                </Button>
            )}
        </View>
    );
};

// Textfeld für freien Text. Das native Feld ist ungesteuert (nur defaultValue):
// Bekommt es bei jedem Tastendruck den Wert aus React zurück, kollidiert das
// mit der Wortvorschlag-Logik mancher Tastaturen (z. B. Samsung) und es
// entstehen doppelte Buchstaben und ein springender Cursor. Paper bekommt
// den Wert trotzdem, damit das Label richtig oben steht.
// Nur für Felder ohne Umformatierung verwenden; der Startwert zählt beim Mounten.
export const TextField = ({ value, ...props }) => {
    const initialValue = useRef(value);
    return (
        <TextInput
            {...props}
            value={value}
            render={({ value: _value, defaultValue: _defaultValue, ...inputProps }) => (
                <NativeTextInput {...inputProps} defaultValue={initialValue.current} />
            )}
        />
    );
};

// Ein Formular-Dialog für alle "Neu"/"Bearbeiten"-Abläufe: gleicher Aufbau,
// gleiche Position der Buttons, Abbrechen immer erreichbar.
export const FormDialog = ({
    title,
    children,
    error,
    onDismiss,
    onSubmit,
    submitLabel,
    loading,
    destructiveLabel,
    onDestructive,
    secondarySubmitLabel,
    onSecondarySubmit,
}) => {
    const { theme } = useTheme();
    return (
        <Portal>
            <Dialog visible onDismiss={loading ? undefined : onDismiss} style={styles.dialog}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.dialogBody}
                >
                    <Dialog.Title style={{ color: theme.colors.onSurface }}>{title}</Dialog.Title>
                    <Dialog.ScrollArea style={styles.scrollArea}>
                        {/* Android scrollt sonst bei jedem Neu-Layout zurück zum fokussierten
                            Textfeld. Beim Wischen deshalb Fokus und Tastatur lösen. */}
                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag"
                            onScrollBeginDrag={Keyboard.dismiss}
                            contentContainerStyle={styles.scrollContent}
                        >
                            {children}
                            <HelperText type="error" visible={!!error} style={styles.formError}>
                                {error}
                            </HelperText>
                        </ScrollView>
                    </Dialog.ScrollArea>
                    <Dialog.Actions style={styles.actions}>
                        {!!onDestructive && (
                            <Button
                                onPress={onDestructive}
                                textColor={theme.colors.error}
                                disabled={loading}
                                style={styles.destructive}
                            >
                                {destructiveLabel}
                            </Button>
                        )}
                        <Button onPress={onDismiss} disabled={loading}>
                            Abbrechen
                        </Button>
                        {!!onSecondarySubmit && (
                            <Button mode="outlined" onPress={onSecondarySubmit} disabled={loading}>
                                {secondarySubmitLabel}
                            </Button>
                        )}
                        <Button mode="contained" onPress={onSubmit} loading={loading} disabled={loading}>
                            {submitLabel}
                        </Button>
                    </Dialog.Actions>
                </KeyboardAvoidingView>
            </Dialog>
        </Portal>
    );
};

const DURATION_PRESETS = [1, 2, 5, 10, 15, 30];

// Auswählen statt tippen: Häufige Dauern als Chips, eigenes Feld für den Rest.
// "Ohne Timer" (0) ist für Schritte gedacht, die keine feste Dauer haben.
export const DurationPicker = ({ value, onChange }) => {
    const { theme } = useTheme();
    const numeric = parseInt(value, 10);
    const untimed = numeric === 0;
    return (
        <View style={styles.durationBlock}>
            <Text variant="labelLarge" style={[styles.durationLabel, { color: theme.colors.onSurfaceVariant }]}>
                Dauer
            </Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
                {DURATION_PRESETS.map((m) => (
                    <Chip
                        key={m}
                        selected={numeric === m}
                        showSelectedCheck={false}
                        mode={numeric === m ? 'flat' : 'outlined'}
                        onPress={() => onChange(String(m))}
                        style={[styles.chip, numeric === m && { backgroundColor: theme.colors.primaryContainer }]}
                        textStyle={numeric === m ? { color: theme.colors.onPrimaryContainer } : undefined}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: numeric === m }}
                        accessibilityLabel={`${m} Minuten`}
                    >
                        {m} Min.
                    </Chip>
                ))}
                <Chip
                    selected={untimed}
                    showSelectedCheck={false}
                    mode={untimed ? 'flat' : 'outlined'}
                    icon="timer-off-outline"
                    onPress={() => onChange('0')}
                    style={[styles.chip, untimed && { backgroundColor: theme.colors.primaryContainer }]}
                    textStyle={untimed ? { color: theme.colors.onPrimaryContainer } : undefined}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: untimed }}
                    accessibilityLabel="Ohne Timer"
                >
                    Ohne Timer
                </Chip>
            </View>
            <TextInput
                mode="outlined"
                label="Andere Dauer"
                value={value}
                onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={4}
                right={<TextInput.Affix text="Min." />}
                dense
            />
        </View>
    );
};

export const formatMinutes = (minutes) => {
    const m = Number(minutes) || 0;
    if (m === 0) return 'ohne Timer';
    if (m < 60) return `${m} Min.`;
    const h = Math.floor(m / 60);
    const rest = m % 60;
    return rest ? `${h} Std. ${rest} Min.` : `${h} Std.`;
};

const styles = StyleSheet.create({
    durationBlock: {
        marginBottom: 4,
    },
    durationLabel: {
        marginBottom: 8,
    },
    chips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    chip: {
        minHeight: 36,
    },
    empty: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
        paddingVertical: 48,
    },
    emptyIcon: {
        width: 72,
        height: 72,
        borderRadius: 36,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    emptyTitle: {
        textAlign: 'center',
        marginBottom: 8,
    },
    emptyMessage: {
        textAlign: 'center',
        marginBottom: 24,
    },
    tall: {
        minHeight: 48,
    },
    secondary: {
        marginTop: 8,
    },
    banner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginHorizontal: 16,
        marginTop: 8,
        paddingLeft: 14,
        paddingRight: 4,
        paddingVertical: 6,
        borderRadius: 12,
    },
    bannerText: {
        flex: 1,
    },
    // Ohne flexShrink wächst ein langer Dialog über den Bildschirm hinaus und
    // die Buttons unten verschwinden (v. a. auf kleinen Android-Displays).
    dialog: {
        maxWidth: 520,
        width: '92%',
        alignSelf: 'center',
        flexShrink: 1,
    },
    dialogBody: {
        flexShrink: 1,
    },
    scrollArea: {
        paddingHorizontal: 0,
        borderTopWidth: 0,
        borderBottomWidth: 0,
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingTop: 4,
    },
    formError: {
        paddingHorizontal: 0,
    },
    actions: {
        flexWrap: 'wrap',
    },
    destructive: {
        marginRight: 'auto',
    },
});
