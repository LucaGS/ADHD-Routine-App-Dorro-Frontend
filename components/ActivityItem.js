import React, { useState } from 'react';
import { View, StyleSheet, Pressable, Image } from 'react-native';
import { Text, IconButton, Menu, Icon } from 'react-native-paper';
import { ScaleDecorator } from 'react-native-draggable-flatlist';
import { useTheme } from '../context/ThemeContext';
import { formatMinutes } from './ui';

const ActivityItem = ({ item, drag, isActive, index, onEdit, onDelete }) => {
    const { theme } = useTheme();
    const [menuVisible, setMenuVisible] = useState(false);
    const step = Number.isFinite(index) ? index + 1 : item.position;

    const closeThen = (fn) => () => {
        setMenuVisible(false);
        fn?.(item);
    };

    return (
        <ScaleDecorator>
            <Pressable
                onPress={() => onEdit?.(item)}
                onLongPress={drag}
                disabled={isActive}
                accessibilityRole="button"
                accessibilityLabel={`Schritt ${step}: ${item.activity_name}, ${formatMinutes(item.duration)}`}
                accessibilityHint="Tippen zum Bearbeiten, gedrückt halten zum Verschieben"
                style={[
                    styles.card,
                    {
                        backgroundColor: isActive ? theme.colors.primaryContainer : theme.colors.surface,
                        borderColor: isActive ? theme.colors.primary : theme.colors.outlineVariant,
                    },
                    isActive && styles.cardActive,
                ]}
            >
                <Pressable
                    style={styles.handle}
                    onPressIn={drag}
                    disabled={isActive}
                    hitSlop={8}
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                >
                    <Icon source="drag-vertical" size={22} color={theme.colors.outline} />
                </Pressable>

                <View style={[styles.step, { backgroundColor: theme.colors.secondaryContainer }]}>
                    {item.activity_icon ? (
                        <Text style={styles.stepIcon}>{item.activity_icon}</Text>
                    ) : (
                        <Text variant="labelLarge" style={{ color: theme.colors.onSecondaryContainer }}>
                            {step}
                        </Text>
                    )}
                </View>

                {!!item.localImageUri && (
                    <Image source={{ uri: item.localImageUri }} style={styles.thumb} accessible={false} />
                )}

                <View style={styles.text}>
                    <Text variant="titleMedium" style={{ color: theme.colors.onSurface }} numberOfLines={2}>
                        {item.activity_name}
                    </Text>
                    {!!item.activity_description && (
                        <Text
                            variant="bodyMedium"
                            style={{ color: theme.colors.onSurfaceVariant }}
                            numberOfLines={2}
                        >
                            {item.activity_description}
                        </Text>
                    )}
                    {!!item.spotifyUri && (
                        <View style={styles.music} accessible accessibilityLabel={`Musik: ${item.spotifyTitle ?? 'Spotify'}`}>
                            <Icon source="spotify" size={14} color="#1DB954" />
                            <Text variant="bodySmall" numberOfLines={1} style={[styles.musicText, { color: theme.colors.onSurfaceVariant }]}>
                                {item.spotifyTitle ?? 'Spotify'}
                            </Text>
                        </View>
                    )}
                </View>

                <Text variant="labelLarge" style={[styles.duration, { color: theme.colors.onSurfaceVariant }]}>
                    {formatMinutes(item.duration)}
                </Text>

                <Menu
                    visible={menuVisible}
                    onDismiss={() => setMenuVisible(false)}
                    anchor={
                        <IconButton
                            icon="dots-horizontal"
                            size={22}
                            onPress={() => setMenuVisible(true)}
                            iconColor={theme.colors.onSurfaceVariant}
                            accessibilityLabel={`Weitere Aktionen für ${item.activity_name}`}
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
            </Pressable>
        </ScaleDecorator>
    );
};

const styles = StyleSheet.create({
    music: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 2,
    },
    musicText: {
        flexShrink: 1,
    },
    stepIcon: {
        fontSize: 18,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 64,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 8,
        paddingRight: 4,
    },
    cardActive: {
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
    },
    handle: {
        width: 36,
        alignSelf: 'stretch',
        alignItems: 'center',
        justifyContent: 'center',
    },
    step: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    thumb: {
        width: 44,
        height: 44,
        borderRadius: 8,
        marginRight: 12,
    },
    text: {
        flex: 1,
        paddingVertical: 12,
    },
    duration: {
        marginLeft: 8,
        fontVariant: ['tabular-nums'],
    },
    iconButton: {
        margin: 0,
        width: 44,
        height: 44,
    },
});

export default ActivityItem;
