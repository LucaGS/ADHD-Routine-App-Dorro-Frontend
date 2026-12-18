// Symbole für Aktivitäten und Routinen, jeweils mit deutscher Bezeichnung
// und Suchbegriffen. Die Bezeichnung wird angezeigt und vorgelesen, nach
// Bezeichnung und Begriffen kann man in der Symbolauswahl suchen.
// Nur Emojis bis Unicode 13, damit sie auch auf älteren Android-Geräten
// erscheinen statt als leeres Kästchen.

const entry = (icon, name, tags = '') => ({ icon, name, tags });

export const ICON_CATEGORIES = [
    {
        key: 'care',
        label: 'Pflege',
        icons: [
            entry('🪥', 'Zähne putzen', 'zahnbürste zahnpflege mund'),
            entry('🦷', 'Zahnseide', 'zähne zahn zahnarzt mundpflege'),
            entry('🚿', 'Duschen', 'dusche waschen haare'),
            entry('🛁', 'Baden', 'badewanne bad entspannen'),
            entry('🧼', 'Hände waschen', 'seife waschen hygiene'),
            entry('🧴', 'Eincremen', 'creme lotion hautpflege sonnencreme'),
            entry('💆', 'Gesichtspflege', 'gesicht maske skincare entspannen'),
            entry('💇', 'Haare machen', 'frisur haare kämmen bürsten föhnen'),
            entry('🪒', 'Rasieren', 'rasur bart'),
            entry('💄', 'Schminken', 'makeup make-up kosmetik'),
            entry('💅', 'Nägel pflegen', 'nägel maniküre feilen'),
            entry('🧻', 'Toilette', 'klo wc toilettenpapier'),
            entry('👓', 'Brille / Kontaktlinsen', 'brille linsen sehen'),
            entry('🌬️', 'Föhnen / Lüften', 'föhn wind luft lüften atmen'),
        ],
    },
    {
        key: 'health',
        label: 'Gesundheit',
        icons: [
            entry('💊', 'Medikamente nehmen', 'tablette pille medizin vitamine'),
            entry('💉', 'Spritze', 'insulin impfung'),
            entry('🩹', 'Pflaster / Wunde', 'verband verletzung'),
            entry('🌡️', 'Fieber messen', 'temperatur thermometer krank'),
            entry('🩺', 'Arzttermin', 'arzt ärztin doktor praxis'),
            entry('🧠', 'Kopf / Therapie', 'gehirn denken therapie adhs'),
            entry('❤️', 'Herz / Selbstfürsorge', 'liebe selbstliebe puls'),
            entry('😴', 'Schlafen', 'schlaf müde nickerchen'),
            entry('🛌', 'Hinlegen / Pause', 'ausruhen liegen nickerchen powernap'),
            entry('🛏️', 'Bett machen', 'bett schlafen licht aus'),
        ],
    },
    {
        key: 'food',
        label: 'Essen & Trinken',
        icons: [
            entry('💧', 'Wasser trinken', 'trinken glas wasser durst'),
            entry('🥤', 'Getränk', 'trinken flasche becher'),
            entry('☕', 'Kaffee / Tee', 'kaffee tee heißgetränk'),
            entry('🍵', 'Tee', 'tee kräutertee'),
            entry('🍳', 'Frühstück', 'frühstück kochen ei pfanne'),
            entry('🥣', 'Müsli', 'müsli frühstück schüssel cornflakes'),
            entry('🥪', 'Brot / Snack', 'brot sandwich pausenbrot snack'),
            entry('🍎', 'Obst', 'apfel obst gesund snack'),
            entry('🥗', 'Salat / Gemüse', 'salat gemüse gesund'),
            entry('🍽️', 'Essen', 'mittagessen abendessen teller geschirr'),
            entry('🍲', 'Kochen', 'kochen topf suppe'),
            entry('🥡', 'Essen vorbereiten', 'meal prep vorkochen box'),
            entry('🍼', 'Fläschchen', 'baby flasche füttern'),
        ],
    },
    {
        key: 'home',
        label: 'Haushalt',
        icons: [
            entry('🧹', 'Aufräumen / Fegen', 'putzen besen fegen aufräumen'),
            entry('🧽', 'Putzen', 'schwamm putzen wischen spülen'),
            entry('🧺', 'Wäsche', 'wäsche waschen korb'),
            entry('👕', 'Anziehen', 'kleidung shirt anziehen'),
            entry('🧦', 'Wäsche sortieren', 'socken kleidung falten'),
            entry('👟', 'Schuhe', 'schuhe anziehen'),
            entry('🧥', 'Jacke', 'jacke mantel anziehen'),
            entry('🗑️', 'Müll rausbringen', 'müll abfall mülleimer'),
            entry('♻️', 'Recycling', 'müll gelber sack altpapier pfand'),
            entry('🚰', 'Abwasch', 'spülen geschirr wasserhahn'),
            entry('🪴', 'Pflanzen gießen', 'pflanze blumen gießen'),
            entry('🛒', 'Einkaufen', 'einkauf supermarkt einkaufsliste'),
            entry('📦', 'Paket', 'post paket abholen versenden'),
            entry('🔧', 'Reparieren', 'werkzeug reparatur'),
            entry('🪟', 'Fenster', 'fenster lüften putzen'),
        ],
    },
    {
        key: 'leave',
        label: 'Unterwegs',
        icons: [
            entry('🔑', 'Schlüssel', 'schlüssel haustür'),
            entry('🎒', 'Tasche packen', 'rucksack tasche packen schule'),
            entry('👜', 'Handtasche', 'tasche geldbeutel'),
            entry('👛', 'Geldbeutel', 'portemonnaie geld'),
            entry('🔋', 'Handy laden', 'laden akku ladekabel'),
            entry('🚪', 'Losgehen', 'tür rausgehen verlassen'),
            entry('🚗', 'Auto fahren', 'auto fahren'),
            entry('🚌', 'Bus / Bahn', 'bus bahn öpnv pendeln'),
            entry('🚲', 'Fahrrad', 'rad fahrrad radfahren'),
            entry('☂️', 'Regenschirm', 'regen wetter schirm'),
            entry('🌦️', 'Wetter checken', 'wetter vorhersage'),
        ],
    },
    {
        key: 'work',
        label: 'Arbeit & Lernen',
        icons: [
            entry('💻', 'Am Computer arbeiten', 'laptop computer arbeiten'),
            entry('📧', 'E-Mails', 'mail email postfach'),
            entry('📅', 'Kalender ansehen', 'kalender termine planen'),
            entry('📝', 'Notieren', 'notiz schreiben liste'),
            entry('✏️', 'Schreiben', 'stift schreiben hausaufgaben'),
            entry('📚', 'Lernen', 'bücher lernen studieren'),
            entry('📖', 'Lesen', 'buch lesen'),
            entry('🎓', 'Uni / Schule', 'studium schule uni'),
            entry('📋', 'Aufgaben planen', 'todo liste checkliste'),
            entry('✅', 'Erledigen / Abhaken', 'fertig abhaken aufgabe'),
            entry('🎯', 'Eine Aufgabe wählen', 'ziel fokus priorität'),
            entry('⏱️', 'Timer / Fokus', 'timer stoppuhr pomodoro'),
            entry('💰', 'Finanzen', 'geld rechnungen bank überweisen'),
            entry('🧾', 'Rechnungen / Papierkram', 'rechnung beleg quittung bürokratie'),
            entry('📞', 'Anrufen', 'telefon anrufen telefonieren'),
            entry('💬', 'Nachrichten beantworten', 'chat whatsapp schreiben'),
            entry('🗂️', 'Ordnen / Ablage', 'ordner sortieren dokumente'),
        ],
    },
    {
        key: 'move',
        label: 'Bewegung',
        icons: [
            entry('🏃', 'Laufen / Bewegen', 'joggen rennen sport'),
            entry('🚶', 'Spazieren gehen', 'gehen spaziergang'),
            entry('🧘', 'Yoga / Meditation', 'meditieren achtsamkeit ruhe'),
            entry('🤸', 'Dehnen', 'stretching dehnen gymnastik'),
            entry('🏋️', 'Krafttraining', 'gym fitness training'),
            entry('🚴', 'Radfahren (Sport)', 'radfahren sport'),
            entry('🏊', 'Schwimmen', 'schwimmbad'),
            entry('⚽', 'Sport', 'fußball ballsport'),
            entry('🌳', 'Rausgehen / Natur', 'natur park draußen frische luft'),
        ],
    },
    {
        key: 'mind',
        label: 'Ruhe & Freizeit',
        icons: [
            entry('📵', 'Handy weglegen', 'handy offline bildschirm pause'),
            entry('📱', 'Handy', 'handy smartphone'),
            entry('🎧', 'Musik / Podcast', 'musik hören kopfhörer'),
            entry('🎵', 'Musik machen', 'musik instrument singen'),
            entry('🎨', 'Malen / Kreativ', 'malen zeichnen basteln kreativ'),
            entry('🎮', 'Spielen', 'zocken gaming videospiel'),
            entry('📺', 'Fernsehen / Serie', 'tv serie film'),
            entry('🙏', 'Dankbarkeit', 'danke gebet dankbar'),
            entry('📓', 'Tagebuch', 'journal tagebuch reflektieren'),
            entry('😊', 'Gute Laune', 'lächeln freude stimmung'),
            entry('🌱', 'Wachsen / Neues lernen', 'pflanze wachstum gewohnheit'),
            entry('🕯️', 'Entspannen', 'kerze ruhe gemütlich'),
            entry('☎️', 'Telefonieren', 'telefon anrufen'),
        ],
    },
    {
        key: 'others',
        label: 'Familie & Tiere',
        icons: [
            entry('🐶', 'Mit dem Hund gehen', 'hund gassi haustier'),
            entry('🐱', 'Katze versorgen', 'katze katzenklo füttern haustier'),
            entry('🐟', 'Fische füttern', 'fisch aquarium'),
            entry('👶', 'Baby / Kind', 'kind baby kinder'),
            entry('👨‍👩‍👧', 'Familie', 'familie zeit eltern'),
            entry('🫂', 'Umarmen / Freunde', 'freunde umarmung'),
            entry('🎁', 'Geschenk', 'geburtstag geschenk'),
        ],
    },
    {
        key: 'time',
        label: 'Tageszeit',
        icons: [
            entry('☀️', 'Morgen', 'morgen sonne tag aufstehen'),
            entry('⏰', 'Wecker / Aufstehen', 'wecker aufwachen aufstehen'),
            entry('🌅', 'Sonnenaufgang', 'früh morgen'),
            entry('🌙', 'Abend / Nacht', 'abend nacht mond schlafen'),
            entry('💼', 'Arbeitstag', 'arbeit büro job'),
            entry('🏠', 'Zuhause', 'haus zuhause heim'),
            entry('⭐', 'Wichtig', 'stern wichtig favorit'),
        ],
    },
];

