import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { devError } from '../../utils/logger';
import { useTerminal } from '../../context/TerminalContext';
import { useAuth } from '../../context/AuthContext';
import { CheckCircle, XCircle, Search, Clock, Printer, RefreshCw, MapPin, ShieldCheck } from 'lucide-react';
import { printTicket } from '../../utils/printTicket';
import './TicketScan.css';

const TicketScan = () => {
    const { user } = useAuth();
    const { terminals, activeTerminal } = useTerminal();
    const [adminTerminalId, setAdminTerminalId] = useState('');
    const [manualCode, setManualCode] = useState('');
    const [validationState, setValidationState] = useState(null);
    const [validationMessage, setValidationMessage] = useState('');
    const [ticketDetails, setTicketDetails] = useState(null);
    const [pendingTickets, setPendingTickets] = useState([]);
    const [loadingPending, setLoadingPending] = useState(false);

    useEffect(() => {
        if (user?.role === 'admin' && terminals.length > 0 && !adminTerminalId) {
            setAdminTerminalId(String(terminals[0].id));
        }
    }, [user?.role, terminals, adminTerminalId]);

    const arrivalTerminalName =
        user?.role === 'admin'
            ? terminals.find((t) => String(t.id) === adminTerminalId)?.name
            : activeTerminal?.name;

    useEffect(() => {
        if (user?.role === 'admin') fetchPendingTickets();
    }, [user?.role]);

    const fetchPendingTickets = async () => {
        try {
            setLoadingPending(true);
            const today = new Date().toISOString().split('T')[0];
            const response = await api.get(`/reports/detailed?startDate=${today}&endDate=${today}`);
            const pending = response.data.filter((t) => t.status === 'active');
            setPendingTickets(pending);
        } catch (error) {
            devError('Error cargando pendientes', error);
        } finally {
            setLoadingPending(false);
        }
    };

    const processValidation = async (codeToValidate) => {
        const raw = codeToValidate.trim().toUpperCase();
        if (!raw) return;

        setValidationState('loading');
        setValidationMessage('Buscando el ticket...');
        setTicketDetails(null);

        try {
            const response = await api.get(`/tickets/code/${encodeURIComponent(raw)}`);
            const ticket = response.data;

            if (ticket.status === 'used') {
                setValidationState('error');
                setValidationMessage('Este ticket ya fue usado (vehículo ya registró llegada).');
                return;
            }
            if (ticket.status === 'voided') {
                setValidationState('error');
                setValidationMessage('Este ticket fue anulado.');
                return;
            }

            setValidationState('preview');
            setValidationMessage('Verifique que los datos coincidan con el vehículo frente a usted antes de confirmar.');
            setTicketDetails(ticket);
        } catch (error) {
            setValidationState('error');
            setValidationMessage(error.response?.data?.message || 'Código no encontrado.');
        }
    };

    const handleConfirmArrival = async () => {
        if (!ticketDetails) return;
        if (!arrivalTerminalName) {
            setValidationState('error');
            setValidationMessage(
                user?.role === 'admin'
                    ? 'Seleccione la terminal donde se registra esta llegada.'
                    : 'No tiene terminal asignada. Contacte al administrador.'
            );
            return;
        }

        setValidationState('loading');
        setValidationMessage('Registrando llegada...');

        try {
            const response = await api.post('/tickets/validate', {
                code: ticketDetails.code,
                arrival_terminal: arrivalTerminalName,
            });

            setValidationState('success');
            setValidationMessage(response.data.message);
            setTicketDetails(response.data.ticket);
            if (user?.role === 'admin') fetchPendingTickets();
        } catch (error) {
            setValidationState('error');
            setValidationMessage(error.response?.data?.message || 'Error al registrar la llegada.');
        }
    };

    const handleManualSubmit = (e) => {
        e.preventDefault();
        if (manualCode.trim() !== '') processValidation(manualCode);
    };

    const resetFlow = () => {
        setValidationState(null);
        setTicketDetails(null);
        setManualCode('');
        setValidationMessage('');
    };

    return (
        <div className="ticket-scan-container">
            <div className="header-actions">
                <div>
                    <h1>
                        <ShieldCheck className="text-primary" size={28} aria-hidden />
                        Validar llegada
                    </h1>
                    <p className="text-muted">
                        Ingrese el código del ticket que muestra el conductor. Confirme placa y datos antes de aceptar — reduce errores y
                        fraude frente a escaneo automático.
                    </p>
                </div>
            </div>

            {user?.role === 'admin' && (
                <div className="card ticket-scan-terminal-card">
                    <label className="ticket-scan-terminal-label">
                        <MapPin size={18} color="var(--primary)" aria-hidden />
                        <strong>Terminal de llegada (donde está usted)</strong>
                    </label>
                    <select className="form-control" value={adminTerminalId} onChange={(e) => setAdminTerminalId(e.target.value)}>
                        {terminals.map((t) => (
                            <option key={t.id} value={String(t.id)}>
                                {t.name} ({t.city})
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div className="validation-grid">
                <div className="ticket-scan-left-col">
                    <div className="card scanner-card">
                        <h3 className="ticket-scan-code-heading">
                            <Search size={22} className="text-primary" aria-hidden /> Código del ticket
                        </h3>
                        <p className="text-muted ticket-scan-code-hint">
                            Ejemplo: <strong>TKT-000001</strong>. Pídale al chofer el código impreso.
                        </p>
                        <form onSubmit={handleManualSubmit} className="manual-form" style={{ display: 'flex', flexWrap: 'wrap' }}>
                            <input
                                type="text"
                                className="form-control"
                                placeholder="TKT-XXXXXX"
                                value={manualCode}
                                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                                style={{ flex: '1 1 220px', textTransform: 'uppercase', letterSpacing: '1px', fontFamily: 'monospace' }}
                            />
                            <button type="submit" className="btn btn-primary">
                                <Search size={18} /> Buscar y revisar
                            </button>
                        </form>
                    </div>

                    {user?.role === 'admin' && (
                        <div className="card ticket-scan-pending-card">
                            <div className="ticket-scan-pending-head">
                                <h3>
                                    <Clock size={20} className="text-primary" aria-hidden /> Viajes pendientes hoy
                                </h3>
                                <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: '13px' }} onClick={fetchPendingTickets}>
                                    <RefreshCw size={16} />
                                </button>
                            </div>
                            {loadingPending ? (
                                <p className="text-muted" style={{ margin: 0 }}>
                                    Cargando...
                                </p>
                            ) : pendingTickets.length === 0 ? (
                                <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
                                    No hay tickets activos pendientes de llegada.
                                </p>
                            ) : (
                                <div className="ticket-scan-pending-list">
                                    {pendingTickets.map((t) => (
                                        <div key={t.id} className="ticket-scan-pending-item">
                                            <div className="ticket-scan-pending-item-main">
                                                <div className="ticket-scan-pending-code">{t.code}</div>
                                                <div className="ticket-scan-pending-meta">
                                                    {t.plate} · {t.driver_name} · {t.departure_time?.substring(0, 5)}
                                                </div>
                                            </div>
                                            <div className="ticket-scan-pending-actions">
                                                <button type="button" className="btn btn-primary" style={{ padding: '8px 12px', fontSize: '13px' }} onClick={() => processValidation(t.code)}>
                                                    <Search size={15} /> Revisar
                                                </button>
                                                <button type="button" className="btn btn-secondary" style={{ padding: '8px 10px' }} onClick={() => printTicket(t)}>
                                                    <Printer size={15} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="results-panel">
                    {validationState === null ? (
                        <div className="card empty-state">
                            <Search size={56} style={{ opacity: 0.25 }} aria-hidden />
                            <p className="text-muted">Ingrese un código para validar la llegada.</p>
                        </div>
                    ) : (
                        <div className={`card result-card ${validationState}`}>
                            {validationState === 'loading' && <p>Procesando...</p>}

                            {validationState === 'preview' && (
                                <>
                                    <div className="icon-wrapper" style={{ background: 'rgba(255,193,7,0.1)', padding: '15px', borderRadius: '50%', marginBottom: '15px' }}>
                                        <Search size={48} className="text-primary" />
                                    </div>
                                    <h2 style={{ color: 'var(--primary)', marginBottom: '10px' }}>Confirmar datos</h2>
                                    <p className="validation-msg" style={{ marginBottom: '20px' }}>
                                        {validationMessage}
                                    </p>

                                    {ticketDetails && (
                                        <div className="ticket-details-box" style={{ textAlign: 'left', background: 'rgba(255,255,255,0.03)', padding: '15px', borderRadius: '8px', width: '100%' }}>
                                            <p style={{ marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                <strong>Código:</strong> {ticketDetails.code}
                                            </p>
                                            <p style={{ marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                <strong>Placa:</strong> {ticketDetails.plate}
                                            </p>
                                            <p style={{ marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                <strong>Conductor:</strong> {ticketDetails.driver_name}
                                            </p>
                                            <p style={{ marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                <strong>Origen:</strong> {ticketDetails.departure_terminal}
                                            </p>
                                            {(ticketDetails.arrival_point_summary || ticketDetails.arrival_point) && (
                                                <p style={{ marginBottom: '8px' }}>
                                                    <strong>Llegada prevista:</strong> {ticketDetails.arrival_point_summary || ticketDetails.arrival_point}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    <div style={{ display: 'flex', gap: '10px', marginTop: '20px', width: '100%' }}>
                                        <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={resetFlow}>
                                            Cancelar
                                        </button>
                                        <button type="button" className="btn btn-primary" style={{ flex: 2 }} onClick={handleConfirmArrival}>
                                            <CheckCircle size={18} /> Confirmar llegada
                                        </button>
                                    </div>
                                </>
                            )}

                            {validationState === 'success' && (
                                <>
                                    <CheckCircle size={64} className="icon-success" />
                                    <h2 className="success-text">Llegada registrada</h2>
                                    <p className="validation-msg">{validationMessage}</p>
                                    {ticketDetails && (
                                        <div className="ticket-details-box">
                                            <p>
                                                <strong>Código:</strong> {ticketDetails.code}
                                            </p>
                                            <p>
                                                <strong>Placa:</strong> {ticketDetails.plate}
                                            </p>
                                            <p>
                                                <strong>Conductor:</strong> {ticketDetails.driver_name}
                                            </p>
                                        </div>
                                    )}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '15px' }}>
                                        {ticketDetails && (
                                            <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={() => printTicket(ticketDetails)}>
                                                <Printer size={16} /> Reimprimir
                                            </button>
                                        )}
                                        <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={resetFlow}>
                                            Validar otro
                                        </button>
                                    </div>
                                </>
                            )}

                            {validationState === 'error' && (
                                <>
                                    <XCircle size={64} className="icon-error" />
                                    <h2 className="error-text">No se pudo validar</h2>
                                    <p className="validation-msg">{validationMessage}</p>
                                    <button type="button" className="btn btn-secondary mt-3" style={{ width: '100%' }} onClick={resetFlow}>
                                        Reintentar
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TicketScan;
