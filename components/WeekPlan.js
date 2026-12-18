import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, Icon, IconButton } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import { WEEKDAYS, addDays, dayKey, isScheduledOn, startOfWeek } from '../lib/schedule';
import { isCompleteRun } from '../lib/achievements';

// Wochenansicht oben auf der Startseite: welcher Tag hat welche Routinen,
// und was davon ist schon erledigt. Antippen eines Tages zeigt dessen Plan.
const WeekPlan = ({ routines, runs, selectedDate, onSelectDate, onStart, onOpen }) => {
    const { theme } = useTheme();
    const today = new Date();
    const todayKey = dayKey(today);
    const weekStart = startOfWeek(today);
    const days = WEEKDAYS.map((d, i) => addDays(weekStart, i));

    const doneByDay = {};
    (runs ?? []).forEach((run) => {
        // Abgebrochene Durchläufe bringen Sterne, haken die Routine aber nicht ab.
        if (!isCompleteRun(run)) return;
        const key = dayKey(new Date(run.finishedAt));
        (doneByDay[key] = doneByDay[key] || new Set()).add(run.routineId);
    });

    const selectedKey = dayKey(selectedDate);
    const planned = routines
        .filter((r) => isScheduledOn(r, selectedDate))
        .sort((a, b) => (a.scheduleTime || '99:99').localeCompare(b.scheduleTime || '99:99'));
    const doneSet = doneByDay[selectedKey] || new Set();
    const plannedDone = planned.filter((r) => doneSet.has(r.id)).length;
    const isToday = selectedKey === todayKey;
    const dayName = isToday ? 'Heute' : WEEKDAYS.find((d) => d.js === selectedDate.getDay()).long;

    return (
        <View style={styles.wrap}>
            <View style={styles.strip}>
                {days.map((date, i) => {
                    const key = dayKey(date);
                    const selected = key === selectedKey;
                    const scheduled = routines.filter((r) => isScheduledOn(r, date));
                    const done = scheduled.filter((r) => doneByDay[key]?.has(r.id)).length;
                    const allDone = scheduled.length > 0 && done === scheduled.length;
                    return (
                        <Pressable
                            key={key}
                            onPress={() => onSelectDate(date)}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            accessibilityLabel={`${WEEKDAYS[i].long}, ${scheduled.length} Routinen geplant, ${done} erledigt`}
                            style={[
                                styles.day,
                                {
                                    backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                                    borderColor: key === todayKey ? theme.colors.primary : theme.colors.outlineVariant,
                                },
                            ]}
                        >
                            <Text
                                variant="labelMedium"
                                maxFontSizeMultiplier={1.2}
                                style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurfaceVariant }}
                            >
                                {WEEKDAYS[i].short}
                            </Text>
                            <Text
                                variant="titleMedium"
                                maxFontSizeMultiplier={1.2}
                                style={{ color: selected ? theme.colors.onPrimary : theme.colors.onSurface }}
                            >
                                {date.getDate()}
                            </Text>
                            <View style={styles.marker}>
                                {allDone ? (
                                    <Icon source="check-circle" size={12} color={selected ? theme.colors.onPrimary : theme.colors.primary} />
                                ) : scheduled.length > 0 ? (
                                    <View
                                        style={[
                                            styles.dot,
                                            { backgroundColor: selected ? theme.colors.onPrimary : theme.colors.outline },
                                        ]}
                                    />
                                ) : null}
                            </View>
                        </Pressable>
                    );
                })}
            </View>

            <Text variant="titleSmall" style={[styles.heading, { color: theme.colors.onSurface }]} maxFontSizeMultiplier={1.25}>
                {dayName}
                {planned.length > 0
                    ? ` · ${plannedDone === planned.length ? 'alles erledigt' : `${plannedDone} von ${planned.length} erledigt`}`
                    : ''}
            </Text>

            {planned.length === 0 ? (
                <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                    Nichts geplant. Routinen ohne Zeitplan startest du unten bei Bedarf.
                </Text>
            ) : (
                planned.map((r) => {
                    const done = doneSet.has(r.id);
                    return (
                        <Pressable
                            key={r.id}
                            onPress={onOpen ? () => onOpen(r) : undefined}
                            android_ripple={{ color: theme.colors.surfaceVariant }}
                            accessibilityRole="button"
                            accessibilityLabel={`${r.name} öffnen${done ? ', erledigt' : ''}`}
                            style={[styles.agendaRow, { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface }]}
                        >
                            <View style={[styles.agendaBar, { backgroundColor: r.color || theme.colors.primary }]} />
                            <Text variant="labelLarge" style={[styles.agendaTime, { color: theme.colors.onSurfaceVariant }]} maxFontSizeMultiplier={1.15}>
                                {r.scheduleTime || '–'}
                            </Text>
                            <Text variant="bodyMedium" numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.agendaName, { color: theme.colors.onSurface }, done && styles.doneText]}>
                                {r.icon ? `${r.icon}  ` : ''}{r.name}
                            </Text>
                            {done ? (
                                <Icon source="check-circle" size={24} color={theme.colors.primary} />
                            ) : (
                                isToday && (
                                    <IconButton
                                        icon="play"
                                        size={20}
                                        mode="contained-tonal"
                                        onPress={() => onStart(r)}
                                        accessibilityLabel={`${r.name} starten`}
                                        style={styles.agendaPlay}
                                    />
                                )
                            )}
                        </Pressable>
                    );
                })
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    wrap: {
        marginBottom: 4,
    },
    strip: {
        flexDirection: 'row',
        gap: 6,
        marginBottom: 10,
    },
    day: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 6,
        borderRadius: 14,
        borderWidth: 1,
        minHeight: 56,
    },
    marker: {
        height: 12,
        marginTop: 2,
        justifyContent: 'center',
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    heading: {
        marginBottom: 6,
        marginLeft: 4,
    },
    agendaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 12,
        marginBottom: 6,
        minHeight: 44,
        paddingRight: 6,
        overflow: 'hidden',
    },
    agendaBar: {
        width: 4,
        alignSelf: 'stretch',
        marginRight: 12,
    },
    agendaTime: {
        width: 48,
        fontVariant: ['tabular-nums'],
    },
    agendaName: {
        flex: 1,
        marginRight: 8,
    },
    doneText: {
        textDecorationLine: 'line-through',
        opacity: 0.7,
    },
    agendaPlay: {
        margin: 0,
    },
});

export default WeekPlan;
