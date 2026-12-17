// Sortierung der Routinen-Liste auf der Startseite.

export const SORT_OPTIONS = [
    { key: 'manual', label: 'Eigene Reihenfolge', short: 'Eigene', icon: 'drag-vertical' },
    { key: 'time', label: 'Nach Startzeit', short: 'Startzeit', icon: 'clock-outline' },
    { key: 'name', label: 'Nach Name (A–Z)', short: 'Name', icon: 'sort-alphabetical-ascending' },
    { key: 'duration', label: 'Nach Dauer (kurz zuerst)', short: 'Dauer', icon: 'timer-outline' },
];

export const sortOptionFor = (key) => SORT_OPTIONS.find((o) => o.key === key) ?? SORT_OPTIONS[0];

const byName = (a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'de', { sensitivity: 'base' });

// Eigene Reihenfolge: Position vom Server; ältere Server ohne Positionsfeld
// nutzen die lokal gespeicherte Reihenfolge (Liste von IDs).
export const applyManualOrder = (routines, localOrder) => {
    const list = [...routines];
    const serverHasPositions = list.some((r) => Number.isFinite(r.position));
    if (serverHasPositions) {
        return list.sort((a, b) => {
            const pa = Number.isFinite(a.position) ? a.position : Number.MAX_SAFE_INTEGER;
            const pb = Number.isFinite(b.position) ? b.position : Number.MAX_SAFE_INTEGER;
            return pa - pb || a.id - b.id;
        });
    }
    if (Array.isArray(localOrder) && localOrder.length) {
        const rank = new Map(localOrder.map((id, i) => [id, i]));
        return list.sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) || a.id - b.id);
    }
    return list;
};

export const sortRoutines = (routines, sortKey, localOrder) => {
    const manual = applyManualOrder(routines, localOrder);
    switch (sortKey) {
        case 'name':
            return manual.sort(byName);
        case 'time':
            // Mit Uhrzeit zuerst (früh nach spät), dann geplante ohne Zeit, dann auf Abruf.
            return manual.sort((a, b) => {
                const ta = a.scheduleTime || (a.scheduleDays ? '98:00' : '99:00');
                const tb = b.scheduleTime || (b.scheduleDays ? '98:00' : '99:00');
                return ta.localeCompare(tb);
            });
        case 'duration':
            return manual.sort((a, b) => (Number(a.totalDuration) || 0) - (Number(b.totalDuration) || 0));
        default:
            return manual;
    }
};
