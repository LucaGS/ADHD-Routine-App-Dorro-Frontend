import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text, Surface, IconButton } from 'react-native-paper';
import { useTheme } from '../context/ThemeContext';

const RoutineItem = ({ routine, onPress, onEdit, onDelete }) => {
    const { theme } = useTheme();

    return (
        <TouchableOpacity onPress={onPress}>
            <Surface style={{
                marginVertical: 8,
                padding: 16,
                borderRadius: 12,
                elevation: 3,
                backgroundColor: theme.colors.surface
            }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                        <Text variant="titleMedium" style={{ color: theme.colors.onSurface }}>
                            {routine.name}
                        </Text>
                        {!!routine.description && (
                            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                                {routine.description}
                            </Text>
                        )}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <IconButton
                            icon="pencil"
                            size={22}
                            onPress={onEdit}
                            iconColor={theme.colors.primary}
                        />
                        <IconButton
                            icon="delete"
                            size={22}
                            onPress={onDelete}
                            iconColor={theme.colors.error}
                        />
                        <IconButton
                            icon="chevron-right"
                            size={24}
                            iconColor={theme.colors.onSurfaceVariant}
                        />
                    </View>
                </View>
            </Surface>
        </TouchableOpacity>
    );
};

export default RoutineItem;
