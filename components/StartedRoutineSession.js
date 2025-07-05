import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button, Surface, ProgressBar, ActivityIndicator, useTheme } from 'react-native-paper';
import { BackendUrl } from '../constants';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
//implement https://www.npmjs.com/package/react-native-sound

const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
};

const StartedRoutineSession = ({ route, navigation }) => {
    const [sound, setSound] = useState();
    const { routineId, routineName } = route.params || {};
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activities, setActivities] = useState([]);
    const [currentActivityIndex, setCurrentActivityIndex] = useState(0);
    const [remainingTime, setRemainingTime] = useState(0); // Track remaining time
    const [isPaused, setIsPaused] = useState(false); // Add pause state
    const [hasPlayedWarningSound, setHasPlayedWarningSound] = useState(false); // Add this new state
    const [activeSound, setActiveSound] = useState(false);
    const theme = useTheme();

    const playSound = async () => {
        try {
            if (activeSound) return; // Prevent multiple sounds from playing
            
            console.log('Loading Sound...');
            setActiveSound(true);
            const { sound } = await Audio.Sound.createAsync(
                require('../assets/sounds/dark-future-logo-196217.mp3')
            );
            setSound(sound);
            
            console.log('Playing Sound...');
            await sound.playAsync();
            
            // Cleanup sound after it finishes playing
            sound.setOnPlaybackStatusUpdate(async (status) => {
                if (status.didJustFinish) {
                    await sound.unloadAsync();
                    setActiveSound(false);
                }
            });
        } catch (error) {
            console.error('Error playing sound:', error);
            setActiveSound(false);
        }
    };

    // Cleanup sound when component unmounts
    useEffect(() => {
        return () => {
            if (sound) {
                sound.unloadAsync();
            }
        };
    }, [sound]);

    const fetchActivities = async () => {
        if (!routineId) {
            setError('No routine ID provided');
            return;
        }
        
        setLoading(true);
        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }
           
            const response = await fetch(`${BackendUrl}/api/v1/Activity/routine/${routineId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (response.ok) {
                const data = await response.json();
                console.log('Fetched Activities:', data);
                if (Array.isArray(data)) {
                    // Map the response to match the expected format
                    const mappedActivities = data.map(activity => ({
                        activity_id: activity.id,
                        activity_name: activity.name,
                        activity_description: activity.description,
                        duration: activity.duration,
                        position: activity.position
                    }));
                    setActivities(mappedActivities);
                } else {
                    setError('Invalid response format');
                }
            } else {
                const errorText = await response.text();
                setError('Error fetching activities: ' + errorText);
            }
        } catch (error) {
            setError('Error fetching activities: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchActivities();
    }, [routineId]);

    useEffect(() => {
        if (activities.length > 0 && !loading) {
            const currentActivity = activities[currentActivityIndex];
            // Reset warning sound flag when changing activities
            setHasPlayedWarningSound(false);
            
            if (!isPaused && remainingTime === 0) {
                const duration = currentActivity.duration * 60;
                setRemainingTime(duration);
            }
            
            let timer;
            if (!isPaused) {
                timer = setInterval(() => {
                    setRemainingTime(prevTime => {
                        const duration = currentActivity.duration * 60;
                        // Check if we've hit 75% and haven't played the warning sound yet
                        if (!activeSound &&!hasPlayedWarningSound && prevTime <= (duration * 0.5)) {
                            playSound();
                            setHasPlayedWarningSound(true);
                        }
                        
                        if (prevTime <= 1) {
                            clearInterval(timer);
                            playSound();
                            return 0;
                        }
                        return prevTime - 1;
                    });
                }, 1000);  
            }

            return () => clearInterval(timer);
        }
    }, [currentActivityIndex, activities, isPaused, loading, hasPlayedWarningSound]);

    const handleNextActivity = () => {
        if (currentActivityIndex < activities.length - 1) {
            setCurrentActivityIndex(currentActivityIndex + 1);
        } else {
            alert('No more activities available.');
        }
    };

    const handlePauseToggle = () => {
        setIsPaused(!isPaused);
    };

    const handleFinishRoutine = () => {
        // You might want to add confirmation dialog here
        navigation.navigate('Main'); // Or wherever you want to navigate after finishing
    };

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    if (error) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Text variant="headlineMedium" style={{ color: 'red' }}>Error: {error}</Text>
            </View>
        );
    }

    const currentActivity = activities[currentActivityIndex];
    const duration = currentActivity.duration * 60; // Convert minutes to seconds
    const progress = (remainingTime / duration) * 100; // Calculate progress percentage
    const timeLeft = remainingTime;

    const handleSkip = () => {
        // Implement the logic to skip the current activity
    };

    const handleComplete = () => {
        handleFinishRoutine();
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <Surface style={[styles.header, { backgroundColor: theme.colors.surface }]}>
                <Text variant="headlineMedium" style={{ color: theme.colors.onSurface }}>
                    {routineName}
                </Text>
            </Surface>

            {currentActivity && (
                <View style={styles.content}>
                    <Surface style={[styles.activityCard, { backgroundColor: theme.colors.surface }]}>
                        <Text variant="titleLarge" style={[styles.activityName, { color: theme.colors.onSurface }]}>
                            {currentActivity.activity_name}
                        </Text>
                        <Text variant="bodyLarge" style={[styles.activityDescription, { color: theme.colors.onSurfaceVariant }]}>
                            {currentActivity.activity_description}
                        </Text>
                        <View style={styles.progressContainer}>
                            <ProgressBar
                                progress={progress}
                                color={theme.colors.primary}
                                style={styles.progressBar}
                            />
                            <Text variant="bodyMedium" style={[styles.timerText, { color: theme.colors.onSurface }]}>
                                {formatTime(timeLeft)}
                            </Text>
                        </View>
                    </Surface>

                    <View style={styles.buttonContainer}>
                        <Button
                            mode="contained"
                            onPress={handleSkip}
                            style={[styles.button, { backgroundColor: theme.colors.error }]}
                        >
                            Überspringen
                        </Button>
                        <Button
                            mode="contained"
                            onPress={handleComplete}
                            style={[styles.button, { backgroundColor: theme.colors.primary }]}
                        >
                            Abschließen
                        </Button>
                    </View>
                </View>
            )}

            {!currentActivity && (
                <View style={styles.completedContainer}>
                    <Text variant="headlineMedium" style={{ color: theme.colors.onSurface }}>
                        Routine abgeschlossen!
                    </Text>
                    <Button
                        mode="contained"
                        onPress={() => navigation.goBack()}
                        style={[styles.button, { backgroundColor: theme.colors.primary }]}
                    >
                        Zurück zur Routine
                    </Button>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        padding: 20,
        elevation: 4,
    },
    content: {
        flex: 1,
        padding: 20,
    },
    activityCard: {
        padding: 20,
        borderRadius: 12,
        elevation: 4,
    },
    activityName: {
        marginBottom: 8,
    },
    activityDescription: {
        marginBottom: 20,
    },
    progressContainer: {
        marginTop: 20,
    },
    progressBar: {
        height: 8,
        borderRadius: 4,
    },
    timerText: {
        textAlign: 'center',
        marginTop: 8,
    },
    buttonContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
        gap: 10,
    },
    button: {
        flex: 1,
    },
    completedContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
});

export default StartedRoutineSession;