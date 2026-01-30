import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, AppState, Image } from 'react-native';
import { Text, Button, Surface, ProgressBar, ActivityIndicator, useTheme } from 'react-native-paper';
import { BackendUrl } from '../constants';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildActivityImagePath } from '../utils/activityImage';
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
    const [activeSound, setActiveSound] = useState(false);
    const activityStartRef = useRef(null);
    const pausedOffsetRef = useRef(0);
    const timerRef = useRef(null);
    const warningPlayedRef = useRef(false);
    const appState = useRef(AppState.currentState);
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

    const clearTimer = () => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
    };

    const computeRemaining = (activity) => {
        if (!activity) return 0;
        const total = (Number(activity.duration) || 0) * 60;
        const start = activityStartRef.current;
        const elapsed = start ? (Date.now() - start) / 1000 : 0;
        const remaining = Math.max(0, total - pausedOffsetRef.current - elapsed);
        return remaining;
    };

    const startUiTimer = (activity) => {
        clearTimer();
        if (!activity || isPaused) return;

        timerRef.current = setInterval(() => {
            const remaining = computeRemaining(activity);
            setRemainingTime(remaining);

            const total = (Number(activity.duration) || 0) * 60;
            if (!warningPlayedRef.current && remaining <= total * 0.5 && !activeSound) {
                playSound();
                warningPlayedRef.current = true;
            }

            if (remaining <= 0) {
                clearTimer();
                handleSkip(true); // auto-advance when time is up
            }
        }, 1000);
    };

    const beginActivityTiming = (activity) => {
        if (!activity) {
            clearTimer();
            setRemainingTime(0);
            return;
        }
        const now = Date.now();
        activityStartRef.current = now;
        pausedOffsetRef.current = 0;
        warningPlayedRef.current = false;

        const remaining = computeRemaining(activity);
        setRemainingTime(remaining);

        if (!isPaused) {
            startUiTimer(activity);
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
                    const mappedActivities = data.map(activity => {
                        const imageName = activity.imageName ?? activity.imgName ?? activity.image_file_name ?? activity.image ?? null;
                        const localImageUri = buildActivityImagePath(imageName);
                        return ({
                            activity_id: activity.id,
                            activity_name: activity.name,
                            activity_description: activity.description,
                            duration: activity.duration,
                            position: activity.position,
                            imageName,
                            localImageUri,
                        });
                    })
                    .sort((a, b) => {
                        const pa = Number.isFinite(a.position) ? a.position : Number.MAX_SAFE_INTEGER;
                        const pb = Number.isFinite(b.position) ? b.position : Number.MAX_SAFE_INTEGER;
                        return pa - pb;
                    });
                    setActivities(mappedActivities);
                    setCurrentActivityIndex(0);
                    if (mappedActivities.length) {
                        setRemainingTime(mappedActivities[0].duration * 60);
                    }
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
        if (loading) return;
        const currentActivity = activities[currentActivityIndex];
        beginActivityTiming(currentActivity);
        return () => clearTimer();
    }, [activities, currentActivityIndex, loading]);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (nextAppState) => {
            const wasActive = appState.current === 'active';
            const nowActive = nextAppState === 'active';

            if (wasActive && /inactive|background/.test(nextAppState)) {
                clearTimer();
            }

            if (!wasActive && nowActive) {
                const activity = activities[currentActivityIndex];
                if (!activity) {
                    appState.current = nextAppState;
                    return;
                }
                const remaining = computeRemaining(activity);
                setRemainingTime(remaining);
                if (remaining <= 0) {
                    handleSkip(true);
                } else if (!isPaused) {
                    startUiTimer(activity);
                }
            }

            appState.current = nextAppState;
        });

        return () => subscription.remove();
    }, [activities, currentActivityIndex, isPaused]);

    function handleNextActivity() {
        warningPlayedRef.current = false;
        setIsPaused(false);
        clearTimer();
        activityStartRef.current = null;
        pausedOffsetRef.current = 0;
        setRemainingTime(0);

        setCurrentActivityIndex((prev) => {
            const next = prev + 1;
            if (next < activities.length) {
                return next;
            }
            return activities.length; // mark finished
        });
    }

    const handlePauseToggle = () => {
        const activity = activities[currentActivityIndex];
        if (!activity) return;

        if (isPaused) {
            const now = Date.now();
            activityStartRef.current = now;
            setIsPaused(false);
            startUiTimer(activity);
        } else {
            const now = Date.now();
            if (activityStartRef.current) {
                const delta = (now - activityStartRef.current) / 1000;
                pausedOffsetRef.current += delta;
            }
            activityStartRef.current = null;
            setIsPaused(true);
            clearTimer();
            setRemainingTime(computeRemaining(activity));
        }
    };

    const handleFinishRoutine = () => {
        clearTimer();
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
    const duration = currentActivity ? currentActivity.duration * 60 : 0; // Convert minutes to seconds
    const progress = duration ? Math.min(1, remainingTime / duration) : 0; // 0..1 for ProgressBar
    const timeLeft = remainingTime;

    function handleSkip(autoAdvance = false) {
        clearTimer();
        handleNextActivity();
    }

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
                        {currentActivity.localImageUri && (
                            <Image
                                source={{ uri: currentActivity.localImageUri }}
                                style={styles.detailImage}
                                resizeMode="cover"
                            />
                        )}
                    </Surface>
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
    detailImage: {
        width: '100%',
        height: 180,
        borderRadius: 12,
        marginTop: 16,
    },
    completedContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
});

export default StartedRoutineSession;
