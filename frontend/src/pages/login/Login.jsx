import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { LogIn, Sun, Moon } from 'lucide-react';
import logoAmerica from '../../assets/logoAmerica.webp';
import { useToast } from '../../context/ToastContext';
import './Login.css';

const Login = () => {
    const { theme, toggleTheme } = useTheme();
    const toast = useToast();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    
    const { login } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const prev = document.title;
        document.title = 'Iniciar sesión · Agencia América';
        return () => {
            document.title = prev;
        };
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);

        const result = await login(username, password);
        
        if (result.success) {
            navigate('/');
        } else {
            toast.error(result.message || 'Usuario o contraseña incorrectos');
        }
        
        setIsLoading(false);
    };

    return (
        <div className="login-container">
            <button
                type="button"
                className="theme-toggle-btn login-theme-toggle"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
                aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
            >
                {theme === 'dark' ? <Sun size={20} strokeWidth={2} /> : <Moon size={20} strokeWidth={2} />}
            </button>
            <div className="login-overlay"></div>
            <div className="login-card">
                <div className="login-header">
                    <img src={logoAmerica} alt="" className="login-brand-logo app-brand-logo" width={300} height={90} />
                    <p className="text-muted login-header__tagline">Agencia América</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                    <div className="form-group">
                        <label>Usuario</label>
                        <input 
                            type="text" 
                            className="form-control" 
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Ingrese su usuario"
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label>Contraseña</label>
                        <input 
                            type="password" 
                            className="form-control" 
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Ingrese su contraseña"
                            required
                        />
                    </div>

                    <button 
                        type="submit" 
                        className="btn btn-primary btn-login" 
                        disabled={isLoading}
                    >
                        {isLoading ? 'Accediendo...' : (
                            <>
                                <LogIn size={20} />
                                <span>Iniciar Sesión</span>
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Login;
