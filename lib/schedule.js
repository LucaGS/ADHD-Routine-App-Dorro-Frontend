// Wochentage als Bitmaske, wie im Backend: Mo=1, Di=2, Mi=4, Do=8, Fr=16, Sa=32, So=64.
export const WEEKDAYS = [
    { bit: 1, short: 'Mo', long: 'Montag', js: 1 },
    { bit: 2, short: 'Di', long: 'Dienstag', js: 2 },
    { bit: 4, short: 'Mi', long: 'Mittwoch', js: 3 },
    { bit: 8, short: 'Do', long: 'Donnerstag', js: 4 },
    { bit: 16, short: 'Fr', long: 'Freitag', js: 5 },
    { bit: 32, short: 'Sa', long: 'Samstag', js: 6 },
    { bit: 64, short: 'So', long: 'Sonntag', js: 0 },
];

export const WORKDAYS = 31;
export const EVERY_DAY = 127;

// Date#getDay() (So=0) -> Bit
export const bitForDate = (date) => WEEKDAYS.find((d) => d.js === date.getDay()).bit;

export const isScheduledOn = (routine, date) => ((routine?.scheduleDays ?? 0) & bitForDate(date)) !== 0;

export const isValidTime = (value) => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value ?? '');

export const parseTime = (value) => {
    if (!isValidTime(value)) return null;
    const [h, m] = value.split(':').map(Number);
    return { hours: h, minutes: m };
};

// Tippen erleichtern: "730" -> "07:30", "7" -> "07:00"
export const normalizeTimeInput = (text) => {
    const digits = (text ?? '').replace(/[^0-9]/g, '').slice(0, 4);
    if (!digits) return '';
    if (digits.length <= 2) return `${digits.padStart(2, '0')}:00`;
    const h = digits.slice(0, digits.length - 2).padStart(2, '0');
    const m = digits.slice(-2);
    return `${h}:${m}`;
};

export const describeSchedule = (routine) => {
    const days = routine?.scheduleDays ?? 0;
    if (!days) return null;
    let dayText;
    if (days === EVERY_DAY) dayText = 'Täglich';
    else if (days === WORKDAYS) dayText = 'Mo–Fr';
    else if (days === 96) dayText = 'Wochenende';
    else dayText = WEEKDAYS.filter((d) => days & d.bit).map((d) => d.short).join(', ');
    return routine?.scheduleTime ? `${dayText} · ${routine.scheduleTime}` : dayText;
};

export const formatClockTime = (date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

// Lokaler Kalendertag als Schlüssel, z. B. "2026-12-16"
export const dayKey = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const startOfWeek = (date) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = (d.getDay() + 6) % 7; // Montag = 0
    d.setDate(d.getDate() - diff);
    return d;
};

export const addDays = (date, n) => {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
};
