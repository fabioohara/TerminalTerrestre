import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { RUTAS } from '../../constants/rutas';
import { devError } from '../../utils/logger';
import { useToast } from '../../context/ToastContext';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import { BarChart3, CalendarRange, TrendingUp, Ticket, CalendarDays, Building2 } from 'lucide-react';
import '../dashboard/Dashboard.css';
import './IncomeReports.css';

const fmtMoney = (v) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 }).format(Number(v) || 0);

export default function IncomeReports() {
    const toast = useToast();
    const today = new Date().toISOString().split('T')[0];
    const [preset, setPreset] = useState('month');
    const [customStart, setCustomStart] = useState(today.slice(0, 8) + '01');
    const [customEnd, setCustomEnd] = useState(today);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    const queryKey = useMemo(() => {
        if (preset === 'custom') return `custom|${customStart}|${customEnd}`;
        return preset;
    }, [preset, customStart, customEnd]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setLoading(true);
            try {
                const params = new URLSearchParams({ preset });
                if (preset === 'custom') {
                    params.set('start', customStart);
                    params.set('end', customEnd);
                }
                const res = await api.get(`/reports/income?${params.toString()}`);
                if (!cancelled) setData(res.data);
            } catch (e) {
                if (!cancelled) {
                    toast.error(e.response?.data?.message || 'No se pudo cargar el reporte de ingresos.');
                    devError('income report', e);
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryKey, preset, customStart, customEnd, toast]);

    const chartData = useMemo(() => {
        if (!data?.byDay?.length) return [];
        return data.byDay.map((d) => ({
            fecha: d.date,
            ingresos: Number(d.amount) || 0,
        }));
    }, [data]);

    const terminalChart = useMemo(() => {
        if (!data?.byTerminal?.length) return [];
        return data.byTerminal.map((t) => ({
            nombre: t.terminal || '—',
            ingresos: Number(t.amount) || 0,
        }));
    }, [data]);

    const kpiDerived = useMemo(() => {
        if (!data) return null;
        const total = Number(data.total) || 0;
        const ticketCount = Number(data.ticket_count) || 0;
        const avgTicket = ticketCount > 0 ? total / ticketCount : 0;
        const days = data.byDay || [];
        let peakDay = null;
        for (const d of days) {
            const a = Number(d.amount) || 0;
            if (!peakDay || a > peakDay.amount) peakDay = { date: d.date, amount: a };
        }
        const terms = data.byTerminal || [];
        const leader =
            terms[0] != null
                ? { name: terms[0].terminal || '—', amount: Number(terms[0].amount) || 0 }
                : null;
        return { avgTicket, peakDay, leader, ticketCount };
    }, [data]);

    const terminalTableRows = useMemo(() => {
        if (!data?.byTerminal?.length) return [];
        const total = Number(data.total) || 0;
        return data.byTerminal.map((t) => ({
            terminal: t.terminal || '—',
            amount: Number(t.amount) || 0,
            pct: total > 0 ? ((Number(t.amount) || 0) / total) * 100 : 0,
        }));
    }, [data]);

    return (
        <div className="card income-reports-page" style={{ padding: '2rem' }}>
            <header className="income-reports-header">
                <h2 className="income-reports-header__title">
                    <BarChart3 size={28} className="text-primary" aria-hidden />
                    Reportes de ingresos
                </h2>
                <p className="text-muted income-reports-header__lead">
                    Vista para contaduría: recaudación por día en el rango y desglose por terminal de origen.{' '}
                    <Link to={RUTAS.TICKETS} className="text-primary" style={{ fontWeight: 600 }}>
                        Ir al listado de tickets
                    </Link>
                </p>
            </header>

            <div className="income-reports-toolbar">
                <span className="text-muted" style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CalendarRange size={16} /> Período:
                </span>
                {[
                    { id: 'day', label: 'Hoy' },
                    { id: 'month', label: 'Mes actual' },
                    { id: 'year', label: 'Año actual' },
                    { id: 'custom', label: 'Personalizado' },
                ].map((p) => (
                    <button
                        key={p.id}
                        type="button"
                        className={`btn ${preset === p.id ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '6px 14px', fontSize: '13px' }}
                        onClick={() => setPreset(p.id)}
                    >
                        {p.label}
                    </button>
                ))}
                {preset === 'custom' && (
                    <div className="income-reports-custom-dates">
                        <input type="date" className="form-control" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
                        <span className="text-muted">—</span>
                        <input type="date" className="form-control" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
                    </div>
                )}
            </div>

            {loading && !data ? (
                <div style={{ textAlign: 'center', padding: '48px' }} className="text-muted">
                    Cargando datos…
                </div>
            ) : data ? (
                <>
                    <p className="income-reports-range-caption text-muted">
                        Período: <strong>{data.range?.start}</strong> — <strong>{data.range?.end}</strong>
                    </p>

                    {kpiDerived && (
                        <div className="income-kpi-grid" role="region" aria-label="Indicadores del período">
                            <div className="income-kpi-card income-kpi-card--accent">
                                <TrendingUp size={20} className="income-kpi-card__icon text-primary" aria-hidden />
                                <div className="income-kpi-card__body">
                                    <span className="income-kpi-card__label">Total recaudado</span>
                                    <span className="income-kpi-card__value">{fmtMoney(data.total)}</span>
                                </div>
                            </div>
                            <div className="income-kpi-card">
                                <Ticket size={20} className="income-kpi-card__icon text-primary" aria-hidden />
                                <div className="income-kpi-card__body">
                                    <span className="income-kpi-card__label">Tickets (no anulados)</span>
                                    <span className="income-kpi-card__value income-kpi-card__value--num">
                                        {kpiDerived.ticketCount}
                                    </span>
                                </div>
                            </div>
                            <div className="income-kpi-card">
                                <BarChart3 size={20} className="income-kpi-card__icon text-primary" aria-hidden />
                                <div className="income-kpi-card__body">
                                    <span className="income-kpi-card__label">Promedio por ticket</span>
                                    <span className="income-kpi-card__value">{fmtMoney(kpiDerived.avgTicket)}</span>
                                </div>
                            </div>
                            <div className="income-kpi-card">
                                <CalendarDays size={20} className="income-kpi-card__icon text-primary" aria-hidden />
                                <div className="income-kpi-card__body">
                                    <span className="income-kpi-card__label">Mejor día</span>
                                    <span className="income-kpi-card__value income-kpi-card__value--stack">
                                        {kpiDerived.peakDay ? (
                                            <>
                                                <span className="income-kpi-card__sub">{kpiDerived.peakDay.date}</span>
                                                <span>{fmtMoney(kpiDerived.peakDay.amount)}</span>
                                            </>
                                        ) : (
                                            <span className="text-muted">Sin datos</span>
                                        )}
                                    </span>
                                </div>
                            </div>
                            <div className="income-kpi-card">
                                <Building2 size={20} className="income-kpi-card__icon text-primary" aria-hidden />
                                <div className="income-kpi-card__body">
                                    <span className="income-kpi-card__label">Terminal líder</span>
                                    <span className="income-kpi-card__value income-kpi-card__value--stack">
                                        {kpiDerived.leader ? (
                                            <>
                                                <span className="income-kpi-card__sub">{kpiDerived.leader.name}</span>
                                                <span>{fmtMoney(kpiDerived.leader.amount)}</span>
                                            </>
                                        ) : (
                                            <span className="text-muted">Sin datos</span>
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {terminalTableRows.length > 0 && (
                        <details className="income-reports-details">
                            <summary className="income-reports-details__summary">Desglose numérico por terminal</summary>
                            <div className="income-table-wrap">
                                <table className="income-table">
                                    <thead>
                                        <tr>
                                            <th>Terminal</th>
                                            <th className="income-table__num">Ingresos</th>
                                            <th className="income-table__num">% del total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {terminalTableRows.map((row) => (
                                            <tr key={row.terminal}>
                                                <td>{row.terminal}</td>
                                                <td className="income-table__num">{fmtMoney(row.amount)}</td>
                                                <td className="income-table__num">{row.pct.toFixed(1)}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </details>
                    )}

                    <div className="income-reports-charts">
                        <div className="income-chart-card">
                            <h3>Ingresos por día</h3>
                            {chartData.length === 0 ? (
                                <p className="text-muted" style={{ padding: '24px' }}>
                                    No hay tickets con cobro en este rango (excl. anulados).
                                </p>
                            ) : (
                                <div className="income-chart-wrap">
                                    <ResponsiveContainer width="100%" height={320}>
                                        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} />
                                            <XAxis dataKey="fecha" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                                            <YAxis
                                                tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                                                tickFormatter={(v) => `S/${Math.round(v)}`}
                                            />
                                            <Tooltip
                                                formatter={(value) => [fmtMoney(value), 'Ingresos']}
                                                labelFormatter={(l) => `Fecha: ${l}`}
                                                contentStyle={{
                                                    background: 'var(--bg-secondary)',
                                                    border: '1px solid var(--border-color)',
                                                    color: 'var(--text-main)',
                                                }}
                                            />
                                            <Bar dataKey="ingresos" name="Ingresos (S/)" fill="var(--primary-color)" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>

                        <div className="income-chart-card">
                            <h3>Por terminal de origen</h3>
                            {terminalChart.length === 0 ? (
                                <p className="text-muted" style={{ padding: '24px' }}>Sin datos en el rango.</p>
                            ) : (
                                <div className="income-chart-wrap">
                                    <ResponsiveContainer width="100%" height={320}>
                                        <BarChart
                                            data={terminalChart}
                                            layout="vertical"
                                            margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} />
                                            <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={(v) => `S/${v}`} />
                                            <YAxis type="category" dataKey="nombre" width={120} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                                            <Tooltip
                                                formatter={(value) => [fmtMoney(value), 'Ingresos']}
                                                contentStyle={{
                                                    background: 'var(--bg-secondary)',
                                                    border: '1px solid var(--border-color)',
                                                    color: 'var(--text-main)',
                                                }}
                                            />
                                            <Bar dataKey="ingresos" name="Ingresos" fill="#22c55e" radius={[0, 4, 4, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : null}
        </div>
    );
}
