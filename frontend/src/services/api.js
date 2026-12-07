import axios from 'axios';

const baseURL = "http://127.0.0.1:8000/api" || "https://taiga-replica-asw.onrender.com/api";

const api = axios.create({
  baseURL,
  timeout: 10000,
});

api.interceptors.request.use(
  (config) => {
    const apiKey = localStorage.getItem('api_key');



    if (apiKey) {
      config.headers['X-API-KEY'] = apiKey;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;