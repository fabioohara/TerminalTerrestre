import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { devError } from '../../utils/logger';
import { Bell, Check, RefreshCw, Filter } from 'lucide-react';

const Notifications = () => {
    const today = new Date().toISOString().split('T')[0];
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');

    const fetchNotifications = useCallback(async (fromVal, toVal) => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (fromVal) params.append('from', fromVal);
            if (toVal) params.append('to', toVal);
            const q = params.toString();
            const res = await api.get(q ? `/notifications?${q}` : '/notifications');
            setNotifications(res.data);
        } catch (error) {
            devError('Error cargando notificaciones', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchNotifications('', '');
    }, [fetchNotifications]);

    const markAsRead = async (id) => {
        try {
            await api.put(`/notifications/${id}/read`);
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
            window.dispatchEvent(new CustomEvent('notifications:invalidate'));
        } catch (error) {
            devError('Error marcando notificación', error);
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return d.toLocaleString('es-PE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const unreadCount = notifications.filter((n) => !n.is_read).length;

    return (
        <div className="card" style={{ padding: '2rem', maxWidth: '900px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Bell size={28} className="text-primary" />
                        Notificaciones del Sistema
                    </h2>
                    <p className="text-muted">Alertas y avisos importantes (anulaciones de tickets, etc.)</p>
                </div>
                <button className="btn btn-secondary" onClick={() => fetchNotifications(dateFrom, dateTo)} disabled={loading}>
                    <RefreshCw size={18} />
                    Actualizar
                </button>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    fetchNotifications(dateFrom, dateTo);
                }}
                style={{
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'flex-end',
                    flexWrap: 'wrap',
                    background: 'rgba(255,255,255,0.04)',
                    padding: '16px',
                    borderRadius: '8px',
                    marginBottom: '20px',
                }}
            >
                <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '12px' }}>Desde</label>
                    <input type="date" className="form-control" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ width: '160px' }} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '12px' }}>Hasta</label>
                    <input type="date" className="form-control" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ width: '160px' }} />
                </div>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Filter size={16} /> Aplicar filtro
                </button>
                <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                        setDateFrom('');
                        setDateTo('');
                        fetchNotifications('', '');
                    }}
                >
                    Limpiar fechas
                </button>
                <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                        setDateFrom(today);
                        setDateTo(today);
                        fetchNotifications(today, today);
                    }}
                >
                    Solo hoy
                </button>
            </form>

            {!loading && unreadCount > 0 && (
                <div
                    style={{
                        marginBottom: '16px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'rgba(255,193,7,0.12)',
                        border: '1px solid rgba(255,193,7,0.35)',
                        fontSize: '14px',
                    }}
                >
                    <strong style={{ color: 'var(--primary)' }}>{unreadCount}</strong> sin leer en esta lista. Las nuevas se resaltan; las leídas aparecen atenuadas.
                </div>
            )}

            {loading ? (
                <p className="text-muted" style={{ textAlign: 'center', padding: '40px' }}>
                    Cargando notificaciones...
                </p>
            ) : notifications.length === 0 ? (
                <div
                    style={{
                        textAlign: 'center',
                        padding: '60px 20px',
                        background: 'rgba(255,255,255,0.03)',
                        borderRadius: '12px',
                        border: '1px dashed rgba(255,255,255,0.1)',
                    }}
                >
                    <Bell size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
                    <p className="text-muted" style={{ fontSize: '15px' }}>
                        No hay notificaciones en el rango seleccionado.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {notifications.map((n) => {
                        const read = Boolean(n.is_read);
                        return (
                            <div
                                key={n.id}
                                style={{
                                    padding: '16px 20px',
                                    background: read ? 'rgba(255,255,255,0.02)' : 'rgba(255,193,7,0.08)',
                                    border: `1px solid ${read ? 'rgba(255,255,255,0.06)' : 'rgba(255,193,7,0.28)'}`,
                                    borderRadius: '10px',
                                    borderLeft: `4px solid ${read ? 'rgba(255,255,255,0.12)' : 'var(--primary)'}`,
                                    opacity: read ? 0.72 : 1,
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px', flexWrap: 'wrap' }}>
                                            <span
                                                style={{
                                                    fontSize: '11px',
                                                    fontWeight: 700,
                                                    letterSpacing: '0.04em',
                                                    padding: '3px 8px',
                                                    borderRadius: '6px',
                                                    background: read ? 'rgba(255,255,255,0.08)' : 'rgba(255,193,7,0.25)',
                                                    color: read ? 'rgba(255,255,255,0.55)' : 'var(--primary)',
                                                }}
                                            >
                                                {read ? 'LEÍDA' : 'NUEVA'}
                                            </span>
                                            <div style={{ fontWeight: '600', fontSize: '15px' }}>{n.title}</div>
                                        </div>
                                        <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5 }}>{n.message}</div>
                                        <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)', marginTop: '10px' }}>{formatDate(n.created_at)}</div>
                                    </div>
                                    {!read && (
                                        <button
                                            onClick={() => markAsRead(n.id)}
                                            className="btn btn-secondary"
                                            style={{ padding: '6px 12px', fontSize: '12px', whiteSpace: 'nowrap' }}
                                        >
                                            <Check size={14} /> Marcar leída
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default Notifications;
