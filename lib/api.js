import { getToken } from '../auth/tokenStorage';
import { BackendUrl } from '../constants';

// Eine Stelle für Anfragen an das Backend. Neue Screens nutzen nur noch das
// hier. Das Token liegt verschlüsselt im SecureStore (auth/tokenStorage.js).
export { getToken };

export class ApiError extends Error {
    constructor(status, body) {
        super(`HTTP ${status}`);
        this.status = status;
        this.body = body;
    }
}

export const apiFetch = async (path, { method = 'GET', body } = {}) => {
    const token = await getToken();
    const response = await fetch(`${BackendUrl}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = text;
        }
    }
    if (!response.ok) throw new ApiError(response.status, data);
    return data;
};
