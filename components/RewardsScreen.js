import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, RefreshControl, Pressable } from 'react-native';
import { Text, Button, ActivityIndicator, ProgressBar, Icon, TextInput, Chip, Snackbar } from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../lib/api';
import { EmptyState, ErrorBanner, FormDialog, TextField } from './ui';
import { IconPicker } from './pickers';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const REWARD_ICONS = ['🍦', '🎮', '📺', '☕', '🍫', '🛁', '🎧', '📖', '🛍️', '🌳', '🍕', '😴'];
const COST_PRESETS = [10, 25, 50, 100];

const RewardDialog = ({ reward, onClose, onSaved, onDelete }) => {
    const [name, setName] = useState(reward?.name ?? '');
    const [icon, setIcon] = useState(reward?.icon ?? '');
    const [cost, setCost] = useState(String(reward?.cost ?? 25));
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const numeric = parseInt(cost, 10);

    const save = async () => {
        if (!name.trim()) return setError('Wie heißt deine Belohnung?');
        if (!Number.isFinite(numeric) || numeric < 1 || numeric > 10000) {
            return setError('Wähle einen Preis zwischen 1 und 10000 Sternen.');
        }
        setLoading(true);
        setError(null);
        try {
            const body = { name: name.trim(), icon, cost: numeric };
            await apiFetch(reward ? `/api/v1/Reward/${reward.id}` : '/api/v1/Reward', {
                method: reward ? 'PUT' : 'POST',
                body,
            });
            onSaved();
            onClose();
        } catch (err) {
            console.error('Error saving reward:', err);
            setError('Die Belohnung konnte nicht gespeichert werden.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <FormDialog
            title={reward ? 'Belohnung bearbeiten' : 'Neue Belohnung'}
            error={error}
            onDismiss={onClose}
            onSubmit={save}
            submitLabel="Speichern"
            loading={loading}
            destructiveLabel={reward ? 'Löschen' : undefined}
            onDestructive={reward ? onDelete : undefined}
        >
            <TextField
                mode="outlined"
                label="Was gönnst du dir?"
                placeholder="z. B. Eine Folge meiner Serie"
                value={name}
                onChangeText={(t) => { setName(t); setError(null); }}
                maxLength={100}
                autoFocus={!reward}
                style={styles.input}
            />
            <IconPicker value={icon} onChange={setIcon} icons={REWARD_ICONS} />
            <Text variant="labelLarge" style={styles.costLabel}>Preis in Sternen</Text>
            <View style={styles.chips}>
                {COST_PRESETS.map((c) => (
                    <Chip
                        key={c}
                        selected={numeric === c}
                        showSelectedCheck={false}
                        mode={numeric === c ? 'flat' : 'outlined'}
                        onPress={() => setCost(String(c))}
                    >
                        {c}
                    </Chip>
                ))}
            </View>
            <TextInput
                mode="outlined"
                dense
                label="Anderer Preis"
                value={cost}
                onChangeText={(t) => { setCost(t.replace(/[^0-9]/g, '')); setError(null); }}
                keyboardType="number-pad"
                maxLength={5}
                right={<TextInput.Icon icon="star" />}
            />
        </FormDialog>
    );
};

// Belohnungen: Jeder erledigte Schritt bringt einen Stern. Die Sterne löst du
// gegen Dinge ein, die du dir selbst ausgesucht hast.
const RewardsScreen = () => {
    const { theme } = useTheme();
    // Android zeichnet randlos: Platz für die Navigationsleiste lassen.
    const insets = useSafeAreaInsets();
    const [rewards, setRewards] = useState([]);
    const [summary, setSummary] = useState({ earned: 0, spent: 0, balance: 0, recentRedemptions: [] });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [editing, setEditing] = useState(null); // null | 'new' | reward
    const [snackbar, setSnackbar] = useState(null);

    const load = useCallback(async () => {
        try {
            const [list, sum] = await Promise.all([
                apiFetch('/api/v1/Reward/all'),
                apiFetch('/api/v1/Reward/summary'),
            ]);
            setRewards(Array.isArray(list) ? list : []);
            if (sum) setSummary(sum);
            setError(null);
        } catch (err) {
            console.error('Error loading rewards:', err);
            setError('Deine Belohnungen konnten nicht geladen werden.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const redeem = (reward) => {
        Alert.alert(
            `${reward.icon ? `${reward.icon} ` : ''}${reward.name} einlösen?`,
            `Das kostet ${reward.cost} Sterne. Danach hast du noch ${summary.balance - reward.cost}.`,
            [
                { text: 'Abbrechen', style: 'cancel' },
                {
                    text: 'Einlösen',
                    onPress: async () => {
                        try {
                            const sum = await apiFetch(`/api/v1/Reward/${reward.id}/redeem`, { method: 'POST' });
                            if (sum) setSummary(sum);
                            setSnackbar(`Viel Spaß mit „${reward.name}“! Du hast es dir verdient.`);
                        } catch (err) {
                            console.error('Error redeeming reward:', err);
                            setSnackbar(err?.status === 409 ? 'Dafür reichen deine Sterne noch nicht.' : 'Einlösen hat nicht geklappt. Versuche es erneut.');
                            load();
                        }
                    },
                },
            ]
        );
    };

    const remove = (reward) => {
        Alert.alert(`„${reward.name}“ löschen?`, 'Deine Sterne bleiben erhalten.', [
            { text: 'Abbrechen', style: 'cancel' },
            {
                text: 'Löschen',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await apiFetch(`/api/v1/Reward/${reward.id}`, { method: 'DELETE' });
                        setEditing(null);
                        load();
                    } catch (err) {
                        console.error('Error deleting reward:', err);
                        setSnackbar('Die Belohnung konnte nicht gelöscht werden.');
                    }
                },
            },
        ]);
    };

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <ScrollView
                contentContainerStyle={[styles.container, { paddingBottom: 40 + insets.bottom }]}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); load(); }}
                        colors={[theme.colors.primary]}
                        tintColor={theme.colors.primary}
                    />
                }
            >
                <ErrorBanner message={error} onRetry={load} />

                <View style={[styles.balance, { backgroundColor: theme.colors.primaryContainer }]} accessible accessibilityLabel={`Du hast ${summary.balance} Sterne`}>
                    <Icon source="star" size={32} color={theme.colors.onPrimaryContainer} />
                    <Text variant="displaySmall" style={[styles.balanceValue, { color: theme.colors.onPrimaryContainer }]}>
                        {summary.balance}
                    </Text>
                    <Text variant="bodyMedium" style={{ color: theme.colors.onPrimaryContainer }}>
                        Sterne · ein Stern pro erledigtem Schritt
                    </Text>
                </View>

                {rewards.length === 0 ? (
                    <EmptyState
                        icon="gift-outline"
                        title="Was motiviert dich?"
                        message="Leg fest, womit du dich belohnst, zum Beispiel eine Folge deiner Serie oder ein Eis. Dann weißt du, wofür du sammelst."
                        actionLabel="Belohnung anlegen"
                        onAction={() => setEditing('new')}
                    />
                ) : (
                    <>
                        {rewards.map((r) => {
                            const affordable = summary.balance >= r.cost;
                            return (
                                <Pressable
                                    key={r.id}
                                    onPress={() => setEditing(r)}
                                    accessibilityHint="Tippen zum Bearbeiten"
                                    style={[styles.reward, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
                                >
                                    <Text style={styles.rewardIcon}>{r.icon || '🎁'}</Text>
                                    <View style={styles.rewardText}>
                                        <Text variant="titleMedium" style={{ color: theme.colors.onSurface }} numberOfLines={2}>{r.name}</Text>
                                        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                                            {affordable ? `${r.cost} Sterne` : `${summary.balance}/${r.cost} Sterne · noch ${r.cost - summary.balance}`}
                                        </Text>
                                        {!affordable && (
                                            <ProgressBar
                                                progress={Math.min(1, summary.balance / r.cost)}
                                                color={theme.colors.primary}
                                                style={styles.rewardBar}
                                            />
                                        )}
                                    </View>
                                    <Button mode={affordable ? 'contained' : 'outlined'} disabled={!affordable} onPress={() => redeem(r)} compact>
                                        Einlösen
                                    </Button>
                                </Pressable>
                            );
                        })}
                        <Button icon="plus" mode="text" onPress={() => setEditing('new')} style={styles.add} contentStyle={styles.tall}>
                            Belohnung hinzufügen
                        </Button>
                    </>
                )}

                {summary.recentRedemptions?.length > 0 && (
                    <>
                        <Text variant="titleMedium" style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>
                            Zuletzt gegönnt
                        </Text>
                        {summary.recentRedemptions.map((r) => (
                            <View key={r.id} style={styles.redemption}>
                                <Text style={styles.redemptionIcon}>{r.rewardIcon || '🎁'}</Text>
                                <Text variant="bodyLarge" style={[styles.flex, { color: theme.colors.onSurface }]} numberOfLines={1}>
                                    {r.rewardName}
                                </Text>
                                <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                                    {new Date(r.redeemedAt).toLocaleDateString('de-DE')} · −{r.cost}
                                </Text>
                            </View>
                        ))}
                    </>
                )}
            </ScrollView>

            {editing && (
                <RewardDialog
                    reward={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                    onSaved={load}
                    onDelete={() => remove(editing)}
                />
            )}

            <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={3500}>
                {snackbar}
            </Snackbar>
        </View>
    );
};

const styles = StyleSheet.create({
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    flex: {
        flex: 1,
    },
    container: {
        padding: 16,
        paddingBottom: 40,
        width: '100%',
        maxWidth: 720,
        alignSelf: 'center',
    },
    balance: {
        alignItems: 'center',
        borderRadius: 20,
        paddingVertical: 20,
        marginBottom: 20,
        gap: 2,
    },
    balanceValue: {
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
    },
    reward: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 14,
        marginBottom: 10,
        gap: 12,
    },
    rewardIcon: {
        fontSize: 30,
    },
    rewardText: {
        flex: 1,
    },
    rewardBar: {
        height: 4,
        borderRadius: 2,
        marginTop: 6,
    },
    add: {
        alignSelf: 'flex-start',
    },
    tall: {
        minHeight: 48,
    },
    sectionTitle: {
        marginTop: 24,
        marginBottom: 8,
        marginLeft: 4,
    },
    redemption: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        paddingHorizontal: 4,
    },
    redemptionIcon: {
        fontSize: 20,
    },
    input: {
        marginBottom: 12,
    },
    costLabel: {
        marginBottom: 8,
    },
    chips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
});

export default RewardsScreen;
