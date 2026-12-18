import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { apiFetch } from './api';
import {
    isSpotifyConnected,
    onSpotifyConnectionChange,
    connectSpotify,
    playSpotify,
    pauseSpotify,
    resumeSpotify,
    openSpotifyApp,
} from './spotify';

// Steuert Spotify während einer Routine:
// - beim Start läuft die Musik der Routine,
// - ein Schritt mit eigener Musik spielt seine, danach geht es mit der der Routine weiter,
// - Pause am Timer pausiert die Musik, Fortsetzen setzt sie fort,
// - am Ende oder beim Abbrechen wird pausiert.
// Ohne eingestellte Musik fasst Dorroo Spotify nicht an.
export const useRoutineMusic = ({ routineId, routine, step, isPaused, finished, active }) => {
    const [connected, setConnected] = useState(null);
    const [routineMusic, setRoutineMusic] = useState(
        routine?.spotifyUri ? { uri: routine.spotifyUri, title: routine.spotifyTitle } : null
    );
    const [status, setStatus] = useState('idle'); // idle | starting | playing | no-device | premium | error
    const [muted, setMuted] = useState(false);
    const [retryTick, setRetryTick] = useState(0);
    const playingRef = useRef(null); // URI, die Dorroo gerade gestartet hat
    const pausedRef = useRef(false);
    const seqRef = useRef(0);
    const statusRef = useRef(status);
    statusRef.current = status;

    useEffect(() => {
        let alive = true;
        isSpotifyConnected().then((c) => alive && setConnected(c));
        const off = onSpotifyConnectionChange((c) => alive && setConnected(c));
        return () => {
            alive = false;
            off();
        };
    }, []);

    // Start aus einer Erinnerung: Dann fehlt die Routine mit ihrer Musik, also nachladen.
    useEffect(() => {
        if (!routineId || (routine && 'spotifyUri' in routine)) return;
        let alive = true;
        apiFetch('/api/v1/Routine/all')
            .then((list) => {
                const found = (Array.isArray(list) ? list : []).find((r) => r.id === routineId);
                if (alive && found?.spotifyUri) setRoutineMusic({ uri: found.spotifyUri, title: found.spotifyTitle });
            })
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, [routineId, routine]);

    const stepMusic = step?.spotifyUri ? { uri: step.spotifyUri, title: step.spotifyTitle } : null;
    const music = stepMusic ?? routineMusic;
    const target = !active || finished ? null : music?.uri ?? null;
    // Stummgeschaltet wirkt wie Pause: Beim Einschalten geht es an derselben Stelle weiter.
    const hold = isPaused || muted;

    useEffect(() => {
        if (!connected) return;
        const seq = ++seqRef.current;
        (async () => {
            if (!target) {
                if (playingRef.current) {
                    playingRef.current = null;
                    pausedRef.current = false;
                    await pauseSpotify();
                }
                if (seq === seqRef.current) setStatus('idle');
                return;
            }
            if (hold) {
                if (playingRef.current && !pausedRef.current) {
                    pausedRef.current = true;
                    await pauseSpotify();
                }
                return;
            }
            if (playingRef.current === target) {
                if (pausedRef.current) {
                    pausedRef.current = false;
                    await resumeSpotify();
                }
                return;
            }
            setStatus('starting');
            const result = await playSpotify(target);
            if (seq !== seqRef.current) return;
            pausedRef.current = false;
            playingRef.current = result === 'playing' ? target : null;
            setStatus(result === 'not-connected' ? 'idle' : result);
        })();
    }, [connected, target, hold, retryTick]);

    // Zurück aus der Spotify-App: jetzt ist das Handy als Gerät da.
    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active' && ['no-device', 'error'].includes(statusRef.current)) setRetryTick((t) => t + 1);
        });
        return () => sub.remove();
    }, []);

    // Bildschirm verlassen: Musik anhalten, die Dorroo gestartet hat.
    useEffect(
        () => () => {
            if (playingRef.current) pauseSpotify();
        },
        []
    );

    const retry = useCallback(() => setRetryTick((t) => t + 1), []);
    const openSpotify = useCallback(() => openSpotifyApp(target), [target]);
    const connect = useCallback(() => connectSpotify().catch(() => false), []);
    const toggleMute = useCallback(() => setMuted((m) => !m), []);

    return {
        hasMusic: !!music,
        title: music?.title || 'Spotify',
        connected,
        status: muted ? 'muted' : status,
        muted,
        toggleMute,
        retry,
        openSpotify,
        connect,
    };
};
