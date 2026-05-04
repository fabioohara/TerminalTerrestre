import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTerminal } from '../../context/TerminalContext';
import api from '../../services/api';
import { devError } from '../../utils/logger';
import { LayoutDashboard, Ticket, Users, FileText, LogOut, ScanLine, Building, Car, UserCircle, MapPin, Bell, BellOff, MapPinned, Sun, Moon, Banknote, BarChart3 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { RUTAS } from '../../constants/rutas';
import logoAmerica from '../../assets/logoAmerica.webp';
import './Layout.css';

const A = RUTAS.ADMIN;

const Layout = () => {
    const { theme, toggleTheme } = useTheme();
    const { user, logout } = useAuth();
    const { activeTerminal } = useTerminal();
    const navigate = useNavigate();
    const location = useLocation();
    
    const [notifications, setNotifications] = useState([]);
    /** Solo iconos al trabajar en el contenido; al pasar el ratón por la barra se expande de nuevo. */
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    const fetchNotifications = useCallback(async () => {
        try {
            const res = await api.get('/notifications/unread');
            setNotifications(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            devError('Error fetching notifications', error);
        }
    }, []);

    useEffect(() => {
        if (user?.role !== 'admin') return;
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 60000);
        const onInvalidate = () => fetchNotifications();
        window.addEventListener('notifications:invalidate', onInvalidate);
        return () => {
            clearInterval(interval);
            window.removeEventListener('notifications:invalidate', onInvalidate);
        };
    }, [user?.role, fetchNotifications]);

    const handleLogout = () => {
        logout();
        navigate(RUTAS.INICIAR_SESION);
    };

    const navItems = [
        { path: RUTAS.PANEL, icon: <LayoutDashboard size={20} />, label: 'Panel', roles: ['admin', 'contador'] },
        { path: RUTAS.BOLETOS_NUEVO, icon: <Ticket size={20} />, label: 'Emitir ticket', roles: ['admin', 'cajero'] },
        { path: RUTAS.BOLETOS_ESCANEAR, icon: <ScanLine size={20} />, label: 'Validar llegada', roles: ['admin', 'cajero'] },
        { path: RUTAS.TICKETS, icon: <FileText size={20} />, label: 'Tickets', roles: ['admin', 'contador', 'cajero'] },
        { path: RUTAS.REPORTES, icon: <BarChart3 size={20} />, label: 'Reportes', roles: ['admin', 'contador'] },
        { path: A.NOTIFICACIONES, icon: <Bell size={20} />, label: 'Notificaciones', roles: ['admin'] },
        { path: A.USUARIOS, icon: <Users size={20} />, label: 'Usuarios', roles: ['admin'] },
        { path: A.EMPRESAS, icon: <Building size={20} />, label: 'Empresas', roles: ['admin'] },
        { path: A.CONDUCTORES, icon: <UserCircle size={20} />, label: 'Conductores', roles: ['admin'] },
        { path: A.VEHICULOS, icon: <Car size={20} />, label: 'Vehículos', roles: ['admin'] },
        { path: A.TERMINALES, icon: <MapPin size={20} />, label: 'Terminales', roles: ['admin'] },
        { path: A.PUNTOS_LLEGADA, icon: <MapPinned size={20} />, label: 'Puntos de llegada', roles: ['admin'] },
        {
            path: A.TARIFAS,
            icon: <Banknote size={20} />,
            label: 'Tarifario',
            roles: ['admin'],
            disabled: true,
            navBadge: 'Próximamente',
        },
    ];

    const pageTitle = useMemo(() => {
        const candidates = navItems
            .filter((i) => !i.disabled && i.roles.includes(user?.role))
            .sort((a, b) => b.path.length - a.path.length);
        const hit = candidates.find(
            (i) => location.pathname === i.path || (i.path !== RUTAS.PANEL && location.pathname.startsWith(i.path)),
        );
        if (hit) return hit.label;
        if (location.pathname === RUTAS.PANEL) return 'Panel';
        return 'Agencia América';
    }, [location.pathname, user?.role]);

    useEffect(() => {
        document.title = pageTitle === 'Agencia América' ? 'Agencia América' : `${pageTitle} · Agencia América`;
    }, [pageTitle]);

    const collapseSidebar = () => setSidebarCollapsed(true);
    const expandSidebar = () => setSidebarCollapsed(false);

    return (
        <div className={`layout-container${sidebarCollapsed ? ' layout-container--sidebar-collapsed' : ''}`}>
            <aside
                className={`sidebar${sidebarCollapsed ? ' sidebar--collapsed' : ''}`}
                onMouseEnter={expandSidebar}
            >
                <div className="sidebar-header">
                    {!sidebarCollapsed ? (
                        <div className="sidebar-brand">
                            <img src={logoAmerica} alt="" className="sidebar-brand-logo app-brand-logo" width={120} height={40} />
                            <div className="sidebar-brand-text">
                                <span className="sidebar-brand-name">
                                    <span className="sidebar-brand-name__line1">Agencia</span>{' '}
                                    <span className="sidebar-brand-name__accent">América</span>
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="sidebar-title-compact" title="Menú — pasar el ratón para expandir" aria-hidden>
                            <img src={logoAmerica} alt="" className="sidebar-brand-logo sidebar-brand-logo--compact app-brand-logo" width={44} height={44} />
                        </div>
                    )}
                </div>

                {/* Terminal asignada (solo cajero, solo lectura) */}
                {user?.role === 'cajero' && (
                    <div className="sidebar-cajero-terminal-wrap">
                        <div
                            className="sidebar-cajero-terminal-inner"
                            title={
                                sidebarCollapsed
                                    ? `${activeTerminal?.name || 'Sin asignar'}${activeTerminal?.city ? ` · ${activeTerminal.city}` : ''}`
                                    : undefined
                            }
                        >
                            <MapPin size={14} color="var(--primary)" />
                            <div className="sidebar-cajero-terminal-text">
                                <div className="sidebar-cajero-terminal-label">Su terminal</div>
                                <div className="sidebar-cajero-terminal-name">{activeTerminal?.name || 'Sin asignar'}</div>
                                {activeTerminal?.city && <div className="sidebar-cajero-terminal-city">{activeTerminal.city}</div>}
                            </div>
                        </div>
                    </div>
                )}

                <nav className="sidebar-nav">
                    {navItems.map((item) => {
                        if (!item.roles.includes(user?.role)) return null;

                        const isActive =
                            !item.disabled &&
                            (location.pathname === item.path ||
                                (item.path !== RUTAS.PANEL && location.pathname.startsWith(item.path)));

                        if (item.disabled) {
                            return (
                                <div
                                    key={item.path}
                                    className="nav-item nav-item--disabled"
                                    title={
                                        sidebarCollapsed
                                            ? `${item.label} — ${item.navBadge || 'no disponible'}`
                                            : 'Módulo en preparación; aún no está en uso operativo.'
                                    }
                                >
                                    {item.icon}
                                    <span>{item.label}</span>
                                    {item.navBadge && <span className="nav-item-badge">{item.navBadge}</span>}
                                </div>
                            );
                        }

                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={`nav-item ${isActive ? 'active' : ''}`}
                                title={sidebarCollapsed ? item.label : undefined}
                                onClick={collapseSidebar}
                            >
                                {item.icon}
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="sidebar-footer">
                    <div
                        className="user-info"
                        title={sidebarCollapsed ? `${user?.name} · ${user?.role}` : undefined}
                    >
                        <div className="user-avatar">{user?.name?.charAt(0) || 'U'}</div>
                        <div className="user-details">
                            <span className="user-name">{user?.name}</span>
                            <span className="user-role badge badge-active" style={{ marginTop: '4px' }}>
                                {user?.role === 'admin' ? 'Administrador' : user?.role === 'cajero' ? 'Cajero' : 'Contador'}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="btn-logout"
                        title={sidebarCollapsed ? 'Cerrar sesión' : undefined}
                    >
                        <LogOut size={18} />
                        <span>Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            <main className="main-content" onMouseEnter={collapseSidebar}>
                <header className="topbar">
                    <div className="topbar-title">{pageTitle}</div>
                    
                    <div className="topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        {user?.role === 'cajero' && activeTerminal && (
                            <div className="topbar-terminal-hint">
                                <MapPin size={14} color="var(--primary)" />
                                <span>{activeTerminal.name}</span>
                            </div>
                        )}

                        <button
                            type="button"
                            className="theme-toggle-btn"
                            onClick={toggleTheme}
                            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
                            aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
                        >
                            {theme === 'dark' ? <Sun size={20} strokeWidth={2} /> : <Moon size={20} strokeWidth={2} />}
                        </button>

                        {user?.role === 'admin' && (
                            <Link
                                to={A.NOTIFICACIONES}
                                className={notifications.length > 0 ? 'topbar-notif-link topbar-notif-link--pulse' : 'topbar-notif-link'}
                                style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: 'var(--text-main)', textDecoration: 'none',
                                    position: 'relative', padding: '6px', borderRadius: '8px', width: '40px', height: '40px',
                                    background: notifications.length > 0 ? 'rgba(255,193,7,0.15)' : 'transparent'
                                }}
                                title={notifications.length > 0 ? 'Tienes avisos sin leer — abrir Notificaciones' : 'Notificaciones'}
                            >
                                {notifications.length > 0 ? (
                                    <Bell size={20} className="text-primary" style={{ flexShrink: 0 }} />
                                ) : (
                                    <BellOff size={20} style={{ opacity: 0.55, flexShrink: 0 }} />
                                )}
                                {notifications.length > 0 && (
                                    <span style={{
                                        position: 'absolute', top: '-5px', right: '-5px', background: 'var(--danger)',
                                        color: 'white', fontSize: '10px', fontWeight: 'bold', padding: '2px 5px',
                                        borderRadius: '10px', minWidth: '18px', textAlign: 'center'
                                    }}>
                                        {notifications.length}
                                    </span>
                                )}
                            </Link>
                        )}
                    </div>
                </header>
                <div className="content-area">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default Layout;
