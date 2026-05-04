import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../services/api';
import { devError } from '../utils/logger';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const checkAuth = () => {
            const token = localStorage.getItem('token');
            const storedUser = localStorage.getItem('user');
            
            if (token && storedUser) {
                try {
                    setUser(JSON.parse(storedUser));
                } catch (e) {
                    devError("Error parsing user data", e);
                    logout();
                }
            }
            setLoading(false);
        };
        
        checkAuth();
    }, []);

    const login = async (username, password) => {
        try {
            const response = await api.post('/auth/login', { username, password });
            const { token, user: userData } = response.data;
            
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(userData));
            
            setUser(userData);
            return { success: true };
        } catch (error) {
            const status = error.response?.status;
            const data = error.response?.data;
            if (status === 503) {
                return {
                    success: false,
                    message:
                        'El sistema no puede acceder a la base de datos (fallo en el servidor). No es que el usuario no exista o la contraseña sea mala; revisa la configuración MySQL en el hosting.',
                };
            }
            if (status === 401) {
                return {
                    success: false,
                    message: data?.message || 'Usuario o contraseña incorrectos.',
                };
            }
            return {
                success: false,
                message: data?.message || 'No se pudo iniciar sesión. Intenta de nuevo.',
            };
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading, isAuthenticated: !!user }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
