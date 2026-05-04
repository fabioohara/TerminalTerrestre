import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { devError } from '../../utils/logger';
import { Download, Filter, RefreshCw, Printer, X, ListOrdered, Eye } from 'lucide-react';
import logoAmerica from '../../assets/logoAmerica.webp';
import { printTicket, getTicketSalidaText, getTicketLlegadaText, formatPagoLlamadorSoles } from '../../utils/printTicket';
import { formatPlateDisplay } from '../../utils/platePeru';
import '../dashboard/Dashboard.css';
import './Reports.css';

const STATUS_LABEL = { active: 'EN VIAJE', used: 'COMPLETADO', voided: 'ANULADO' };
const STATUS_LABEL_LONG = { active: 'En viaje', used: 'Completado', voided: 'Anulado' };

function TicketSummaryModal({ ticket, onClose }) {
    if (!ticket) return null;
    const correl = ticket.correlative_number != null ? String(ticket.correlative_number) : '—';
    const plateShown = ticket.plate ? formatPlateDisplay(ticket.plate) : '--';
    const salidaTxt = getTicketSalidaText(ticket);
    const llegadaTxt = getTicketLlegadaText(ticket);
    const pagoLlamadorRaw =
        ticket.pago_llamador != null && String(ticket.pago_llamador).trim() !== ''
            ? String(ticket.pago_llamador).trim()
            : ticket._pagoLlamador != null && String(ticket._pagoLlamador).trim() !== ''
              ? String(ticket._pagoLlamador).trim()
              : null;
    const pagoLlamadorFormatted = pagoLlamadorRaw != null ? formatPagoLlamadorSoles(pagoLlamadorRaw) : null;
    const amountNum = parseFloat(ticket.amount_charged || 0);

    return (
        <div className="ticket-summary-backdrop" role="dialog" aria-modal="true" aria-labelledby="ticket-summary-title" onClick={onClose}>
            <div className="ticket-summary-modal" onClick={(e) => e.stopPropagation()}>
                <div className="ticket-summary-modal__head">
                    <h3 id="ticket-summary-title">Resumen del ticket</h3>
                    <button type="button" className="ticket-summary-modal__close" onClick={onClose} title="Cerrar" aria-label="Cerrar">
                        <X size={22} strokeWidth={2.5} />
                    </button>
                </div>
                <div className="ticket-summary-body">
                    <div className="ticket-summary-brand">
                        <img src={logoAmerica} alt="" className="ticket-summary-brand-logo app-brand-logo" width={200} height={60} />
                    </div>
                    <div className="ticket-summary-row">
                        <span className="lbl">N° correlativo:</span>
                        <span>{correl}</span>
                    </div>
                    <div className="ticket-summary-code">{ticket.code}</div>
                    <div className="ticket-summary-divider" />
                    <div className="ticket-summary-row ticket-summary-row--stack">
                        <span className="lbl">Origen:</span>
                        <span>{salidaTxt}</span>
                    </div>
                    <div className="ticket-summary-row ticket-summary-row--stack">
                        <span className="lbl">Llegada:</span>
                        <span>{llegadaTxt}</span>
                    </div>
                    <div className="ticket-summary-divider" />
                    <div className="ticket-summary-row">
                        <span className="lbl">Placa:</span>
                        <span>{plateShown}</span>
                    </div>
                    <div className="ticket-summary-row">
                        <span className="lbl">Empresa:</span>
                        <span>{ticket.company || 'Independiente'}</span>
                    </div>
                    <div className="ticket-summary-row">
                        <span className="lbl">Conductor:</span>
                        <span>{ticket.driver_name || '--'}</span>
                    </div>
                    <div className="ticket-summary-row">
                        <span className="lbl">Apelativo:</span>
                        <span>{ticket.driver_nickname || '--'}</span>
                    </div>
                    <div className="ticket-summary-divider" />
                    <div className="ticket-summary-row">
                        <span className="lbl">Tipo:</span>
                        <span>{ticket.vehicle_type || '--'}</span>
                    </div>
                    <div className="ticket-summary-row">
                        <span className="lbl">Pasajeros:</span>
                        <span>{ticket.passengers != null && ticket.passengers !== '' ? ticket.passengers : '—'}</span>
                    </div>
                    <div className="ticket-summary-divider" />
                    <div className="ticket-summary-row">
                        <span className="lbl">Fecha:</span>
                        <span>{ticket.departure_date || '--'}</span>
                    </div>
                    <div className="ticket-summary-row">
                        <span className="lbl">Hora:</span>
                        <span>{ticket.departure_time || '--'}</span>
                    </div>
                    {pagoLlamadorFormatted && (
                        <>
                            <div className="ticket-summary-divider" />
                            <div className="ticket-summary-row ticket-summary-row--money">
                                <span className="lbl">Pago llamador:</span>
                                <span>{pagoLlamadorFormatted}</span>
                            </div>
                        </>
                    )}
                    <div className="ticket-summary-divider" />
                    <div className="ticket-summary-amount">S/ {amountNum.toFixed(2)}</div>
                    <div className="ticket-summary-foot">
                        <p>Ticket de uso interno para canjear con un comprobante de pago</p>
                        <p className="ticket-summary-foot-time">{new Date().toLocaleString('es-PE')}</p>
                    </div>

                    <div className="ticket-summary-extra">
                        <p>
                            <strong>Estado:</strong> {STATUS_LABEL_LONG[ticket.status] || ticket.status}
                        </p>
                        {ticket.status === 'used' && (
                            <>
                                {ticket.arrival_terminal && (
                                    <p>
                                        <strong>Terminal llegada:</strong> {ticket.arrival_terminal}
                                    </p>
                                )}
                                {ticket.arrival_date && (
                                    <p>
                                        <strong>Fecha / hora llegada:</strong> {ticket.arrival_date}
                                    </p>
                                )}
                            </>
                        )}
                        {ticket.status === 'voided' && ticket.void_reason && (
                            <p>
                                <strong>Motivo anulación:</strong> {ticket.void_reason}
                            </p>
                        )}
                    </div>

                    <div style={{ marginTop: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-primary" style={{ flex: 1, minWidth: '140px' }} onClick={() => printTicket(ticket)}>
                            <Printer size={18} /> Imprimir
                        </button>
                        <button type="button" className="btn btn-secondary" style={{ flex: 1, minWidth: '120px' }} onClick={onClose}>
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

const Reports = () => {
    const toast = useToast();
    const { user } = useAuth();
    const today = new Date().toISOString().split('T')[0];
    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({ startDate: today, endDate: today, status: '' });

    const [voidTarget, setVoidTarget] = useState(null);
    const [voidReason, setVoidReason] = useState('');
    const [isVoiding, setIsVoiding] = useState(false);

    const [detailTicket, setDetailTicket] = useState(null);

    useEffect(() => {
        fetchTickets();
    }, []);

    const fetchTickets = async (customFilters) => {
        setLoading(true);
        try {
            const f = customFilters || filters;
            const params = new URLSearchParams();
            if (f.startDate) params.append('startDate', f.startDate);
            if (f.endDate) params.append('endDate', f.endDate);
            if (f.status) params.append('status', f.status);

            const response = await api.get(`/reports/detailed?${params.toString()}`);
            setTickets(response.data);
        } catch (error) {
            devError('Error al cargar reportes:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleVoidTicket = async (e) => {
        e.preventDefault();
        if (user?.role === 'cajero' && !voidReason.trim()) return;

        setIsVoiding(true);
        try {
            await api.post('/tickets/void', {
                code: voidTarget.code,
                void_reason: voidReason,
            });
            setVoidTarget(null);
            setVoidReason('');
            fetchTickets();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error al anular ticket');
        } finally {
            setIsVoiding(false);
        }
    };

    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
    };

    const handleApplyFilters = (e) => {
        e.preventDefault();
        fetchTickets(filters);
    };

    const exportCSV = () => {
        if (tickets.length === 0) return;
        const headers = [
            'Código',
            'Fecha',
            'Hora',
            'Placa',
            'Terminal Origen',
            'Empresa',
            'Conductor',
            'Apelativo',
            'Tipo',
            'Pasajeros',
            'Monto',
            'Estado',
            'Terminal Llegada',
            'Fecha Llegada',
            'Motivo Anulación',
        ];
        const rows = tickets.map((t) => [
            t.code,
            t.departure_date,
            t.departure_time,
            t.plate,
            t.departure_terminal || '',
            t.company || 'Independiente',
            t.driver_name,
            t.driver_nickname || '',
            t.vehicle_type,
            t.passengers || 0,
            t.amount_charged,
            STATUS_LABEL[t.status] || t.status,
            t.arrival_terminal || '',
            t.arrival_date || '',
            t.void_reason || '',
        ]);
        const csvContent =
            'sep=;\n' +
            [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `reporte_${filters.startDate || 'completo'}_${filters.endDate || ''}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const formatMoney = (amount) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(amount || 0);

    const totalAmount = tickets.filter((t) => t.status !== 'voided').reduce((sum, t) => sum + parseFloat(t.amount_charged || 0), 0);

    const canExportCsv = user?.role === 'admin' || user?.role === 'contador';

    return (
        <div className="card" style={{ padding: '2rem' }}>
            {detailTicket && <TicketSummaryModal ticket={detailTicket} onClose={() => setDetailTicket(null)} />}

            {voidTarget && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.8)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999,
                    }}
                >
                    <div className="card" style={{ width: '400px', padding: '30px', border: '1px solid var(--danger)' }}>
                        <h3 style={{ color: 'var(--danger)', marginBottom: '15px' }}>Anular Ticket {voidTarget.code}</h3>
                        <p className="text-muted" style={{ fontSize: '14px', marginBottom: '20px' }}>
                            {user?.role === 'cajero'
                                ? 'Debe indicar el motivo. Esta acción notificará al administrador.'
                                : 'Esta acción notificará al administrador. (Opcional: indicar motivo)'}
                        </p>

                        <form onSubmit={handleVoidTicket}>
                            <div className="form-group">
                                <label>Motivo de la anulación {user?.role === 'cajero' ? '*' : '(opcional)'}</label>
                                <textarea
                                    className="form-control"
                                    rows="3"
                                    required={user?.role === 'cajero'}
                                    placeholder={
                                        user?.role === 'cajero' ? 'Ej: Error en datos del conductor...' : 'Ej: Anulado por administrador...'
                                    }
                                    value={voidReason}
                                    onChange={(e) => setVoidReason(e.target.value)}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setVoidTarget(null)}>
                                    Cancelar
                                </button>
                                <button type="submit" className="btn" disabled={isVoiding} style={{ flex: 2, background: 'var(--danger)', color: 'white' }}>
                                    {isVoiding ? 'Anulando...' : 'Confirmar Anulación'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                            <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <ListOrdered size={26} className="text-primary" /> Tickets
                            </h2>
                            <p className="text-muted">
                                {canExportCsv
                                    ? 'Registro y gestión de tickets: filtros, exportación CSV, anulación y reimpresión.'
                                    : 'Registro y gestión de tickets: filtros, anulación y reimpresión.'}
                            </p>
                        </div>
                        {canExportCsv && (
                            <button className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={exportCSV}>
                                <Download size={18} /> Exportar CSV
                            </button>
                        )}
                    </div>

                    <form onSubmit={handleApplyFilters} className="reports-filters-bar">
                        <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: '12px' }}>Fecha Inicio</label>
                            <input
                                type="date"
                                className="form-control"
                                name="startDate"
                                value={filters.startDate}
                                onChange={handleFilterChange}
                                style={{ width: '160px' }}
                            />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: '12px' }}>Fecha Fin</label>
                            <input
                                type="date"
                                className="form-control"
                                name="endDate"
                                value={filters.endDate}
                                onChange={handleFilterChange}
                                style={{ width: '160px' }}
                            />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                            <label style={{ fontSize: '12px' }}>Estado</label>
                            <select
                                className="form-control form-select-enhanced"
                                name="status"
                                value={filters.status}
                                onChange={handleFilterChange}
                                style={{ width: '200px' }}
                            >
                                <option value="">Todos</option>
                                <option value="active">En viaje</option>
                                <option value="used">Completado</option>
                                <option value="voided">Anulado</option>
                            </select>
                        </div>
                        <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Filter size={16} /> Filtrar
                        </button>
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                                const f = { startDate: '', endDate: '', status: '' };
                                setFilters(f);
                                fetchTickets(f);
                            }}
                        >
                            <RefreshCw size={16} /> Todo
                        </button>
                    </form>

                    {!loading && tickets.length > 0 && (
                        <div className="reports-kpi-row">
                            <div className="reports-kpi reports-kpi--accent">
                                <div className="reports-kpi__label">Total Recaudado</div>
                                <div className="reports-kpi__value">{formatMoney(totalAmount)}</div>
                            </div>
                            <div className="reports-kpi">
                                <div className="reports-kpi__label">Total Tickets</div>
                                <div className="reports-kpi__value">{tickets.length}</div>
                            </div>
                            <div className="reports-kpi reports-kpi--success">
                                <div className="reports-kpi__label">Completados</div>
                                <div className="reports-kpi__value">{tickets.filter((t) => t.status === 'used').length}</div>
                            </div>
                            <div className="reports-kpi reports-kpi--amber">
                                <div className="reports-kpi__label">En Viaje</div>
                                <div className="reports-kpi__value">{tickets.filter((t) => t.status === 'active').length}</div>
                            </div>
                        </div>
                    )}

                    {loading ? (
                        <div style={{ textAlign: 'center', padding: '40px' }}>Cargando reporte...</div>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table className="reports-table">
                                <thead>
                                    <tr>
                                        {['Código', 'Fecha · Hora', 'Conductor', 'Placa', 'Monto', 'Estado', 'Sustento', ''].map((h) => (
                                            <th key={h}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {tickets.length > 0 ? (
                                        tickets.map((t) => (
                                            <tr key={t.id} className={t.status === 'voided' ? 'reports-row--voided' : ''}>
                                                <td style={{ fontWeight: 'bold', fontFamily: 'monospace', letterSpacing: '1px' }}>{t.code}</td>
                                                <td>
                                                    <div>{t.departure_date}</div>
                                                    <div className="reports-subtle">{t.departure_time}</div>
                                                </td>
                                                <td>
                                                    <div>{t.driver_name}</div>
                                                    {t.driver_nickname && <div className="reports-subtle">&quot;{t.driver_nickname}&quot;</div>}
                                                </td>
                                                <td style={{ fontWeight: 'bold' }}>{t.plate}</td>
                                                <td
                                                    style={{
                                                        color: t.status === 'voided' ? 'var(--text-muted)' : 'var(--success)',
                                                        fontWeight: 'bold',
                                                    }}
                                                >
                                                    {t.status === 'voided' ? <s>{formatMoney(t.amount_charged)}</s> : formatMoney(t.amount_charged)}
                                                </td>
                                                <td>
                                                    <span className={`report-status-pill report-status-pill--${t.status || 'active'}`}>
                                                        {STATUS_LABEL[t.status] || t.status}
                                                    </span>
                                                </td>
                                                <td style={{ maxWidth: '150px' }}>
                                                    {t.void_reason ? (
                                                        <div
                                                            style={{
                                                                fontSize: '11px',
                                                                color: 'var(--text-muted)',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                                whiteSpace: 'nowrap',
                                                            }}
                                                            title={t.void_reason}
                                                        >
                                                            {t.void_reason}
                                                        </div>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                                        <button
                                                            type="button"
                                                            title="Ver resumen"
                                                            className="btn btn-secondary"
                                                            style={{ padding: '4px 8px' }}
                                                            onClick={() => setDetailTicket(t)}
                                                        >
                                                            <Eye size={13} />
                                                        </button>
                                                        {(user?.role === 'admin' || user?.role === 'cajero') && t.status === 'active' && (
                                                            <button
                                                                title="Anular Ticket"
                                                                className="btn btn-secondary"
                                                                style={{ padding: '4px 8px', color: '#ff4d4d', border: '1px solid rgba(255,77,77,0.2)' }}
                                                                onClick={() => setVoidTarget(t)}
                                                            >
                                                                <X size={13} />
                                                            </button>
                                                        )}
                                                        <button title="Reimprimir" className="btn btn-secondary" style={{ padding: '4px 8px' }} onClick={() => printTicket(t)}>
                                                            <Printer size={13} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="8" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                                                No hay tickets en el rango de fechas seleccionado.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
        </div>
    );
};

export default Reports;
