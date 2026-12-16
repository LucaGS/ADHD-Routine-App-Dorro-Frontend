// Farben zum Unterscheiden von Routinen. Gedämpft, damit nichts schreit,
// und in hell wie dunkel gut erkennbar (als Streifen und Symbol-Hintergrund).
export const ROUTINE_COLORS = [
    { value: '#0F766E', label: 'Petrol' },
    { value: '#2563EB', label: 'Blau' },
    { value: '#7C3AED', label: 'Violett' },
    { value: '#DB2777', label: 'Pink' },
    { value: '#DC2626', label: 'Rot' },
    { value: '#EA580C', label: 'Orange' },
    { value: '#CA8A04', label: 'Senf' },
    { value: '#16A34A', label: 'Grün' },
    { value: '#64748B', label: 'Schiefer' },
];

export const ROUTINE_ICONS = ['☀️', '🌙', '💼', '📚', '🧹', '🍳', '🏃', '🧘', '🛁', '💊', '🎒', '🐶', '🛒', '🎯', '⏱️', '🌱'];

export const ACTIVITY_ICONS = [
    '🪥', '🚿', '👕', '🍳', '☕', '💊', '🛏️', '🧴', '🎒', '🔑', '📧', '📚',
    '💻', '🧹', '🧺', '🍽️', '🏃', '🧘', '💧', '📵', '📖', '🌬️', '☎️', '✅',
];

// Hex -> rgba, für zarte Hintergründe hinter Symbolen
export const withAlpha = (hex, alpha) => {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex ?? '')) return undefined;
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
