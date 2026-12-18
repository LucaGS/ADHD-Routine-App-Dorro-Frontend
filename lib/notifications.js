import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { WEEKDAYS, parseTime } from './schedule';
import { getSound } from './sounds';

// Lokale Erinnerungen: laufen auf dem Gerät, auch ohne Netz und ohne Server.
const CHANNEL_ID = 'routines';
const KIND_REMINDER = 'routine-reminder';
const KIND_STEP = 'step-timer';

let channelReady = false;

Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
        // Während einer laufenden Session zeigt die App den Schritt-Ablauf
        // selbst an; dann keinen zusätzlichen Banner einblenden.
        const isStep = notification?.request?.content?.data?.kind === KIND_STEP;
        return {
            shouldShowBanner: !isStep,
            shouldShowList: !isStep,
            shouldPlaySound: !isStep,
            shouldSetBadge: false,
        };
    },
});

const ensureChannel = async () => {
    if (channelReady || Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Routinen',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
    });
    channelReady = true;
};

// Android legt den Ton pro Kanal fest und lässt ihn danach nicht mehr ändern.
// Deshalb gibt es für jeden wählbaren Ton einen eigenen Kanal.
const stepChannels = new Set();
const stepChannelFor = async (soundId) => {
    const sound = getSound(soundId);
    const id = sound ? `step-end-${sound.id}` : 'step-end-silent';
    if (Platform.OS !== 'android' || stepChannels.has(id)) return id;
    await Notifications.setNotificationChannelAsync(id, {
        name: sound ? `Zeit um: ${sound.label}` : 'Zeit um: ohne Ton',
        importance: sound ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 250, 150, 250],
        sound: sound ? sound.file : null,
    });
    stepChannels.add(id);
    return id;
};

export const ensurePermission = async () => {
    if (Platform.OS === 'web') return false;
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
};

const cancelByKind = async (kind) => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
        scheduled
            .filter((n) => n?.content?.data?.kind === kind)
            .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
};

// Plant für jede Routine mit Erinnerung eine wöchentliche Benachrichtigung
// pro gewähltem Tag. Wird nach jedem Laden der Routinen aufgerufen, damit
// Gerät und Server übereinstimmen.
export const syncReminders = async (routines) => {
    if (Platform.OS === 'web') return;
    try {
        const wanted = (routines ?? []).filter(
            (r) => r.reminderEnabled && r.scheduleDays && parseTime(r.scheduleTime)
        );
        const permission = await Notifications.getPermissionsAsync();
        await cancelByKind(KIND_REMINDER);
        if (!permission.granted || wanted.length === 0) return;
        await ensureChannel();

        for (const routine of wanted) {
            const { hours, minutes } = parseTime(routine.scheduleTime);
            for (const day of WEEKDAYS) {
                if (!(routine.scheduleDays & day.bit)) continue;
                await Notifications.scheduleNotificationAsync({
                    content: {
                        title: `${routine.icon ? `${routine.icon} ` : ''}Zeit für „${routine.name}“`,
                        body: 'Tippe, um direkt mit dem ersten Schritt zu starten.',
                        data: {
                            kind: KIND_REMINDER,
                            routineId: routine.id,
                            routineName: routine.name,
                            scheduleDays: routine.scheduleDays,
                            scheduleTime: routine.scheduleTime,
                        },
                    },
                    trigger: {
                        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                        weekday: day.js + 1, // expo: 1 = Sonntag
                        hour: hours,
                        minute: minutes,
                        channelId: CHANNEL_ID,
                    },
                });
            }
        }
    } catch (err) {
        console.error('Erinnerungen konnten nicht geplant werden:', err);
    }
};

// Meldet sich, wenn die Zeit eines Schritts um ist, auch wenn die App im
// Hintergrund liegt, das Display aus ist oder die App ganz geschlossen wurde.
// soundId: gewählter Ton aus lib/sounds ('none' = ohne Ton).
const scheduleStepEnd = async (seconds, stepName, soundId, channelId) => {
    const sound = getSound(soundId);
    return Notifications.scheduleNotificationAsync({
        content: {
            title: 'Zeit ist um',
            body: `„${stepName}“: fertig? Dann in der App bestätigen.`,
            data: { kind: KIND_STEP },
            // iOS: Ton direkt an der Nachricht; Android nimmt ihn vom Kanal.
            sound: sound ? sound.file : false,
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(1, Math.round(seconds)),
            channelId,
        },
    });
};

// Alle Änderungen an den Schritt-Meldungen laufen nacheinander, damit sich
// Abbrechen und Neu-Planen nicht überholen.
let stepQueue = Promise.resolve();
const enqueue = (job) => {
    stepQueue = stepQueue.then(job).catch((err) => {
        console.error('Schritt-Erinnerung konnte nicht geplant werden:', err);
    });
    return stepQueue;
};

// Ersetzt alle geplanten Schritt-Meldungen durch neue, eine pro Schrittende.
// steps: [{ seconds, name }], seconds ab jetzt. Die Meldung kommt auch, wenn
// die App im Hintergrund liegt oder geschlossen ist.
export const rescheduleStepEnds = (steps, soundId) =>
    enqueue(async () => {
        if (Platform.OS === 'web') return;
        await cancelByKind(KIND_STEP);
        const due = (steps ?? []).filter((s) => s.seconds >= 1);
        if (due.length === 0) return;
        const permission = await Notifications.getPermissionsAsync();
        if (!permission.granted) return;
        const channelId = await stepChannelFor(soundId);
        for (const step of due) {
            await scheduleStepEnd(step.seconds, step.name, soundId, channelId);
        }
    });

export const clearStepEnds = () =>
    enqueue(async () => {
        if (Platform.OS === 'web') return;
        await cancelByKind(KIND_STEP);
    });

// Beim Abmelden: Erinnerungen und Schritt-Meldungen gehören zum alten Konto.
export const clearAllLocalNotifications = async () => {
    if (Platform.OS === 'web') return;
    try {
        await cancelByKind(KIND_REMINDER);
        await clearStepEnds();
    } catch (err) {
        console.error('Benachrichtigungen konnten nicht entfernt werden:', err);
    }
};

// Tipp auf eine Erinnerung -> Routine-Daten, sonst null
export const routineFromResponse = (response) => {
    const data = response?.notification?.request?.content?.data;
    if (data?.kind !== KIND_REMINDER || !data.routineId) return null;
    return {
        id: data.routineId,
        name: data.routineName,
        scheduleDays: data.scheduleDays,
        scheduleTime: data.scheduleTime,
    };
};

export const addResponseListener = (fn) => Notifications.addNotificationResponseReceivedListener(fn);
export const getLastResponse = () => Notifications.getLastNotificationResponseAsync();
