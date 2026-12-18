import { dayKey, addDays, startOfWeek } from './schedule';

// Alles hier wird aus dem Verlauf berechnet; das Backend speichert nur Durchläufe.

const count = (runs, fn) => runs.filter(fn).length;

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

// Statt einer Serie, die bei einem verpassten Tag auf 0 fällt: An wie vielen
// Tagen pro Woche (Mo–So) war man dabei? Ein freier Tag kostet hier nichts.
export const computeWeeks = (runs, today = new Date()) => {
    const byWeek = {};
    runs.forEach((r) => {
        const date = new Date(r.finishedAt);
        const week = dayKey(startOfWeek(date));
        (byWeek[week] = byWeek[week] || new Set()).add(dayKey(date));
    });
    const thisWeek = byWeek[dayKey(startOfWeek(today))]?.size ?? 0;
    const bestWeek = Math.max(0, ...Object.values(byWeek).map((days) => days.size));
    return { daysThisWeek: thisWeek, bestWeek };
};

// Bis zum Ende durchgezogen (übersprungene Schritte zählen mit),
// im Gegensatz zu vorzeitig beendeten Durchläufen.
export const isCompleteRun = (r) =>
    !Number.isFinite(r?.stepsTotal) || (r.stepsDone ?? 0) + (r.stepsSkipped ?? 0) >= r.stepsTotal;

export const computeStats = (runs, today = new Date()) => {
    const weekAgo = addDays(today, -6);
    weekAgo.setHours(0, 0, 0, 0);
    return {
        totalRuns: count(runs, isCompleteRun),
        runsThisWeek: runs.filter((r) => new Date(r.finishedAt) >= weekAgo).length,
        stepsDone: runs.reduce((s, r) => s + (r.stepsDone || 0), 0),
        minutes: Math.round(runs.reduce((s, r) => s + (r.actualSeconds || 0), 0) / 60),
        ...computeStreaks(runs, today),
        ...computeWeeks(runs, today),
    };
};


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
        goal('week3', '🔥', 'Drei Tage pro Woche', 'In einer Woche an drei Tagen drangeblieben.', stats.bestWeek, 3),
        goal('week5', '📅', 'Fünf Tage pro Woche', 'In einer Woche an fünf Tagen drangeblieben.', stats.bestWeek, 5),
        goal('days30', '🏔️', '30 aktive Tage', 'An 30 Tagen eine Routine gemacht, egal mit wie vielen Pausen.', stats.activeDays, 30),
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
