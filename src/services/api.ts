import axios, { AxiosRequestConfig } from 'axios';
import { APP_CONFIG } from '@/utils/constants';
import { logError } from '@/lib/logger';
import { refreshSession } from './authTransport';

// Tokens live in httpOnly cookies; the browser attaches them automatically.
const apiClient = axios.create({
  baseURL: APP_CONFIG.api.baseUrl,
  timeout: APP_CONFIG.api.timeout,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Login / register / logout answer their own 401 — never loop them through refresh.
const NO_REFRESH = /\/auth\/(login|register|logout)(\?|$)/;
// Retry at most once per request.
const MAX_AUTH_RETRIES = 1;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const retried = Number(originalRequest?._authRetry ?? 0);
    const is401 = error.response?.status === 401;

    if (!is401 || NO_REFRESH.test(originalRequest?.url ?? '') || retried >= MAX_AUTH_RETRIES) {
      return Promise.reject(error);
    }

    // A 401 means the access cookie is missing/expired/tampered. JS cannot read
    // the httpOnly cookie, so coordinate ONE shared refresh (also used by the
    // auth context, AI streaming and backup) and replay the request once.
    originalRequest._authRetry = retried + 1;
    const outcome = await refreshSession();
    if (outcome !== 'refreshed') {
      logError('Authentication failed:', error.response?.data?.error?.message);
      return Promise.reject(error);
    }

    return apiClient(originalRequest);
  }
);

// Map to track in-flight GET requests for deduplication
const pendingGetRequests = new Map<string, Promise<unknown>>();

// Base API methods
export const api = {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    // Generate a deduplication cache key from the URL and params
    const cacheKey = config?.params
      ? `${url}?${JSON.stringify(config.params)}`
      : url;

    // If a request with the same key is already in flight, return its Promise
    if (pendingGetRequests.has(cacheKey)) {
      return pendingGetRequests.get(cacheKey) as Promise<T>;
    }

    // Otherwise, create a new request promise
    const requestPromise = apiClient.get(url, config)
      .then(response => response.data)
      .finally(() => {
        // Remove the promise from the Map once it resolves or rejects
        pendingGetRequests.delete(cacheKey);
      });

    // Store the pending promise
    pendingGetRequests.set(cacheKey, requestPromise);

    return requestPromise;
  },

  post: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient.post(url, data, config).then(response => response.data);
  },

  put: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient.put(url, data, config).then(response => response.data);
  },

  patch: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient.patch(url, data, config).then(response => response.data);
  },

  delete: <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    return apiClient.delete(url, config).then(response => response.data);
  },
};

// Export axios instance for special cases
export { apiClient };
