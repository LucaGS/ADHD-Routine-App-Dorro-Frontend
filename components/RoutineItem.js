import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, IconButton, Button, Icon } from 'react-native-paper';
import { ScaleDecorator } from 'react-native-draggable-flatlist';
import { useTheme } from '../context/ThemeContext';
import { describeSchedule } from '../lib/schedule';
import { withAlpha } from '../lib/appearance';
import { formatMinutes } from './ui';

// Große Systemschrift (z. B. auf Samsung) nur begrenzt mitwachsen lassen,
// damit die Zeile kompakt bleibt und der Start-Button sichtbar ist.
const MAX_SCALE = 1.25;

const stepsLabel = (count) => `${count} ${count === 1 ? 'Schritt' : 'Schritte'}`;

// Eine kompakte Zeile = eine Routine. Tippen öffnet sie, der runde Button
// startet sie sofort, der Pfeil klappt Details und Aktionen auf. In der
// eigenen Reihenfolge lässt sich die Zeile per Gedrückthalten verschieben.
const RoutineItem = ({
    routine,
    onPress,
    onStart,
    onEdit,
    onDelete,
    drag,
    isActive,
    canReorder,
    onMoveUp,
    onMoveDown,
    onReorderHint,
}) => {
    const { theme } = useTheme();
    const [expanded, setExpanded] = useState(false);

    const accent = routine.color || theme.colors.primary;
    const schedule = describeSchedule(routine);
    const hasStats = Number.isFinite(routine.activityCount);
    const steps = hasStats ? routine.activityCount : null;
    const minutes = Number(routine.totalDuration) || 0;
    // Ohne Schritte gibt es nichts zu starten: Der Knopf führt dann zum Anlegen.
    const isEmpty = hasStats && steps === 0;

    // Kurzinfo in einer Zeile: Startzeit/Tage und Dauer.
    const summaryParts = [];
    if (schedule) summaryParts.push(schedule);
    if (hasStats && steps > 0) summaryParts.push(formatMinutes(minutes));
    else if (hasStats) summaryParts.push('Noch keine Schritte');
    const summary = summaryParts.join(' · ');

    const onLongPress = canReorder ? drag : onReorderHint;

    return (
        <ScaleDecorator activeScale={1.03}>
            <View
                style={[
                    styles.card,
                    {
                        backgroundColor: isActive ? theme.colors.primaryContainer : theme.colors.surface,
                        borderColor: isActive ? theme.colors.primary : theme.colors.outlineVariant,
                    },
                    isActive && styles.cardActive,
                ]}
            >
                <View style={[styles.stripe, { backgroundColor: routine.color || 'transparent' }]} />
                <View style={styles.row}>
                    <Pressable
                        onPress={onPress}
                        onLongPress={onLongPress}
                        delayLongPress={300}
                        disabled={isActive}
                        android_ripple={{ color: theme.colors.surfaceVariant }}
                        style={styles.main}
                        accessibilityRole="button"
                        accessibilityLabel={`${routine.name} öffnen${summary ? `, ${summary}` : ''}`}
                        accessibilityHint={canReorder
                            ? 'Zeigt die Aktivitäten. Gedrückt halten zum Verschieben.'
                            : 'Zeigt die Aktivitäten dieser Routine'}
                    >
                        <View style={[styles.iconBubble, { backgroundColor: withAlpha(accent, 0.15) ?? theme.colors.primaryContainer }]}>
                            {routine.icon ? (
                                <Text style={styles.iconText} maxFontSizeMultiplier={1}>{routine.icon}</Text>
                            ) : (
                                <Icon source="playlist-check" size={18} color={accent} />
                            )}
                        </View>
                        <View style={styles.text}>
                            <Text
                                variant="titleSmall"
                                style={[styles.name, { color: theme.colors.onSurface }]}
                                numberOfLines={1}
                                maxFontSizeMultiplier={MAX_SCALE}
                            >
                                {routine.name}
                            </Text>
                            {!!summary && (
                                <View style={styles.summaryRow}>
                                    {!!schedule && routine.reminderEnabled && (
                                        <Icon source="bell-ring-outline" size={12} color={theme.colors.onSurfaceVariant} />
                                    )}
                                    <Text
                                        variant="labelSmall"
                                        style={[styles.summary, { color: theme.colors.onSurfaceVariant }]}
                                        numberOfLines={1}
                                        maxFontSizeMultiplier={MAX_SCALE}
                                    >
                                        {summary}
                                    </Text>
                                </View>
                            )}
                        </View>
                    </Pressable>

                    <IconButton
                        icon={expanded ? 'chevron-up' : 'chevron-down'}
                        size={22}
                        onPress={() => setExpanded((v) => !v)}
                        iconColor={theme.colors.onSurfaceVariant}
                        accessibilityLabel={expanded ? `Details zu ${routine.name} zuklappen` : `Details zu ${routine.name} zeigen`}
                        accessibilityState={{ expanded }}
                        style={styles.iconButton}
                    />

                    <IconButton
                        icon={isEmpty ? 'plus' : 'play'}
                        mode="contained"
                        size={20}
                        containerColor={isEmpty ? theme.colors.secondaryContainer : theme.colors.primary}
                        iconColor={isEmpty ? theme.colors.onSecondaryContainer : theme.colors.onPrimary}
                        onPress={onStart}
                        accessibilityLabel={isEmpty ? `Schritte zu ${routine.name} hinzufügen` : `${routine.name} starten`}
                        style={styles.playButton}
                    />
                </View>

                {expanded && (
                    <View style={[styles.details, { borderTopColor: theme.colors.outlineVariant }]}>
                        {!!routine.description && (
                            <Text
                                variant="bodySmall"
                                style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
                                maxFontSizeMultiplier={MAX_SCALE}
                            >
                                {routine.description}
                            </Text>
                        )}
                        <View style={styles.facts}>
                            {hasStats && (
                                <Fact icon="format-list-numbered" theme={theme}>
                                    {stepsLabel(steps)}
                                </Fact>
                            )}
                            {hasStats && steps > 0 && (
                                <Fact icon="timer-outline" theme={theme}>
                                    {formatMinutes(minutes)}
                                </Fact>
                            )}
                            <Fact icon="calendar-blank-outline" theme={theme}>
                                {schedule || 'Kein fester Zeitplan'}
                            </Fact>
                            {!!schedule && (
                                <Fact icon={routine.reminderEnabled ? 'bell-ring-outline' : 'bell-off-outline'} theme={theme}>
                                    {routine.reminderEnabled ? 'Erinnerung an' : 'Keine Erinnerung'}
                                </Fact>
                            )}
                        </View>
                        <View style={styles.actions}>
                            <Button compact icon="pencil-outline" onPress={onEdit} maxFontSizeMultiplier={MAX_SCALE}>
                                Bearbeiten
                            </Button>
                            {canReorder && (
                                <>
                                    <IconButton
                                        icon="arrow-up"
                                        size={20}
                                        disabled={!onMoveUp}
                                        onPress={onMoveUp}
                                        accessibilityLabel={`${routine.name} nach oben schieben`}
                                        style={styles.iconButton}
                                    />
                                    <IconButton
                                        icon="arrow-down"
                                        size={20}
                                        disabled={!onMoveDown}
                                        onPress={onMoveDown}
                                        accessibilityLabel={`${routine.name} nach unten schieben`}
                                        style={styles.iconButton}
                                    />
                                </>
                            )}
                            <View style={styles.flex} />
                            <Button
                                compact
                                icon="trash-can-outline"
                                textColor={theme.colors.error}
                                onPress={onDelete}
                                maxFontSizeMultiplier={MAX_SCALE}
                            >
                                Löschen
                            </Button>
                        </View>
                    </View>
                )}
            </View>
        </ScaleDecorator>
    );
};

