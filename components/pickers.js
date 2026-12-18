import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, Chip, TextInput, Switch, Icon, HelperText } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import { ROUTINE_COLORS } from '../lib/appearance';
import { ALL_ICONS, ICON_CATEGORIES, iconName, searchIcons, suggestIcons } from '../lib/icons';
import { TextField } from './ui';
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

const IconTile = ({ item, selected, onPress, showName }) => {
    const { theme } = useTheme();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={item.name ? `Symbol ${item.name}` : `Symbol ${item.icon}`}
            style={[
                showName ? styles.emojiNamed : styles.emoji,
                {
                    backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surfaceVariant,
                    borderColor: selected ? theme.colors.primary : 'transparent',
                },
            ]}
        >
            <Text style={styles.emojiText}>{item.icon}</Text>
            {showName && !!item.name && (
                <Text
                    variant="labelSmall"
                    numberOfLines={2}
                    style={[styles.emojiName, { color: theme.colors.onSurfaceVariant }]}
                >
                    {item.name}
                </Text>
            )}
        </Pressable>
    );
};

const toEntry = (i) => (typeof i === 'string' ? { icon: i, name: iconName(i), tags: '' } : i);

// Symbolauswahl mit Suche. Ohne Suchbegriff: Vorschläge zum eingegebenen
// Namen (suggestFor), dann die üblichen Symbole; "Alle Symbole" klappt den
// ganzen Katalog nach Themen auf. Mit Suchbegriff: Treffer samt Bezeichnung.
export const IconPicker = ({ value, onChange, icons, label = 'Symbol', suggestFor }) => {
    const { theme } = useTheme();
    const [query, setQuery] = useState('');
    const [searchKey, setSearchKey] = useState(0);
    const [showAll, setShowAll] = useState(false);
    const select = (icon) => onChange(value === icon ? '' : icon);

    const base = useMemo(() => (icons ?? []).map(toEntry), [icons]);
    const suggestions = useMemo(() => suggestIcons(suggestFor, 4), [suggestFor]);
    const results = useMemo(() => (query.trim() ? searchIcons(query).slice(0, 40) : null), [query]);
    const quick = useMemo(() => {
        const suggested = new Set(suggestions.map((e) => e.icon));
        const list = base.filter((e) => !suggested.has(e.icon));
        // Ein gewähltes Symbol, das nicht in der Liste steht, bleibt sichtbar.
        if (value && !suggested.has(value) && !list.some((e) => e.icon === value)) list.unshift(toEntry(value));
        return list;
    }, [suggestions, base, value]);

    const selectedName = value ? iconName(value) : '';
    const clear = () => {
        setQuery('');
        setSearchKey((k) => k + 1);
    };

    return (
        <View style={styles.block}>
            <Label>
                {label}
                {value ? `: ${value}${selectedName ? ` ${selectedName}` : ''}` : ''}
            </Label>
            <TextField
                key={`icon-search-${searchKey}`}
                mode="outlined"
                dense
                label="Symbol suchen"
                placeholder="z. B. Zähne, Wäsche, Hund"
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                returnKeyType="search"
                left={<TextInput.Icon icon="magnify" />}
                right={query ? <TextInput.Icon icon="close" onPress={clear} accessibilityLabel="Suche leeren" /> : null}
                style={styles.search}
            />

            {results ? (
                results.length > 0 ? (
                    <View style={styles.row} accessibilityRole="radiogroup">
                        {results.map((item) => (
                            <IconTile
                                key={item.icon}
                                item={item}
                                showName
                                selected={value === item.icon}
                                onPress={() => select(item.icon)}
                            />
                        ))}
                    </View>
                ) : (
                    <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                        Kein Symbol zu „{query.trim()}“ gefunden. Versuch ein anderes Wort.
                    </Text>
                )
            ) : (
                <>
                    {suggestions.length > 0 && (
                        <>
                            <Text variant="labelMedium" style={[styles.subLabel, styles.firstSubLabel, { color: theme.colors.onSurfaceVariant }]}>
                                Passend zum Namen
                            </Text>
                            <View style={styles.row} accessibilityRole="radiogroup">
                                {suggestions.map((item) => (
                                    <IconTile
                                        key={item.icon}
                                        item={item}
                                        showName
                                        selected={value === item.icon}
                                        onPress={() => select(item.icon)}
                                    />
                                ))}
                            </View>
                            <Text variant="labelMedium" style={[styles.subLabel, { color: theme.colors.onSurfaceVariant }]}>
                                Häufig
                            </Text>
                        </>
                    )}
                    <View style={styles.row} accessibilityRole="radiogroup">
                        {quick.map((item) => (
                            <IconTile
                                key={item.icon}
                                item={item}
                                selected={value === item.icon}
                                onPress={() => select(item.icon)}
                            />
                        ))}
                    </View>
                    <Chip
                        compact
                        mode="outlined"
                        icon={showAll ? 'chevron-up' : 'chevron-down'}
                        onPress={() => setShowAll((v) => !v)}
                        style={styles.showAll}
                    >
                        {showAll ? 'Weniger zeigen' : `Alle ${ALL_ICONS.length} Symbole`}
                    </Chip>
                    {showAll &&
                        ICON_CATEGORIES.map((cat) => (
                            <View key={cat.key}>
                                <Text variant="labelMedium" style={[styles.subLabel, { color: theme.colors.onSurfaceVariant }]}>
                                    {cat.label}
                                </Text>
                                <View style={styles.row} accessibilityRole="radiogroup">
                                    {cat.icons.map((item) => (
                                        <IconTile
                                            key={item.icon}
                                            item={item}
                                            selected={value === item.icon}
                                            onPress={() => select(item.icon)}
                                        />
                                    ))}
                                </View>
                            </View>
                        ))}
                </>
            )}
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
    emojiNamed: {
        width: 76,
        minHeight: 72,
        paddingVertical: 6,
        paddingHorizontal: 4,
        borderRadius: 12,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emojiText: {
        fontSize: 22,
    },
    emojiName: {
        marginTop: 2,
        textAlign: 'center',
    },
    search: {
        marginBottom: 10,
    },
    subLabel: {
        marginTop: 12,
        marginBottom: 6,
    },
    firstSubLabel: {
        marginTop: 0,
    },
    showAll: {
        alignSelf: 'flex-start',
        marginTop: 10,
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
