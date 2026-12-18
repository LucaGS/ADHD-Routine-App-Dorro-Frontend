import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { WEEKDAYS, parseTime } from './schedule';
import { getSound } from './sounds';

// Lokale Erinnerungen: laufen auf dem Gerät, auch ohne Netz und ohne Server.
const CHANNEL_ID = 'routines';
const KIND_REMINDER = 'routine-reminder';
const KIND_STEP = 'step-timer';

let channelReady = false;

// Knöpfe an der Routine-Erinnerung: sofort loslegen oder 10 Minuten später.
const REMINDER_CATEGORY = 'routine-reminder';
export const ACTION_SNOOZE = 'snooze';
export const SNOOZE_MINUTES = 10;
let categoryReady = false;
const ensureCategory = async () => {
    if (categoryReady) return;
    await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY, [
        { identifier: 'start', buttonTitle: 'Jetzt starten', options: { opensAppToForeground: true } },
        // Öffnet die App kurz, damit die neue Erinnerung sicher geplant wird.
        { identifier: ACTION_SNOOZE, buttonTitle: `In ${SNOOZE_MINUTES} Min.`, options: { opensAppToForeground: true } },
    ]);
    categoryReady = true;
};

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
        await ensureCategory().catch((err) => console.error('Erinnerungs-Knöpfe nicht verfügbar:', err));

        for (const routine of wanted) {
            const { hours, minutes } = parseTime(routine.scheduleTime);
            for (const day of WEEKDAYS) {
                if (!(routine.scheduleDays & day.bit)) continue;
                await Notifications.scheduleNotificationAsync({
                    content: {
                        title: `${routine.icon ? `${routine.icon} ` : ''}Zeit für „${routine.name}“`,
                        body: 'Tippe, um direkt mit dem ersten Schritt zu starten.',
                        categoryIdentifier: REMINDER_CATEGORY,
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
const scheduleStepEnd = async (seconds, stepName, soundId, channelId, overMinutes = 0) => {
    const sound = getSound(soundId);
    return Notifications.scheduleNotificationAsync({
        content: {
            title: overMinutes > 0 ? 'Noch dabei?' : 'Zeit ist um',
            body: overMinutes > 0
                ? `„${stepName}“ läuft schon ${overMinutes} Min. länger. Fertig? Dann in der App abhaken.`
                : `„${stepName}“: fertig? Dann in der App bestätigen.`,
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
// steps: [{ seconds, name, overMinutes? }], seconds ab jetzt; overMinutes > 0
// ist eine erneute Erinnerung, wenn der Schritt schon über der Zeit ist. Die Meldung kommt auch, wenn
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
            await scheduleStepEnd(step.seconds, step.name, soundId, channelId, step.overMinutes ?? 0);
        }
    });

export const clearStepEnds = () =>
    enqueue(async () => {
        if (Platform.OS === 'web') return;
        await cancelByKind(KIND_STEP);
    });

// "In 10 Min." an einer Routine-Erinnerung?
export const isSnoozeResponse = (response) =>
    response?.actionIdentifier === ACTION_SNOOZE &&
    response?.notification?.request?.content?.data?.kind === KIND_REMINDER;

// Dieselbe Erinnerung in 10 Minuten noch einmal, die alte verschwindet.
export const snoozeReminder = async (response) => {
    const request = response?.notification?.request;
    if (!request) return;
    const { title, body, data } = request.content ?? {};
    await ensureChannel();
    await ensureCategory().catch(() => {});
    await Notifications.scheduleNotificationAsync({
        content: { title, body: `Wie versprochen, ${SNOOZE_MINUTES} Minuten später. ${body ?? ''}`.trim(), data, categoryIdentifier: REMINDER_CATEGORY },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: SNOOZE_MINUTES * 60,
            channelId: CHANNEL_ID,
        },
    });
    await Notifications.dismissNotificationAsync(request.identifier).catch(() => {});
};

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
