import axios from 'axios';
import { RUTAS } from '../constants/rutas';

const api = axios.create({
    baseURL: '/api', // Usar el proxy configurado en vite.config.mjs
    headers: {
        'Content-Type': 'application/json'
    }
});

// Interceptor para agregar el Token JWT a todas las peticiones
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Interceptor de respuesta: logout automático ante 401 (token expirado/inválido)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.dispatchEvent(new CustomEvent('auth:sessionExpired'));
            window.location.assign(RUTAS.INICIAR_SESION);
            return Promise.reject(error);
        }
        return Promise.reject(error);
    }
);

export default api;
