import { View, FlatList } from 'react-native';
import { Text, Button, Surface, ActivityIndicator, IconButton } from 'react-native-paper';
import { useState, useEffect } from 'react';
import LogoutButton from './LogoutButton';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RoutineItem from './RoutineItem';
import RoutineAdder from './RoutineAdder';
import { useTheme } from '../context/ThemeContext';

const MainScreen = ({ navigation }) => {
    const [routines, setRoutines] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [showRoutineAdder, setShowRoutineAdder] = useState(false);
    const { theme } = useTheme();

    const fetchRoutines = async () => {
        setLoading(true);
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Routine/all`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setRoutines(data);
            } else {
                const errorText = await response.text();
                setError('Error fetching routines: ' + errorText);
            }
        } catch (error) {
            setError('Error fetching routines: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRoutines();
    }, []);

    const refreshRoutines = () => {
        fetchRoutines();
    };

    const renderAddButton = () => (
        <Button
            mode="contained"
            onPress={() => setShowRoutineAdder(true)}
            style={{ marginTop: 12 }}
        >
            + Neue Routine
        </Button>
    );

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <Surface style={{ 
                flexDirection: 'row', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                padding: 20, 
                elevation: 4,
                backgroundColor: theme.colors.surface
            }}>
                <Text variant="headlineMedium" style={{ color: theme.colors.onSurface }}>Meine Routinen</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <IconButton
                        icon="cog"
                        size={24}
                        onPress={() => navigation.navigate('Settings')}
                        iconColor={theme.colors.onSurface}
                    />
                </View>
            </Surface>

            {error && <Text style={{ color: theme.colors.error, margin: 20 }}>{error}</Text>}

            {loading ? (
                <ActivityIndicator size="large" style={{ marginTop: 20 }} />
            ) : (
                <View style={{ flex: 1, padding: 20 }}>
                    <FlatList
                        data={routines}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => (
                            <RoutineItem
                                routine={item}
                                onPress={() => navigation.navigate('Routine', { routineId: item.id, routineName: item.name })}
                            />
                        )}
                        ListFooterComponent={renderAddButton}
                        contentContainerStyle={{ paddingBottom: 20 }}
                    />
                </View>
            )}

            {showRoutineAdder && (
                <RoutineAdder
                    onClose={() => setShowRoutineAdder(false)}
                    onRoutineAdded={refreshRoutines}
                />
            )}
        </View>
    );
};

export default MainScreen;
