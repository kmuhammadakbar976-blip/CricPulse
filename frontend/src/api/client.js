import axios from 'axios';

// All requests go to /api. Vite proxies it to the backend in development,
// and the Express server serves both in the packaged desktop app.
export const http = axios.create({ baseURL: '/api', timeout: 15000 });

http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const serverMessage = error.response?.data?.error;
    const message =
      serverMessage ||
      (!error.response
        ? 'Cannot reach the CricPulse server. Start the backend with "npm run server" and try again.'
        : error.message);
    const wrapped = new Error(message);
    wrapped.status = error.response?.status;
    return Promise.reject(wrapped);
  }
);
