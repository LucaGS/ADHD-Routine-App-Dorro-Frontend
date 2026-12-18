import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { List, IconButton } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';
import { SOUND_OPTIONS, NO_SOUND, soundLabel, playPreview, stopPreview } from '../lib/sounds';

export const previewSound = async (id) => {
    const ok = await playPreview(id);
    if (!ok) Alert.alert('Ton nicht abspielbar', 'Der Ton konnte auf diesem Gerät nicht abgespielt werden.');
};

// Aufklappbare Tonauswahl: Tippen auf einen Ton wählt ihn und spielt ihn
// einmal vor, der Play-Knopf hört nur vor.
// defaultLabel: zeigt zuerst die Option "Standard" (Wert null), z. B. für
// Aktivitäten, die sonst die Einstellung übernehmen.
const SoundPicker = ({ title, icon, value, onChange, open, onToggle, defaultLabel, defaultSoundId, dense }) => {
    const { theme } = useTheme();
    const options = defaultLabel ? [{ id: null, label: defaultLabel }, ...SOUND_OPTIONS] : SOUND_OPTIONS;
    const description = value == null && defaultLabel ? defaultLabel : soundLabel(value);
    return (
        <>
            <List.Item
                title={title}
                description={description}
                titleStyle={{ color: theme.colors.onSurface }}
                descriptionStyle={{ color: theme.colors.onSurfaceVariant }}
                left={icon ? (props) => <List.Icon {...props} icon={icon} /> : undefined}
                right={(props) => <List.Icon {...props} icon={open ? 'chevron-up' : 'chevron-down'} />}
                onPress={onToggle}
                style={dense ? styles.dense : undefined}
                accessibilityState={{ expanded: open }}
                accessibilityHint="Ton auswählen"
            />
            {open && (
                <View accessibilityRole="radiogroup" style={styles.list}>
                    {options.map((option) => {
                        const selected = option.id === value || (option.id == null && value == null);
                        const playId = option.id ?? defaultSoundId;
                        const silent = !playId || playId === NO_SOUND;
                        return (
                            <List.Item
                                key={option.id ?? 'default'}
                                title={option.label}
                                titleStyle={{
                                    color: selected ? theme.colors.primary : theme.colors.onSurface,
                                    fontWeight: selected ? '600' : '400',
                                }}
                                style={styles.option}
                                left={(props) => (
                                    <List.Icon
                                        {...props}
                                        color={selected ? theme.colors.primary : theme.colors.onSurfaceVariant}
                                        icon={selected ? 'radiobox-marked' : 'radiobox-blank'}
                                    />
                                )}
                                right={() =>
                                    silent ? null : (
                                        <IconButton
                                            icon="play-circle-outline"
                                            accessibilityLabel={`${option.label} vorhören`}
                                            onPress={() => previewSound(playId)}
                                            style={styles.previewButton}
                                        />
                                    )
                                }
                                onPress={() => {
                                    onChange(option.id);
                                    if (silent) stopPreview();
                                    else previewSound(playId);
                                }}
                                accessibilityRole="radio"
                                accessibilityState={{ selected }}
                            />
                        );
                    })}
                </View>
            )}
        </>
    );
};

const styles = StyleSheet.create({
    dense: {
        paddingVertical: 2,
    },
    list: {
        paddingBottom: 4,
    },
    option: {
        paddingLeft: 24,
        paddingVertical: 0,
    },
    previewButton: {
        margin: 0,
    },
});

export default SoundPicker;
