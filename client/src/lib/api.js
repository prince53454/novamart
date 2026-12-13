import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
});

let csrfToken = null;
let csrfPromise = null;

export function getCsrf() {
  if (csrfToken) return Promise.resolve(csrfToken);
  if (!csrfPromise) {
    csrfPromise = api
      .get('/auth/csrf')
      .then((res) => {
        csrfToken = res.data.csrfToken;
        return csrfToken;
      })
      .catch(() => null)
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

export function setCsrf(token) {
  if (token) csrfToken = token;
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const token = await getCsrf();
    if (token) config.headers['x-csrf-token'] = token;
  }
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { response, config } = error;
    const url = config?.url || '';
    if (
      response?.status === 401 &&
      !config?._retried &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/refresh') &&
      !url.includes('/auth/me')
    ) {
      config._retried = true;
      refreshing = refreshing || api.post('/auth/refresh').finally(() => (refreshing = null));
      try {
        const res = await refreshing;
        setCsrf(res.data?.csrfToken);
        return api(config);
      } catch {
        csrfToken = null;
      }
    }
    return Promise.reject(error);
  }
);

export function apiError(err) {
  const res = err?.response?.data;
  if (res?.details && typeof res.details === 'object') {
    return { message: res.message || 'Please check the highlighted fields', fields: res.details };
  }
  return {
    message: res?.message || err?.message || 'Something went wrong. Try again.',
    fields: {},
  };
}

export default api;
