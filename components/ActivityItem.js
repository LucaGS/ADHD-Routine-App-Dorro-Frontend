import React from 'react';
import { View, Image } from 'react-native';
import { Text, Surface, IconButton } from 'react-native-paper';
import { ScaleDecorator } from 'react-native-draggable-flatlist';
import { useTheme } from '../context/ThemeContext';

const ActivityItem = ({ item, drag, isActive, index, onEdit, onDelete }) => {
    const { theme } = useTheme();
    const backendPosition = Number.isFinite(Number(item?.position)) ? Number(item.position) : null;
    const displayPosition = Number.isFinite(index) ? index + 1 : backendPosition ?? '-';
    const backgroundSource = item?.localImageUri ? { uri: item.localImageUri } : null;

    const content = (
        <View style={{ padding: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <Text variant="titleMedium" style={{ flex: 1, marginRight: 10, color: isActive ? theme.colors.onPrimaryContainer : theme.colors.onSurface }}>
                    {item.activity_name}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <IconButton
                        icon="pencil"
                        size={22}
                        onPress={() => onEdit?.(item)}
                        iconColor={theme.colors.primary}
                    />
                    <IconButton
                        icon="delete"
                        size={22}
                        onPress={() => onDelete?.(item)}
                        iconColor={theme.colors.error}
                    />
                    <IconButton
                        icon="drag"
                        size={24}
                        iconColor={theme.colors.onSurfaceVariant}
                        onPressIn={drag}
                        onLongPress={drag}
                        disabled={isActive}
                    />
                </View>
            </View>
            <Text variant="bodyMedium" style={{ marginBottom: 10, color: isActive ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
                {item.activity_description}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="bodySmall" style={{ color: isActive ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
                    Duration: {item.duration}min
                </Text>
                <Text variant="bodySmall" style={{ color: isActive ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant }}>
                    Position: {displayPosition}
                </Text>
            </View>
            {backgroundSource && (
                <Image
                    source={backgroundSource}
                    style={{ width: '100%', height: 140, borderRadius: 8, marginTop: 8 }}
                    resizeMode="cover"
                />
            )}
        </View>
    );

    return (
        <ScaleDecorator>
            <Surface
                style={{
                    padding: 15, 
                    borderRadius: 8,
                    marginBottom: 10,
                    elevation: isActive ? 8 : 2,
                    backgroundColor: isActive ? theme.colors.primaryContainer : theme.colors.surface
                }} 
            >
                {content}
            </Surface>
        </ScaleDecorator>
    );
};

export default ActivityItem; 
