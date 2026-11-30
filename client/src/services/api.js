const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

const TOKEN_STORAGE_KEY = 'vaultpay_access_token';
const DEFAULT_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'HTTP_ERROR', errors = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy-mode errors gracefully
  }
};

export const clearStoredToken = () => setStoredToken(null);

export const apiRequest = async (
  endpoint,
  { method = 'GET', body = null, auth = true, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    Accept: 'application/json',
  };

  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  try {
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json().catch(() => ({})) : {};

    if (!response.ok) {
      if (response.status === 401 && auth && getStoredToken()) {
        clearStoredToken();
        window.dispatchEvent(new CustomEvent('vaultpay:unauthorized'));
      }

      throw new ApiError(data.message || `Request failed with status ${response.status}`, {
        status: response.status,
        code: 'HTTP_ERROR',
        errors: Array.isArray(data.errors) ? data.errors : [],
      });
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.name === 'AbortError') {
      throw new ApiError(
        'The server took too long to respond. Please check your connection and try again.',
        { status: 408, code: 'TIMEOUT' }
      );
    }

    throw new ApiError(
      'Unable to reach the VaultPay server. Verify your network or backend status.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

export const downloadProtectedFile = async (endpoint, fallbackFilename = 'VaultPay-Receipt.pdf') => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  const headers = {};
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  try {
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new ApiError(errData.message || `Download failed (${response.status})`, {
        status: response.status,
      });
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fallbackFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    // Release object URL from memory cleanly
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'AbortError') {
      throw new ApiError('PDF download timed out. Please try again.', { status: 408 });
    }
    throw new ApiError('Unable to download receipt. Check your network connection.');
  } finally {
    clearTimeout(timeoutId);
  }
};