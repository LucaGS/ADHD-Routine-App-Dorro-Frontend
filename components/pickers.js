import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, Chip, TextInput, Switch, Icon, HelperText } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import { ROUTINE_COLORS } from '../lib/appearance';
import { WEEKDAYS, WORKDAYS, EVERY_DAY, normalizeTimeInput, isValidTime } from '../lib/schedule';

const Label = ({ children }) => {
    const { theme } = useTheme();
    return (
        <Text variant="labelLarge" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
            {children}
        </Text>
    );
};

export const ColorPicker = ({ value, onChange }) => {
    const { theme } = useTheme();
    return (
        <View style={styles.block}>
            <Label>Farbe</Label>
            <View style={styles.row} accessibilityRole="radiogroup">
                {ROUTINE_COLORS.map((c) => {
                    const selected = value === c.value;
                    return (
                        <Pressable
                            key={c.value}
                            onPress={() => onChange(selected ? '' : c.value)}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            accessibilityLabel={c.label}
                            hitSlop={4}
                            style={[
                                styles.swatch,
                                { backgroundColor: c.value, borderColor: selected ? theme.colors.onSurface : 'transparent' },
                            ]}
                        >
                            {selected && <Icon source="check" size={18} color="#FFFFFF" />}
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
};

export const IconPicker = ({ value, onChange, icons, label = 'Symbol' }) => {
    const { theme } = useTheme();
    return (
        <View style={styles.block}>
            <Label>{label}</Label>
            <View style={styles.row} accessibilityRole="radiogroup">
                {icons.map((icon) => {
                    const selected = value === icon;
                    return (
                        <Pressable
                            key={icon}
                            onPress={() => onChange(selected ? '' : icon)}
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            accessibilityLabel={`Symbol ${icon}`}
                            style={[
                                styles.emoji,
                                {
                                    backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surfaceVariant,
                                    borderColor: selected ? theme.colors.primary : 'transparent',
                                },
                            ]}
                        >
                            <Text style={styles.emojiText}>{icon}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
};

// Wann läuft die Routine? Tage antippen, Uhrzeit eintippen, Erinnerung an/aus.
// Ohne Tage ist die Routine "auf Abruf" und erscheint nicht im Wochenplan.
export const ScheduleEditor = ({ days, time, reminder, onChange, timeError }) => {
    const { theme } = useTheme();
    const [timeText, setTimeText] = useState(time ?? '');
    const toggleDay = (bit) => onChange({ days: days ^ bit });
    const preset = (value) => onChange({ days: days === value ? 0 : value });

    return (
        <View style={styles.block}>
            <Label>Zeitplan</Label>
            <View style={styles.row}>
                {WEEKDAYS.map((d) => {
                    const selected = (days & d.bit) !== 0;
                    return (
                        <Pressable
                            key={d.bit}
                            onPress={() => toggleDay(d.bit)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: selected }}
                            accessibilityLabel={d.long}
                            style={[
                                styles.day,
                                {
                                    backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceVariant,
                                },
                            ]}
                        >
                            <Text
                                variant="labelLarge"
                                style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurfaceVariant }}
                            >
                                {d.short}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            <View style={[styles.row, styles.presets]}>
                <Chip compact mode={days === WORKDAYS ? 'flat' : 'outlined'} selected={days === WORKDAYS} showSelectedCheck={false} onPress={() => preset(WORKDAYS)}>
                    Mo–Fr
                </Chip>
                <Chip compact mode={days === EVERY_DAY ? 'flat' : 'outlined'} selected={days === EVERY_DAY} showSelectedCheck={false} onPress={() => preset(EVERY_DAY)}>
                    Täglich
                </Chip>
                <Chip compact mode={days === 0 ? 'flat' : 'outlined'} selected={days === 0} showSelectedCheck={false} onPress={() => onChange({ days: 0 })}>
                    Auf Abruf
                </Chip>
            </View>

            {days !== 0 && (
                <>
                    <TextInput
                        mode="outlined"
                        dense
                        label="Startzeit"
                        placeholder="07:30"
                        value={timeText}
                        keyboardType="number-pad"
                        maxLength={5}
                        onChangeText={(t) => {
                            setTimeText(t);
                            const normalized = isValidTime(t) ? t : normalizeTimeInput(t);
                            onChange({ time: t ? normalized : '' });
                        }}
                        onBlur={() => setTimeText(time ?? '')}
                        left={<TextInput.Icon icon="clock-outline" />}
                        error={!!timeError}
                        style={styles.time}
                    />
                    {!!timeError && <HelperText type="error" style={styles.noPad}>{timeError}</HelperText>}
                    <Pressable
                        onPress={() => onChange({ reminder: !reminder })}
                        style={styles.switchRow}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: !!reminder }}
                    >
                        <Icon source="bell-ring-outline" size={20} color={theme.colors.onSurfaceVariant} />
                        <Text variant="bodyLarge" style={[styles.switchLabel, { color: theme.colors.onSurface }]}>
                            Zur Startzeit erinnern
                        </Text>
                        <Switch value={!!reminder} onValueChange={(v) => onChange({ reminder: v })} />
                    </Pressable>
                </>
            )}
        </View>
    );
};

export const validateSchedule = (days, time) => {
    if (days && time && !isValidTime(time)) return 'Gib die Zeit als HH:MM ein, z. B. 07:30.';
    return null;
};

const styles = StyleSheet.create({
    block: {
        marginBottom: 16,
    },
    label: {
        marginBottom: 8,
    },
    row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    presets: {
        marginTop: 10,
    },
    swatch: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 3,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emoji: {
        width: 44,
        height: 44,
        borderRadius: 12,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emojiText: {
        fontSize: 22,
    },
    day: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    time: {
        marginTop: 12,
        maxWidth: 200,
    },
    noPad: {
        paddingHorizontal: 0,
    },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 8,
        minHeight: 48,
    },
    switchLabel: {
        flex: 1,
    },
});
