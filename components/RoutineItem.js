import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, IconButton, Menu, TouchableRipple } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';

// Eine Zeile = eine Routine. Tippen öffnet sie, der runde Button startet sie
// sofort; Bearbeiten und Löschen liegen im Menü, damit nichts versehentlich
// gelöscht wird und die Zeile ruhig bleibt.
const RoutineItem = ({ routine, onPress, onStart, onEdit, onDelete }) => {
    const { theme } = useTheme();
    const [menuVisible, setMenuVisible] = useState(false);

    const closeThen = (fn) => () => {
        setMenuVisible(false);
        fn?.();
    };

    return (
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
            <TouchableRipple
                onPress={onPress}
                style={styles.pressable}
                borderless
                accessibilityRole="button"
                accessibilityLabel={`${routine.name} öffnen`}
                accessibilityHint="Zeigt die Aktivitäten dieser Routine"
            >
                <View style={styles.row}>
                    <View style={styles.text}>
                        <Text variant="titleMedium" style={{ color: theme.colors.onSurface }} numberOfLines={2}>
                            {routine.name}
                        </Text>
                        {!!routine.description && (
                            <Text
                                variant="bodyMedium"
                                style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
                                numberOfLines={2}
                            >
                                {routine.description}
                            </Text>
                        )}
                    </View>

                    <Menu
                        visible={menuVisible}
                        onDismiss={() => setMenuVisible(false)}
                        anchor={
                            <IconButton
                                icon="dots-horizontal"
                                size={22}
                                onPress={() => setMenuVisible(true)}
                                iconColor={theme.colors.onSurfaceVariant}
                                accessibilityLabel={`Weitere Aktionen für ${routine.name}`}
                                style={styles.iconButton}
                            />
                        }
                    >
                        <Menu.Item leadingIcon="pencil-outline" onPress={closeThen(onEdit)} title="Bearbeiten" />
                        <Menu.Item
                            leadingIcon="trash-can-outline"
                            onPress={closeThen(onDelete)}
                            title="Löschen"
                            titleStyle={{ color: theme.colors.error }}
                        />
                    </Menu>

                    <IconButton
                        icon="play"
                        mode="contained"
                        size={24}
                        containerColor={theme.colors.primary}
                        iconColor={theme.colors.onPrimary}
                        onPress={onStart}
                        accessibilityLabel={`${routine.name} starten`}
                        style={styles.playButton}
                    />
                </View>
            </TouchableRipple>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 12,
        overflow: 'hidden',
    },
    pressable: {
        borderRadius: 16,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 16,
        paddingRight: 8,
        paddingVertical: 14,
        minHeight: 76,
    },
    text: {
        flex: 1,
        marginRight: 4,
    },
    description: {
        marginTop: 2,
    },
    iconButton: {
        margin: 0,
        width: 44,
        height: 44,
    },
    playButton: {
        margin: 0,
        marginLeft: 4,
        width: 48,
        height: 48,
        borderRadius: 24,
    },
});

export default RoutineItem;
