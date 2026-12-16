import { dayKey, addDays } from './schedule';

// Alles hier wird aus dem Verlauf berechnet; das Backend speichert nur Durchläufe.

export const computeStreaks = (runs, today = new Date()) => {
    const days = new Set(runs.map((r) => dayKey(new Date(r.finishedAt))));
    // Aktuelle Serie: endet heute oder (falls heute noch nichts) gestern.
    let current = 0;
    let cursor = days.has(dayKey(today)) ? today : addDays(today, -1);
    while (days.has(dayKey(cursor))) {
        current += 1;
        cursor = addDays(cursor, -1);
    }
    // Längste Serie
    const sorted = [...days].sort();
    let longest = 0;
    let run = 0;
    let prev = null;
    sorted.forEach((key) => {
        const [y, m, d] = key.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        run = prev && dayKey(addDays(prev, 1)) === key ? run + 1 : 1;
        longest = Math.max(longest, run);
        prev = date;
    });
    return { current, longest, activeDays: days.size };
};

export const computeStats = (runs, today = new Date()) => {
    const weekAgo = addDays(today, -6);
    weekAgo.setHours(0, 0, 0, 0);
    return {
        totalRuns: runs.length,
        runsThisWeek: runs.filter((r) => new Date(r.finishedAt) >= weekAgo).length,
        stepsDone: runs.reduce((s, r) => s + (r.stepsDone || 0), 0),
        minutes: Math.round(runs.reduce((s, r) => s + (r.actualSeconds || 0), 0) / 60),
        ...computeStreaks(runs, today),
    };
};

const count = (runs, fn) => runs.filter(fn).length;

// Erfolge: { key, icon, title, description, progress (0..1), done }
export const computeAchievements = (runs, stats) => {
    const clean = count(runs, (r) => r.stepsTotal > 0 && r.stepsDone === r.stepsTotal);
    const early = count(runs, (r) => r.plannedSeconds > 0 && r.actualSeconds > 0 && r.actualSeconds <= r.plannedSeconds);
    const morning = count(runs, (r) => new Date(r.finishedAt).getHours() < 8);
    const weekend = count(runs, (r) => [0, 6].includes(new Date(r.finishedAt).getDay()));
    const routines = new Set(runs.map((r) => r.routineId)).size;

    const goal = (key, icon, title, description, value, target) => ({
        key,
        icon,
        title,
        description,
        value: Math.min(value, target),
        target,
        progress: Math.min(1, value / target),
        done: value >= target,
    });

    return [
        goal('first', '🌱', 'Angefangen', 'Die erste Routine bis zum Ende durchgezogen.', stats.totalRuns, 1),
        goal('streak3', '🔥', 'Drei Tage am Stück', 'An drei Tagen in Folge eine Routine geschafft.', stats.longest, 3),
        goal('streak7', '📅', 'Eine ganze Woche', 'Sieben Tage in Folge drangeblieben.', stats.longest, 7),
        goal('streak30', '🏔️', 'Ein Monat', '30 Tage in Folge. Das ist eine Gewohnheit.', stats.longest, 30),
        goal('runs10', '🎯', 'Zehnmal geschafft', 'Zehn Routinen abgeschlossen.', stats.totalRuns, 10),
        goal('runs50', '🏅', 'Fünfzigmal geschafft', '50 Routinen abgeschlossen.', stats.totalRuns, 50),
        goal('steps100', '⭐', 'Hundert Schritte', '100 einzelne Schritte erledigt.', stats.stepsDone, 100),
        goal('clean5', '✨', 'Ohne Abkürzung', 'Fünfmal alle Schritte ohne Überspringen.', clean, 5),
        goal('early5', '⏱️', 'Gut in der Zeit', 'Fünfmal innerhalb der geplanten Zeit fertig.', early, 5),
        goal('morning', '🌅', 'Früh dran', 'Eine Routine vor 8 Uhr abgeschlossen.', morning, 1),
        goal('weekend', '🛋️', 'Auch am Wochenende', 'Am Samstag oder Sonntag drangeblieben.', weekend, 1),
        goal('variety', '🧩', 'Vielseitig', 'Drei verschiedene Routinen abgeschlossen.', routines, 3),
    ];
};
