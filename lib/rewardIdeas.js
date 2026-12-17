// Fertige Belohnungsideen zum Übernehmen. Alle kommen ohne körperliche
// Anstrengung aus: gemütlich, im Sitzen oder Liegen, meist zu Hause.
// Preise orientieren sich an einem Stern pro Schritt: eine typische
// Routine bringt 5 bis 8 Sterne.
export const REWARD_IDEA_GROUPS = [
    {
        key: 'small',
        title: 'Kleine Pause',
        hint: 'Für zwischendurch, nach einer Routine',
        ideas: [
            { name: 'Tee oder Kakao in Ruhe trinken', icon: '☕', cost: 10 },
            { name: 'Lieblingssnack', icon: '🍫', cost: 10 },
            { name: 'Drei Lieblingssongs hören', icon: '🎵', cost: 10 },
            { name: '10 Minuten lustige Tiervideos', icon: '🐱', cost: 10 },
            { name: 'Mit Wärmflasche unter die Kuscheldecke', icon: '🧸', cost: 10 },
            { name: 'Powernap, 20 Minuten', icon: '😴', cost: 15 },
        ],
    },
    {
        key: 'cozy',
        title: 'Gemütliche Auszeit',
        hint: 'Nach ein paar geschafften Routinen',
        ideas: [
            { name: 'Eine Folge meiner Lieblingsserie', icon: '📺', cost: 25 },
            { name: 'Ein Kapitel Hörbuch oder Podcast', icon: '🎧', cost: 20 },
            { name: 'Ein Kapitel lesen oder Comic', icon: '📖', cost: 20 },
            { name: 'Puzzle oder Rätselheft', icon: '🧩', cost: 20 },
            { name: 'Malen, Zeichnen oder Ausmalbild', icon: '🎨', cost: 25 },
            { name: 'Telefonat mit einem Freund', icon: '📞', cost: 25 },
            { name: 'Eine Runde Lieblingsspiel', icon: '🎮', cost: 25 },
            { name: 'Gesichtsmaske oder Wellness-Pause', icon: '🧖', cost: 30 },
        ],
    },
    {
        key: 'special',
        title: 'Etwas Besonderes',
        hint: 'Wenn du eine Woche drangeblieben bist',
        ideas: [
            { name: 'Entspannungsbad mit Musik', icon: '🛁', cost: 50 },
            { name: 'Filmabend mit Snacks', icon: '🍿', cost: 60 },
            { name: 'Lieblingsessen bestellen', icon: '🍕', cost: 75 },
            { name: 'Neues Bastel- oder Hobbymaterial', icon: '🧶', cost: 80 },
            { name: 'Faulenzer-Nachmittag ohne schlechtes Gewissen', icon: '🛋️', cost: 100 },
            { name: 'Kleinigkeit online bestellen', icon: '🛍️', cost: 100 },
        ],
    },
];

const normalize = (s) => (s ?? '').trim().toLocaleLowerCase('de-DE');

// Ideen, die schon als Belohnung angelegt sind, nicht nochmal anbieten.
export const openIdeaGroups = (rewards) => {
    const taken = new Set((rewards ?? []).map((r) => normalize(r.name)));
    return REWARD_IDEA_GROUPS
        .map((g) => ({ ...g, ideas: g.ideas.filter((i) => !taken.has(normalize(i.name))) }))
        .filter((g) => g.ideas.length > 0);
};
