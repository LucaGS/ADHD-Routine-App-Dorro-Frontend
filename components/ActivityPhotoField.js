import React, { useState } from 'react';
import { View, StyleSheet, Image, Alert, Platform } from 'react-native';
import { Text, Button, Icon, ActivityIndicator } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../context/ThemeContext';
import { saveCameraAssetAsActivityImage } from '../utils/activityImage';

// Foto für eine Aktivität. Das Bild bleibt auf dem Gerät, ans Backend geht nur
// der Dateiname. value = { uri, name } oder null.
const ActivityPhotoField = ({ value, onChange }) => {
    const { theme } = useTheme();
    const [saving, setSaving] = useState(false);

    const savePickedAsset = async (asset) => {
        try {
            setSaving(true);
            const { localUri, fileName } = await saveCameraAssetAsActivityImage(asset.uri, asset.mimeType ?? asset.fileName);
            onChange({ uri: localUri, name: fileName });
        } catch (err) {
            console.error('[ActivityPhotoField] error saving photo', err);
            Alert.alert('Foto nicht gespeichert', 'Das Foto konnte nicht gespeichert werden. Versuche es erneut.');
        } finally {
            setSaving(false);
        }
    };

    const takePhoto = async () => {
        if (Platform.OS === 'web') {
            Alert.alert('Nicht verfügbar', 'Die Kamera kann im Web nicht genutzt werden.');
            return;
        }

        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (permission.status !== 'granted') {
            Alert.alert('Kein Kamerazugriff', 'Erlaube den Kamerazugriff in den Einstellungen deines Geräts, um ein Foto aufzunehmen.');
            return;
        }

        const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.85,
        });
        if (result.canceled || !result.assets?.length) return;
        await savePickedAsset(result.assets[0]);
    };

    // Bild aus der Galerie. Android nutzt dafür den System-Bildauswähler,
    // dafür braucht die App keine Speicher-Berechtigung.
    const pickFromGallery = async () => {
        if (Platform.OS === 'web') {
            Alert.alert('Nicht verfügbar', 'Die Galerie kann im Web nicht genutzt werden.');
            return;
        }

        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                quality: 0.85,
            });
            if (result.canceled || !result.assets?.length) return;
            await savePickedAsset(result.assets[0]);
        } catch (err) {
            console.error('[ActivityPhotoField] error opening gallery', err);
            Alert.alert('Galerie nicht verfügbar', 'Die Galerie konnte nicht geöffnet werden. Versuche es erneut.');
        }
    };

    return (
        <View style={styles.block}>
            <Text variant="labelLarge" style={[styles.label, { color: theme.colors.onSurfaceVariant }]}>
                Foto (optional)
            </Text>
            <View style={[styles.row, { borderColor: theme.colors.outlineVariant }]}>
                <View style={[styles.preview, { backgroundColor: theme.colors.surfaceVariant }]}>
                    {saving ? (
                        <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : value?.uri ? (
                        <Image source={{ uri: value.uri }} style={styles.image} accessibilityLabel="Foto der Aktivität" />
                    ) : (
                        <Icon source="image-outline" size={28} color={theme.colors.onSurfaceVariant} />
                    )}
                </View>
                <View style={styles.actions}>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Ein Bild hilft, den Schritt schneller zu erkennen. Es bleibt auf diesem Gerät.
                    </Text>
                    <View style={styles.buttons}>
                        <Button compact mode="text" icon="camera-outline" onPress={takePhoto} disabled={saving}>
                            {value?.uri ? 'Neues Foto' : 'Foto aufnehmen'}
                        </Button>
                        <Button compact mode="text" icon="image-multiple-outline" onPress={pickFromGallery} disabled={saving}>
                            Aus Galerie
                        </Button>
                        {!!value?.uri && (
                            <Button
                                compact
                                mode="text"
                                textColor={theme.colors.error}
                                onPress={() => onChange(null)}
                                disabled={saving}
                            >
                                Entfernen
                            </Button>
                        )}
                    </View>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    block: {
        marginTop: 8,
        marginBottom: 4,
    },
    label: {
        marginBottom: 8,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 12,
        padding: 10,
    },
    preview: {
        width: 72,
        height: 72,
        borderRadius: 10,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    actions: {
        flex: 1,
    },
    buttons: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginLeft: -8,
        marginTop: 2,
    },
});

export default ActivityPhotoField;
