import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DollarSign, Ticket, TrendingUp, Activity } from 'lucide-react';
import './Dashboard.css';

const Dashboard = () => {
    const toast = useToast();
    const { user } = useAuth();
    const [period, setPeriod] = useState('day');
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const response = await api.get(`/reports/dashboard?period=${period}`);
                setStats(response.data);
            } catch (err) {
                toast.error('Error al cargar datos del dashboard');
            } finally {
                setLoading(false);
            }
        };

        setLoading(true);
        fetchDashboardData();
        const interval = setInterval(fetchDashboardData, 300000);
        return () => clearInterval(interval);
    }, [period, toast]);

    if (loading && !stats) {
        return (
            <div className="dashboard-loading">
                <Activity className="spinner text-primary" size={48} />
                <h2>Cargando estadísticas...</h2>
            </div>
        );
    }

    if (!stats) {
        return (
            <div className="dashboard-container" style={{ padding: '2rem' }}>
                <p className="text-muted">No hay datos del panel en este momento.</p>
            </div>
        );
    }

    const formatMoney = (amount) =>
        new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(amount || 0);

    const periodLabel =
        period === 'day' ? 'del día' : period === 'week' ? 'de la semana' : 'del mes (calendario)';
    const tripsMax = Math.max(stats?.period_trips || 0, 1);

    return (
        <div className="dashboard-container">
            <div className="header-actions" style={{ flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h1>Hola, {user?.name}</h1>
                    <p className="text-muted">Resumen operativo {periodLabel}.</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span className="text-muted" style={{ fontSize: '13px' }}>Período:</span>
                    {[
                        { id: 'day', label: 'Día' },
                        { id: 'week', label: 'Semana' },
                        { id: 'month', label: 'Mes' },
                    ].map((p) => (
                        <button
                            key={p.id}
                            type="button"
                            className={`btn ${period === p.id ? 'btn-primary' : 'btn-secondary'}`}
                            style={{ padding: '6px 14px', fontSize: '13px' }}
                            onClick={() => setPeriod(p.id)}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon-wrapper bg-primary-soft">
                        <DollarSign size={24} className="text-primary" />
                    </div>
                    <div className="stat-content">
                        <p className="stat-label">Recaudación {periodLabel}</p>
                        <h2 className="stat-value">{formatMoney(stats?.period_sales)}</h2>
                        <span className="stat-indicator positive">
                            <TrendingUp size={16} /> {stats?.range?.start} — {stats?.range?.end}
                        </span>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon-wrapper bg-info-soft">
                        <Ticket size={24} className="text-info" />
                    </div>
                    <div className="stat-content">
                        <p className="stat-label">Tickets emitidos {periodLabel}</p>
                        <h2 className="stat-value">{stats?.period_trips || 0} viajes</h2>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon-wrapper bg-success-soft">
                        <TrendingUp size={24} className="text-success" />
                    </div>
                    <div className="stat-content">
                        <p className="stat-label">Recaudación del mes calendario</p>
                        <h2 className="stat-value">{formatMoney(stats?.month_sales)}</h2>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon-wrapper bg-warning-soft">
                        <Activity size={24} className="text-warning" />
                    </div>
                    <div className="stat-content">
                        <p className="stat-label">Recaudación del año</p>
                        <h2 className="stat-value">{formatMoney(stats?.year_sales)}</h2>
                    </div>
                </div>
            </div>

            <div className="dashboard-charts-grid">
                <div className="card chart-card">
                    <h3>
                        <Activity size={20} className="inline-icon text-primary" /> Por terminal
                    </h3>
                    <div className="terminal-stats-list">
                        {stats?.by_terminal?.length > 0 ? (
                            stats.by_terminal.map((term, index) => (
                                <div key={index} className="terminal-stat-item">
                                    <div className="terminal-name">{term.departure_terminal || 'Sin asignar'}</div>
                                    <div className="terminal-count">{term.count} viajes</div>
                                    <div className="terminal-bar-container">
                                        <div
                                            className="terminal-bar-fill"
                                            style={{ width: `${(term.count / tripsMax) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-muted py-2">Sin datos en el período.</p>
                        )}
                    </div>
                </div>

                <div className="card chart-card">
                    <h3>
                        <Ticket size={20} className="inline-icon text-info" /> Por conductor y vehículo
                    </h3>
                    <div className="terminal-stats-list">
                        {stats?.by_driver?.length > 0 ? (
                            stats.by_driver.map((item, index) => (
                                <div key={`d-${index}`} className="terminal-stat-item">
                                    <div className="terminal-name">
                                        {item.driver_name}
                                        <span className="dashboard-driver-plate">Placa: {item.plate}</span>
                                    </div>
                                    <div className="terminal-count">{item.count} viajes</div>
                                    <div className="terminal-bar-container">
                                        <div
                                            className="terminal-bar-fill"
                                            style={{ width: `${(item.count / tripsMax) * 100}%`, background: '#00BCD4' }}
                                        />
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-muted py-2">Sin datos en el período.</p>
                        )}
                    </div>
                </div>

                <div className="card chart-card">
                    <h3>
                        <TrendingUp size={20} className="inline-icon text-primary" /> Por empresa
                    </h3>
                    <div className="terminal-stats-list">
                        {stats?.by_company?.length > 0 ? (
                            stats.by_company.map((item, index) => (
                                <div key={`c-${index}`} className="terminal-stat-item">
                                    <div className="terminal-name">{item.company}</div>
                                    <div className="terminal-count">{item.count} viajes</div>
                                    <div className="terminal-bar-container">
                                        <div
                                            className="terminal-bar-fill"
                                            style={{ width: `${(item.count / tripsMax) * 100}%`, background: '#FFD700' }}
                                        />
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-muted py-2">Sin datos o sin empresa indicada.</p>
                        )}
                    </div>
                </div>

                <div className="card chart-card" style={{ gridColumn: '1 / -1' }}>
                    <h3>
                        <DollarSign size={20} className="inline-icon text-success" /> Recaudación por cajero (período)
                    </h3>
                    <div className="dashboard-cashier-section" style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                        {stats?.by_cashier?.length > 0 ? (
                            stats.by_cashier.map((item, index) => (
                                <div
                                    key={`cash-${index}`}
                                    className="dashboard-cashier-card"
                                    style={{
                                        padding: '18px 20px',
                                        background: 'rgba(0,0,0,0.2)',
                                        borderRadius: '8px',
                                        flex: '1 1 200px',
                                    }}
                                >
                                    <div className="dashboard-cashier-name">{item.cashier_name}</div>
                                    <div className="dashboard-cashier-total">{formatMoney(item.total)}</div>
                                </div>
                            ))
                        ) : (
                            <p className="text-muted py-2">Sin datos de cajeros en el período.</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
