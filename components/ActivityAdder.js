import React, { useState } from 'react';
import { View, StyleSheet, Image, TouchableOpacity, Alert, Platform } from 'react-native';
import { Text, TextInput, Button, Surface, Portal, Modal, ActivityIndicator as PaperSpinner } from 'react-native-paper';
import { BackendUrl } from '../constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import * as ImagePicker from 'expo-image-picker';
import { saveCameraAssetAsActivityImage } from '../utils/activityImage';

const ActivityAdder = ({ routineId, onClose, onActivityAdded, currentActivityCount}) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [duration, setDuration] = useState('');
    const [imageUri, setImageUri] = useState(null);
    const [imageName, setImageName] = useState(null);
    const [savingPhoto, setSavingPhoto] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const { theme } = useTheme();


    const logPrefix = '[ActivityAdder]';

    const handleSubmit = async () => {
        if (!name.trim()) {
            setError('Name is required');
            return;
        }

        if (!duration.trim() || isNaN(parseInt(duration))) {
            setError('Valid duration is required');
            return;
        }


        setLoading(true);
        setError(null);

        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const payload = {
                routineId: routineId,
                name: name.trim(),
                description: description.trim(),
                duration: parseInt(duration),
                position : currentActivityCount + 1,
                imgName: imageName ?? ''
            };

            const requestUrl = `${BackendUrl}/api/v1/Activity`;
            const redactedToken = token ? `${token.slice(0, 6)}...` : 'none';

            console.log(`${logPrefix} POST request`, {
                url: requestUrl,
                headers: {
                    Authorization: `Bearer ${redactedToken}`,
                    'Content-Type': 'application/json'
                },
                body: payload,
            });

            const response = await fetch(requestUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
        
            const responseHeaders = {};
            response.headers?.forEach?.((value, key) => {
                responseHeaders[key] = value;
            });
            const responseBody = await response.text();

            console.log(`${logPrefix} response`, {
                status: response.status,
                ok: response.ok,
                headers: responseHeaders,
                body: responseBody,
                
            });

            if (response.ok) {
                console.log(`${logPrefix} activity added successfully`, {
                    routineId,
                    name: payload.name,
                    duration: payload.duration,
                    position: payload.position
                });
                onActivityAdded();
                onClose();
            } else {
                console.warn(`${logPrefix} failed to add activity`, {
                    routineId,
                    status: response.status,
                    errorText: responseBody,
                });
                setError('Error adding activity: ' + responseBody);
            }
        } catch (error) {
            console.error(`${logPrefix} error adding activity`, error);
            setError('Error adding activity: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleTakePhoto = async () => {
        if (Platform.OS === 'web') {
            Alert.alert('Nicht verfÃ¼gbar', 'Die Kamera kann im Web nicht genutzt werden.');
            return;
        }

        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (permission.status !== 'granted') {
            Alert.alert('Kamera verweigert', 'Bitte erlaube den Kamerazugriff in den Einstellungen.');
            return;
        }

        const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            quality: 0.85,
        });

        if (result.canceled || !result.assets?.length) {
            return;
        }

        try {
            setSavingPhoto(true);
            const { localUri, fileName } = await saveCameraAssetAsActivityImage(result.assets[0].uri);
            setImageUri(localUri);
            setImageName(fileName);
        } catch (err) {
            console.error(`${logPrefix} error saving photo`, err);
            Alert.alert('Fehler', 'Bild konnte nicht gespeichert werden.');
        } finally {
            setSavingPhoto(false);
        }
    };

    return (
        <Portal>
            <Modal
                visible={true}
                onDismiss={onClose}
                contentContainerStyle={[
                    styles.modal,
                    { backgroundColor: theme.colors.surface }
                ]}
            >
                <Surface style={[styles.container, { backgroundColor: theme.colors.surface }]}>
                    <Text variant="headlineSmall" style={[styles.title, { color: theme.colors.onSurface }]}>
                        Neue Aktivität
                    </Text>

                    {error && (
                        <Text style={[styles.error, { color: theme.colors.error }]}>
                            {error}
                        </Text>
                    )}

                    <TextInput
                        label="Name"
                        value={name}
                        onChangeText={setName}
                        style={styles.input}
                        mode="outlined"
                    />

                    <TextInput
                        label="Beschreibung"
                        value={description}
                        onChangeText={setDescription}
                        style={styles.input}
                        mode="outlined"
                        multiline
                        numberOfLines={3}
                    />

                    <TextInput
                        label="Dauer (Minuten)"
                        value={duration}
                        onChangeText={setDuration}
                        style={styles.input}
                        mode="outlined"
                        keyboardType="numeric"
                    />

                    <View style={[styles.photoRow, { borderColor: theme.colors.outline }]}>
                        <View style={{ flex: 1 }}>
                            <Text variant="labelLarge" style={{ color: theme.colors.onSurface }}>
                                Hintergrundbild
                            </Text>
                            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                                Nimm ein Foto auf und wir speichern es lokal. An das Backend geht nur der Dateiname.
                            </Text>
                            <Button
                                mode="outlined"
                                icon="camera"
                                onPress={handleTakePhoto}
                                style={{ marginTop: 8, alignSelf: 'flex-start' }}
                                disabled={savingPhoto}
                            >
                                Foto aufnehmen
                            </Button>
                            {savingPhoto && (
                                <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center' }}>
                                    <PaperSpinner size="small" style={{ marginRight: 8 }} />
                                    <Text style={{ color: theme.colors.onSurfaceVariant }}>Speichere Foto...</Text>
                                </View>
                            )}
                        </View>
                        <TouchableOpacity
                            onPress={imageUri ? () => { setImageUri(null); setImageName(null); } : handleTakePhoto}
                            style={[styles.preview, { borderColor: theme.colors.outlineVariant }]}
                            disabled={savingPhoto}
                        >
                            {imageUri ? (
                                <Image source={{ uri: imageUri }} style={styles.previewImage} />
                            ) : (
                                <Text style={{ color: theme.colors.onSurfaceVariant }}>Kein Bild</Text>
                            )}
                        </TouchableOpacity>
                    </View>

                    <View style={styles.buttonContainer}>
                        <Button
                            mode="outlined"
                            onPress={onClose}
                            style={styles.button}
                        >
                            Abbrechen
                        </Button>
                        <Button
                            mode="contained"
                            onPress={handleSubmit}
                            loading={loading}
                            style={styles.button}
                        >
                            Hinzufügen
                        </Button>
                    </View>
                </Surface>
            </Modal>
        </Portal>
    );
};

const styles = StyleSheet.create({
    modal: {
        margin: 20,
        borderRadius: 8,
        padding: 20,
    },
    container: {
        padding: 20,
        borderRadius: 8,
    },
    title: {
        marginBottom: 20,
    },
    input: {
        marginBottom: 16,
    },
    photoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
    },
    preview: {
        width: 96,
        height: 96,
        borderWidth: 1,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        marginLeft: 12,
    },
    previewImage: {
        width: '100%',
        height: '100%',
    },
    buttonContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: 20,
    },
    button: {
        marginLeft: 10,
    },
    error: {
        marginBottom: 16,
    },
});

export default ActivityAdder;