const ALL = ICON_CATEGORIES.flatMap((c) => c.icons);
const BY_ICON = new Map(ALL.map((e) => [e.icon, e]));

export const ALL_ICONS = ALL;

// Die bisher angebotenen Symbole bleiben vorne, damit niemand suchen muss,
// was vorher schon da war.
const pick = (list) => list.map((i) => BY_ICON.get(i) ?? entry(i, ''));

export const ACTIVITY_ICONS = pick([
    '🪥', '🚿', '👕', '🍳', '☕', '💊', '🛏️', '🧴', '🎒', '🔑', '📧', '📚',
    '💻', '🧹', '🧺', '🍽️', '🏃', '🧘', '💧', '📵', '📖', '🌬️', '☎️', '✅',
]);

export const ROUTINE_ICONS = pick([
    '☀️', '🌙', '💼', '📚', '🧹', '🍳', '🏃', '🧘', '🛁', '💊', '🎒', '🐶', '🛒', '🎯', '⏱️', '🌱',
]);

export const iconName = (icon) => BY_ICON.get(icon)?.name ?? '';

// Kleinschreibung, Umlaute vereinfachen, damit "zahne" auch "Zähne" findet.
const normalize = (s) =>
    (s ?? '')
        .toLowerCase()
        .replace(/ä/g, 'a')
        .replace(/ö/g, 'o')
        .replace(/ü/g, 'u')
        .replace(/ß/g, 'ss')
        .trim();