const Fact = ({ icon, theme, children }) => (
    <View style={styles.fact}>
        <Icon source={icon} size={14} color={theme.colors.onSurfaceVariant} />
        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }} maxFontSizeMultiplier={MAX_SCALE}>
            {children}
        </Text>
    </View>
);

const styles = StyleSheet.create({
    card: {
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 6,
        overflow: 'hidden',
    },
    cardActive: {
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
    },
    stripe: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 4,
        zIndex: 1,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingRight: 6,
        minHeight: 56,
    },
    main: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 12,
        paddingVertical: 8,
        minHeight: 56,
    },
    iconBubble: {
        width: 34,
        height: 34,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    iconText: {
        fontSize: 18,
    },
    text: {
        flex: 1,
        marginRight: 2,
    },
    name: {
        fontWeight: '600',
    },
    summaryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        marginTop: 1,
    },
    summary: {
        flexShrink: 1,
    },
    iconButton: {
        margin: 0,
        width: 40,
        height: 40,
    },
    playButton: {
        margin: 0,
        marginLeft: 2,
        width: 42,
        height: 42,
        borderRadius: 21,
    },
    details: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 14,
        paddingTop: 8,
        paddingBottom: 4,
    },
    description: {
        marginBottom: 6,
    },
    facts: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: 14,
        rowGap: 4,
    },
    fact: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        marginLeft: -8,
    },
    flex: {
        flex: 1,
    },
});

export default RoutineItem;
