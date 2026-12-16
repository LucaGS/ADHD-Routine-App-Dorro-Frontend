// Das Backend auf Railway schläft nach einigen Minuten ohne Anfragen ein
// (Spring Boot und Postgres). Die erste Anfrage weckt beide auf, das dauert
// 30 bis 45 Sekunden. In der Zeit antwortet Railway nach etwa 30 Sekunden mit
// 502, oder die Verbindung bricht ab. Diese Hilfe wiederholt die Anfrage so
// lange, bis der Server wach ist, statt ewig zu laden oder sofort aufzugeben.

const ATTEMPT_TIMEOUT_MS = 20000;
const TOTAL_BUDGET_MS = 90000;
const RETRY_DELAY_MS = 2000;
const WAKING_STATUSES = [502, 503, 504];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchWithTimeout = async (url, options, timeoutMs) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
};

// onWaking wird einmal aufgerufen, sobald klar ist, dass der Server erst
// aufwacht (erster Fehlschlag), damit die Oberfläche einen Hinweis zeigen kann.
export const fetchWhileWaking = async (url, options = {}, { onWaking } = {}) => {
    const startedAt = Date.now();
    let notified = false;
    let lastError = null;

    while (Date.now() - startedAt < TOTAL_BUDGET_MS) {
        try {
            const response = await fetchWithTimeout(url, options, ATTEMPT_TIMEOUT_MS);
            if (!WAKING_STATUSES.includes(response.status)) return response;
            lastError = new Error(`HTTP ${response.status}`);
        } catch (error) {
            lastError = error;
        }
        if (!notified) {
            notified = true;
            onWaking?.();
        }
        await sleep(RETRY_DELAY_MS);
    }
    throw lastError ?? new Error('Server nicht erreichbar');
};