// Treffer für die Suche, beste zuerst: Name beginnt mit dem Begriff,
// dann Wortanfang in Name oder Begriffen, dann irgendwo enthalten.
export const searchIcons = (query, icons = ALL) => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return icons;
    const scored = [];
    icons.forEach((e, index) => {
        const name = normalize(e.name);
        const haystack = `${name} ${normalize(e.tags)}`;
        let score = 0;
        for (const w of words) {
            if (name.startsWith(w)) score += 3;
            else if (new RegExp(`(^|[\\s/(-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(haystack)) score += 2;
            else if (haystack.includes(w)) score += 1;
            else return; // jedes Wort muss passen
        }
        scored.push({ e, score, index });
    });
    scored.sort((a, b) => b.score - a.score || a.index - b.index);
    return scored.map((s) => s.e);
};

// Vorschläge passend zum eingegebenen Aktivitätsnamen ("Zähne putzen" -> 🪥).
// Jedes Wort ab 3 Buchstaben zählt einzeln, Füllwörter nicht.
const STOP_WORDS = new Set([
    'und', 'der', 'die', 'das', 'den', 'dem', 'mit', 'fur', 'von', 'zum', 'zur', 'ein', 'eine', 'auf', 'aus',
    'machen', 'gehen', 'nehmen', 'holen', 'kurz', 'alle', 'alles', 'noch', 'nicht', 'mal', 'bis',
]);
export const suggestIcons = (text, limit = 6) => {
    const words = normalize(text)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
    if (words.length === 0) return [];
    const seen = new Set();
    const result = [];
    for (const w of words) {
        for (const e of searchIcons(w)) {
            if (!seen.has(e.icon)) {
                seen.add(e.icon);
                result.push(e);
            }
        }
    }
    return result.slice(0, limit);
};
