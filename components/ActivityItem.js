import React from 'react';
import { View } from 'react-native';
import { Text, Surface, IconButton } from 'react-native-paper';
import { ScaleDecorator } from 'react-native-draggable-flatlist';
import { useTheme } from '../context/ThemeContext';

const ActivityItem = ({ item, drag, isActive, index }) => {
    const { theme } = useTheme();
    const backendPosition = Number.isFinite(Number(item?.position)) ? Number(item.position) : null;
    const displayPosition = Number.isFinite(index) ? index + 1 : backendPosition ?? '-';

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
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                    <Text variant="titleMedium" style={{ flex: 1, marginRight: 10, color: isActive ? theme.colors.onPrimaryContainer : theme.colors.onSurface }}>{item.activity_name}</Text>
                    <IconButton
                        icon="drag"
                        size={24}
                        iconColor={theme.colors.onSurfaceVariant}
                        onLongPress={drag}
                        disabled={isActive}
                    />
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
            </Surface>
        </ScaleDecorator>
    );
};

export default ActivityItem; 
