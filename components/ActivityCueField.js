import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import SoundPicker from './SoundPicker';
import {
    DEFAULT_CUE_PERCENT, MIN_CUE_PERCENT, MAX_CUE_PERCENT, loadSoundSettings, soundLabel, stopPreview,
} from '../lib/sounds';

const STEP = 5;
const MARKER = 30;

const clampPct = (pct) => Math.min(MAX_CUE_PERCENT, Math.max(MIN_CUE_PERCENT, Math.round(pct / STEP) * STEP));

const formatClock = (totalSeconds) => {
    const s = Math.max(0, Math.round(totalSeconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Zeitleiste einer Aktivität: Den Halbzeit-Ton zieht man an die Stelle, an
// der er kommen soll (Standard 75 %). Darunter die Töne für diese Aktivität.
// value: { cuePercent, cueSound, endSound } (null = Standard)
const ActivityCueField = ({ durationMinutes, value, onChange }) => {
    const { theme } = useTheme();
    const pct = value.cuePercent ?? DEFAULT_CUE_PERCENT;
    const [width, setWidth] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [openPicker, setOpenPicker] = useState(null);
    const [defaults, setDefaults] = useState({ halfway: null, end: null });

    useEffect(() => {
        loadSoundSettings().then((s) => setDefaults({ halfway: s.halfway, end: s.end })).catch(() => {});
        return () => {
            stopPreview();
        };
    }, []);

    // Aktuelle Werte für die Gesten, ohne den PanResponder neu zu bauen.
    const live = useRef({ width, pct, value, onChange });
    live.current = { width, pct, value, onChange };
    const startPct = useRef(pct);

    const setPct = (next) => {
        const { value: v, onChange: change, pct: current } = live.current;
        const clamped = clampPct(next);
        if (clamped !== current) change({ ...v, cuePercent: clamped });
    };

    const pan = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: () => true,
                // Beim Ziehen nicht den Dialog scrollen lassen.
                onPanResponderTerminationRequest: () => false,
                onPanResponderGrant: (evt) => {
                    const w = live.current.width;
                    if (!w) return;
                    startPct.current = (evt.nativeEvent.locationX / w) * 100;
                    setDragging(true);
                    setPct(startPct.current);
                },
                onPanResponderMove: (_evt, gesture) => {
                    const w = live.current.width;
                    if (!w) return;
                    setPct(startPct.current + (gesture.dx / w) * 100);
                },
                onPanResponderRelease: () => setDragging(false),
                onPanResponderTerminate: () => setDragging(false),
            }),
        []
    );

    const totalSeconds = (Number(durationMinutes) || 0) * 60;
    const cueSeconds = (totalSeconds * pct) / 100;
    const markerX = (width * pct) / 100;
    const togglePicker = (which) => {
        stopPreview();
        setOpenPicker((cur) => (cur === which ? null : which));
    };

    if (!totalSeconds) {
        return (
            <View style={styles.block}>
                <Text variant="labelLarge" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
                    Töne
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Ohne Zeitlimit gibt es keinen Halbzeit- oder End-Ton.
                </Text>
            </View>
        );
    }

    return (
        <View style={styles.block}>
            <View style={styles.headerRow}>
                <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                    Halbzeit-Ton
                </Text>
                <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                    bei {pct} % · nach {formatClock(cueSeconds)}
                </Text>
            </View>

            <View
                style={styles.timeline}
                onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="Zeitpunkt des Halbzeit-Tons"
                accessibilityValue={{ text: `${pct} Prozent, nach ${formatClock(cueSeconds)} Minuten` }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(e) => setPct(pct + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP))}
                {...pan.panHandlers}
            >
                <View pointerEvents="none" style={[styles.track, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <View style={[styles.fill, { width: markerX, backgroundColor: theme.colors.primaryContainer }]} />
                    {[25, 50, 75].map((t) => (
                        <View
                            key={t}
                            style={[styles.tick, { left: (width * t) / 100 - 1, backgroundColor: theme.colors.outline }]}
                        />
                    ))}
                </View>
                {width > 0 && (
                    <View
                        pointerEvents="none"
                        style={[
                            styles.marker,
                            {
                                left: markerX - MARKER / 2,
                                backgroundColor: theme.colors.primary,
                                borderColor: theme.colors.surface,
                                transform: [{ scale: dragging ? 1.15 : 1 }],
                            },
                        ]}
                    >
                        <Icon source="bell-ring" size={16} color={theme.colors.onPrimary} />
                    </View>
                )}
            </View>
            <View style={styles.scaleRow} pointerEvents="none">
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>Start</Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Ende · {formatClock(totalSeconds)}
                </Text>
            </View>
            {pct !== DEFAULT_CUE_PERCENT && (
                <Text
                    variant="labelMedium"
                    onPress={() => onChange({ ...value, cuePercent: DEFAULT_CUE_PERCENT })}
                    style={[styles.reset, { color: theme.colors.primary }]}
                    accessibilityRole="button"
                >
                    Zurück auf {DEFAULT_CUE_PERCENT} %
                </Text>
            )}

            <View style={[styles.pickers, { borderColor: theme.colors.outlineVariant }]}>
                <SoundPicker
                    title="Ton zur Halbzeit"
                    value={value.cueSound}
                    onChange={(id) => onChange({ ...value, cueSound: id })}
                    open={openPicker === 'halfway'}
                    onToggle={() => togglePicker('halfway')}
                    defaultLabel={`Standard (${soundLabel(defaults.halfway)})`}
                    defaultSoundId={defaults.halfway}
                    dense
                />
                <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />
                <SoundPicker
                    title="Ton am Ende"
                    value={value.endSound}
                    onChange={(id) => onChange({ ...value, endSound: id })}
                    open={openPicker === 'end'}
                    onToggle={() => togglePicker('end')}
                    defaultLabel={`Standard (${soundLabel(defaults.end)})`}
                    defaultSoundId={defaults.end}
                    dense
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    block: {
        marginTop: 4,
        marginBottom: 12,
    },
    label: {
        marginBottom: 6,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 4,
    },
    timeline: {
        height: 44,
        justifyContent: 'center',
        marginHorizontal: MARKER / 2,
    },
    track: {
        height: 10,
        borderRadius: 5,
        overflow: 'hidden',
    },
    fill: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
    },
    tick: {
        position: 'absolute',
        top: 2,
        bottom: 2,
        width: 2,
        opacity: 0.5,
    },
    marker: {
        position: 'absolute',
        top: (44 - MARKER) / 2,
        width: MARKER,
        height: MARKER,
        borderRadius: MARKER / 2,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scaleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    reset: {
        alignSelf: 'flex-start',
        paddingVertical: 6,
    },
    pickers: {
        marginTop: 8,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 12,
        overflow: 'hidden',
    },
    divider: {
        height: StyleSheet.hairlineWidth,
    },
});

export default ActivityCueField;
