import React, { useCallback, useState } from 'react';
import { View, StyleSheet, SectionList, RefreshControl } from 'react-native';
import { Text, ActivityIndicator, ProgressBar } from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../lib/api';
import { computeStats, computeAchievements, isCompleteRun } from '../lib/achievements';
import { dayKey, formatClockTime, WEEKDAYS } from '../lib/schedule';
import { EmptyState, ErrorBanner } from './ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const StatTile = ({ value, label }) => {
    const { theme } = useTheme();
    return (
        <View style={[styles.tile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
            <Text variant="headlineMedium" style={[styles.tileValue, { color: theme.colors.onSurface }]}>{value}</Text>
            <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>{label}</Text>
        </View>
    );
};

const dayTitle = (key) => {
    const today = dayKey(new Date());
    const yesterday = dayKey(new Date(Date.now() - 24 * 3600 * 1000));
    if (key === today) return 'Heute';
    if (key === yesterday) return 'Gestern';
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const weekday = WEEKDAYS.find((w) => w.js === date.getDay()).long;
    return `${weekday}, ${d}.${m}.${y}`;
};

const minutes = (sec) => Math.max(0, Math.round((sec || 0) / 60));

// Verlauf: Serien, Zahlen, Erfolge und alle Durchläufe nach Tagen.
const HistoryScreen = () => {
    const { theme } = useTheme();
    // Android zeichnet randlos: Platz für die Navigationsleiste lassen.
    const insets = useSafeAreaInsets();
    const [runs, setRuns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const load = useCallback(async () => {
        try {
            const data = await apiFetch('/api/v1/RoutineRun/all?days=400');
            setRuns(Array.isArray(data) ? data : []);
            setError(null);
        } catch (err) {
            console.error('Error loading history:', err);
            setError('Dein Verlauf konnte nicht geladen werden.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    const stats = computeStats(runs);
    const achievements = computeAchievements(runs, stats);
    const unlocked = achievements.filter((a) => a.done).length;

    const groups = {};
    runs.forEach((r) => {
        const key = dayKey(new Date(r.finishedAt));
        (groups[key] = groups[key] || []).push(r);
    });
    const sections = Object.keys(groups)
        .sort()
        .reverse()
        .slice(0, 60)
        .map((key) => ({ title: dayTitle(key), data: groups[key] }));

    const header = (
        <View>
            <ErrorBanner message={error} onRetry={load} />
            <View style={styles.tiles}>
                <StatTile value={`${stats.daysThisWeek}/7`} label="Tage diese Woche" />
                <StatTile value={`${stats.runsThisWeek}`} label="in 7 Tagen" />
                <StatTile value={`${stats.stepsDone}`} label="Schritte" />
            </View>
            {stats.bestWeek > 0 && (
                <Text variant="bodyMedium" style={[styles.note, { color: theme.colors.onSurfaceVariant }]}>
                    {stats.daysThisWeek === 0
                        ? 'Neue Woche, neuer Anfang. Jeder Tag zählt, Pausen sind erlaubt.'
                        : `Deine beste Woche: ${stats.bestWeek} ${stats.bestWeek === 1 ? 'Tag' : 'Tage'}. Pausentage sind erlaubt.`}
                </Text>
            )}

            <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>
                Erfolge · {unlocked} von {achievements.length}
            </Text>
            <View style={styles.achievements}>
                {achievements.map((a) => (
                    <View
                        key={a.key}
                        accessible
                        accessibilityLabel={`${a.title}: ${a.description} ${a.done ? 'Freigeschaltet.' : `${a.value} von ${a.target}.`}`}
                        style={[
                            styles.achievement,
                            {
                                backgroundColor: a.done ? theme.colors.primaryContainer : theme.colors.surface,
                                borderColor: a.done ? theme.colors.primary : theme.colors.outlineVariant,
                            },
                        ]}
                    >
                        <Text style={[styles.achievementIcon, !a.done && styles.locked]}>{a.icon}</Text>
                        <Text
                            variant="labelLarge"
                            numberOfLines={2}
                            style={[styles.centerText, { color: a.done ? theme.colors.onPrimaryContainer : theme.colors.onSurface }]}
                        >
                            {a.title}
                        </Text>
                        {!a.done && (
                            <>
                                <ProgressBar progress={a.progress} color={theme.colors.primary} style={styles.achievementBar} />
                                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                                    {a.value}/{a.target}
                                </Text>
                            </>
                        )}
                    </View>
                ))}
            </View>

            {sections.length > 0 && (
                <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>
                    Verlauf
                </Text>
            )}
        </View>
    );

    return (
        <SectionList
            style={{ backgroundColor: theme.colors.background }}
            contentContainerStyle={[styles.container, { paddingBottom: 40 + insets.bottom }]}
            sections={sections}
            keyExtractor={(item) => String(item.id)}
            ListHeaderComponent={header}
            stickySectionHeadersEnabled={false}
            renderSectionHeader={({ section }) => (
                <Text variant="labelLarge" style={[styles.dayHeader, { color: theme.colors.onSurfaceVariant }]}>
                    {section.title}
                </Text>
            )}
            renderItem={({ item }) => {
                const planned = minutes(item.plannedSeconds);
                const actual = minutes(item.actualSeconds);
                return (
                    <View style={[styles.run, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
                        <View style={[styles.runBar, { backgroundColor: item.routineColor || theme.colors.primary }]} />
                        <View style={styles.runText}>
                            <Text variant="titleSmall" style={{ color: theme.colors.onSurface }} numberOfLines={1}>
                                {item.routineIcon ? `${item.routineIcon}  ` : ''}{item.routineName}
                            </Text>
                            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                                {formatClockTime(new Date(item.finishedAt))} · {item.stepsDone}/{item.stepsTotal} Schritte
                                {item.stepsSkipped ? ` · ${item.stepsSkipped} übersprungen` : ''}
                                {isCompleteRun(item) ? '' : ' · vorzeitig beendet'}
                            </Text>
                        </View>
                        <Text
                            variant="labelLarge"
                            style={{ color: actual <= planned ? theme.colors.primary : theme.colors.onSurfaceVariant }}
                            accessibilityLabel={`${actual} von geplant ${planned} Minuten`}
                        >
                            {actual}/{planned} Min.
                        </Text>
                    </View>
                );
            }}
            ListEmptyComponent={
                !error && (
                    <EmptyState
                        icon="chart-timeline-variant"
                        title="Noch kein Verlauf"
                        message="Sobald du eine Routine bis zum Ende durchläufst, erscheint sie hier."
                    />
                )
            }
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => { setRefreshing(true); load(); }}
                    colors={[theme.colors.primary]}
                    tintColor={theme.colors.primary}
                />
            }
        />
    );
};

const styles = StyleSheet.create({
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    centerText: {
        textAlign: 'center',
    },
    container: {
        padding: 16,
        paddingBottom: 40,
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    tiles: {
        flexDirection: 'row',
        gap: 10,
    },
    tile: {
        flex: 1,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        paddingVertical: 14,
        alignItems: 'center',
    },
    tileValue: {
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    note: {
        marginTop: 10,
        marginHorizontal: 4,
    },
    sectionTitle: {
        marginTop: 24,
        marginBottom: 10,
        marginLeft: 4,
    },
    achievements: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    achievement: {
        width: '31%',
        flexGrow: 1,
        minWidth: 96,
        borderRadius: 14,
        borderWidth: 1,
        padding: 10,
        alignItems: 'center',
        gap: 4,
    },
    achievementIcon: {
        fontSize: 28,
    },
    locked: {
        opacity: 0.35,
    },
    achievementBar: {
        height: 4,
        borderRadius: 2,
        width: 64,
        marginTop: 2,
    },
    dayHeader: {
        marginTop: 12,
        marginBottom: 6,
        marginLeft: 4,
    },
    run: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 8,
        paddingRight: 12,
        minHeight: 56,
        overflow: 'hidden',
    },
    runBar: {
        width: 4,
        alignSelf: 'stretch',
        marginRight: 12,
    },
    runText: {
        flex: 1,
        marginRight: 8,
        paddingVertical: 8,
    },
});

export default HistoryScreen;
