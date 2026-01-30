import React, { useState } from 'react';
import { View, StyleSheet, Alert, Image, TouchableOpacity, Platform } from 'react-native';
import { Text, TextInput, Button, Surface, Portal, Modal, ActivityIndicator as PaperSpinner } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import { useTheme } from '../context/ThemeContext';
import * as ImagePicker from 'expo-image-picker';
import { saveCameraAssetAsActivityImage, buildActivityImagePath } from '../utils/activityImage';

const ActivityEditor = ({ activity, onClose, onActivityUpdated, onActivityDeleted }) => {
    const [name, setName] = useState(activity?.activity_name ?? '');
    const [description, setDescription] = useState(activity?.activity_description ?? '');
    const [duration, setDuration] = useState(String(activity?.duration ?? ''));
    const initialFileName = activity?.imageName ?? activity?.imgName ?? activity?.imageFileName ?? activity?.image_file_name ?? null;
    const [imageName, setImageName] = useState(initialFileName);
    const [imageUri, setImageUri] = useState(buildActivityImagePath(initialFileName));
    const [savingPhoto, setSavingPhoto] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const { theme } = useTheme();

    const handleSave = async () => {
        if (!name.trim()) {
            setError('Name wird benoetigt');
            return;
        }

        if (!duration.trim() || isNaN(parseInt(duration, 10))) {
            setError('Gueltige Dauer wird benoetigt');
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
                id: activity.id,
                name: name.trim(),
                description: description.trim(),
                duration: parseInt(duration, 10),
                position: activity.position ?? 1,
                imgName: imageName ?? ''
            };
            
            const response = await fetch(`${BackendUrl}/api/v1/Activity/Update`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Failed to update activity');
            }

            onActivityUpdated?.({
                ...activity,
                activity_name: payload.name,
                activity_description: payload.description,
                duration: payload.duration,
                position: payload.position,
                imageName: payload.imgName,
                localImageUri: buildActivityImagePath(payload.imgName)
            });
        } catch (err) {
            setError('Error updating activity: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const confirmDelete = () => {
        Alert.alert(
            'Aktivitaet loeschen',
            `"${activity?.activity_name}" entfernen?`,
            [
                { text: 'Abbrechen', style: 'cancel' },
                { text: 'Loeschen', style: 'destructive', onPress: handleDelete }
            ]
        );
    };

    const handleDelete = async () => {
        setLoading(true);
        setError(null);

        try {
            const token = await AsyncStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${BackendUrl}/api/v1/Activity/Delete`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(activity.id)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Failed to delete activity');
            }

            onActivityDeleted?.(activity.id);
        } catch (err) {
            setError('Error deleting activity: ' + err.message);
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
            console.error('[ActivityEditor] error saving photo', err);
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
                        Aktivitaet bearbeiten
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
                                Foto wird lokal gespeichert; ans Backend geht nur der Dateiname.
                            </Text>
                            <Button
                                mode="outlined"
                                icon="camera"
                                onPress={handleTakePhoto}
                                style={{ marginTop: 8, alignSelf: 'flex-start' }}
                                disabled={savingPhoto}
                            >
                                Neues Foto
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
                            disabled={loading}
                        >
                            Abbrechen
                        </Button>
                        <Button
                            mode="contained-tonal"
                            onPress={confirmDelete}
                            style={styles.button}
                            disabled={loading}
                        >
                            Loeschen
                        </Button>
                        <Button
                            mode="contained"
                            onPress={handleSave}
                            loading={loading}
                            style={styles.button}
                        >
                            Speichern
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

export default ActivityEditor;
