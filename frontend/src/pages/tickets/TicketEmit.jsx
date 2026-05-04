import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { RUTAS } from '../../constants/rutas';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { devError } from '../../utils/logger';
import { useTerminal } from '../../context/TerminalContext';
import { Printer, Save, User, Truck, CreditCard, MapPin, X, Navigation, Ticket, FileText } from 'lucide-react';
import { printTicket } from '../../utils/printTicket';
import {
    arrivalPointIdTerminalToTerminal,
    arrivalPointHasLinkedTerminal,
    getOppositeTerminal,
} from '../../utils/arrivalDefault';
import { normalizePeruPlate, formatPlateDisplay, formatPlateAsTyping, platesAlnumEqual } from '../../utils/platePeru';
import { useToast } from '../../context/ToastContext';
import './TicketEmit.css';

const emptyForm = {
    plate: '',
    company: '',
    driver_name: '',
    driver_nickname: '',
    vehicle_type: 'auto',
    passengers: '',
};

const ABSOLUTE_MAX_PASSENGERS = 200;

/** Máximo de pasajeros = asientos registrados en el vehículo (mismo tope global). */
function maxPassengersFromSeatCount(v) {
    if (!v || v.seat_count == null || v.seat_count === '') return null;
    const n = parseInt(String(v.seat_count), 10);
    if (!Number.isFinite(n) || n < 1) return null;
    return Math.min(ABSOLUTE_MAX_PASSENGERS, n);
}

function sanitizePassengerField(raw, max = ABSOLUTE_MAX_PASSENGERS) {
    const d = String(raw).replace(/\D/g, '');
    if (d === '') return '';
    let n = parseInt(d, 10);
    if (Number.isNaN(n)) return '';
    if (n > max) n = max;
    return String(n);
}

/** Solo dígitos y un separador decimal; máximo 2 decimales (soles). */
function sanitizeDecimalMoneyInput(raw) {
    let s = String(raw).replace(/[^\d.,]/g, '').replace(/,/g, '.');
    const dot = s.indexOf('.');
    if (dot === -1) return s;
    const intPart = s.slice(0, dot).replace(/\./g, '');
    const decPart = s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    return decPart.length > 0 ? `${intPart}.${decPart}` : `${intPart}.`;
}

const TicketEmit = () => {
    const toast = useToast();
    const { user } = useAuth();
    const { terminals, activeTerminal, selectTerminal } = useTerminal();
    const [selectedTerminalId, setSelectedTerminalId] = useState('');
    const [arrivalPointId, setArrivalPointId] = useState('');
    /** 'hub_to_hub' = punto de llegada fijado al terminal opuesto; 'other_point' = lista libre */
    const [arrivalRouteMode, setArrivalRouteMode] = useState('hub_to_hub');
    const [formData, setFormData] = useState(emptyForm);
    const [vehicles, setVehicles] = useState([]);
    const [arrivalPoints, setArrivalPoints] = useState([]);
    const [lookupMode, setLookupMode] = useState('list');
    const [manualEntry, setManualEntry] = useState(false);
    const [vehicleLookupError, setVehicleLookupError] = useState('');
    const [vehicleLocked, setVehicleLocked] = useState(false);
    const [loading, setLoading] = useState(false);
    const [lastTicket, setLastTicket] = useState(null);
    const [lookupResetNonce, setLookupResetNonce] = useState(0);
    /** Ocultar recordatorio del último ticket hasta el próximo emitido */
    const [lastReminderDismissed, setLastReminderDismissed] = useState(false);
    /** Monto manual (soles); no se usa tarifario automático. */
    const [amountManual, setAmountManual] = useState('');
    /** Solo impresión; no se envía al servidor. */
    const [pagoLlamador, setPagoLlamador] = useState('');

    const passengersInputRef = useRef(null);

    const vehicleForPlate = useMemo(() => {
        const plateNorm = normalizePeruPlate(formData.plate);
        return plateNorm ? vehicles.find((x) => platesAlnumEqual(x.plate, plateNorm)) : null;
    }, [vehicles, formData.plate]);

    const maxPassengersAllowed = useMemo(() => maxPassengersFromSeatCount(vehicleForPlate), [vehicleForPlate]);

    /** Hay vehículo en registro pero sin asientos cargados: no se puede definir pasajeros hasta completar el vehículo. */
    const passengersBlockedNoSeats = Boolean(vehicleForPlate != null && maxPassengersAllowed == null);

    useEffect(() => {
        if (maxPassengersAllowed == null) return;
        setFormData((prev) => {
            const raw = String(prev.passengers ?? '').trim();
            if (raw === '') return prev;
            const n = parseInt(raw, 10);
            if (!Number.isFinite(n) || n <= maxPassengersAllowed) return prev;
            return { ...prev, passengers: String(maxPassengersAllowed) };
        });
    }, [maxPassengersAllowed]);

    /** Evita que la rueda del ratón suba/baje el valor en inputs numéricos (debe ser no-passive). */
    useEffect(() => {
        const onWheel = (e) => {
            e.preventDefault();
        };
        const el = passengersInputRef.current;
        if (!el) return undefined;
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            el.removeEventListener('wheel', onWheel);
        };
    }, []);

    /** Destinos para «Otro punto»: sin terminal vinculada (no Lima/Huancayo hub en lista). */
    const arrivalPointsForOtherMode = useMemo(
        () => (arrivalPoints || []).filter((p) => !arrivalPointHasLinkedTerminal(p)),
        [arrivalPoints],
    );

    const effectiveArrivalPointId = useMemo(() => {
        const chosenTerminal = terminals.find((t) => String(t.id) === selectedTerminalId) || activeTerminal;
        if (!chosenTerminal || !arrivalPoints.length) return '';
        const hubId = arrivalPointIdTerminalToTerminal(chosenTerminal, arrivalPoints, terminals);
        if (arrivalRouteMode === 'hub_to_hub') return hubId ? String(hubId) : '';
        const validOther = arrivalPointsForOtherMode.some((p) => String(p.id) === String(arrivalPointId));
        return validOther && arrivalPointId ? String(arrivalPointId) : '';
    }, [
        arrivalRouteMode,
        selectedTerminalId,
        activeTerminal,
        terminals,
        arrivalPoints,
        arrivalPointId,
        arrivalPointsForOtherMode,
    ]);

    const vehiclesByDriverOption = useMemo(() => {
        const lbl = (v) => {
            if (v.driver_name && v.driver_last_name) return `${v.driver_name} ${v.driver_last_name}`.trim();
            return v.driver_name || 'Sin conductor';
        };
        return [...vehicles].sort((a, b) => {
            const c = lbl(a).toLowerCase().localeCompare(lbl(b).toLowerCase());
            if (c !== 0) return c;
            return (a.plate || '').localeCompare(b.plate || '');
        });
    }, [vehicles]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const [vehiclesRes, apRes] = await Promise.all([api.get('/vehicles'), api.get('/arrival-points')]);
                if (!cancelled) {
                    setVehicles(vehiclesRes.data || []);
                    setArrivalPoints(apRes.data || []);
                }
            } catch (error) {
                devError('Error cargando vehículos / puntos de llegada', error);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (user?.role === 'cajero' && activeTerminal) {
            setSelectedTerminalId(String(activeTerminal.id));
        }
    }, [user?.role, activeTerminal?.id]);

    useEffect(() => {
        if (user?.role === 'admin' && terminals.length > 0 && !selectedTerminalId) {
            const first = terminals[0];
            setSelectedTerminalId(String(first.id));
            selectTerminal(first);
        }
    }, [user?.role, terminals]);

    useEffect(() => {
        if (arrivalRouteMode !== 'hub_to_hub') return;
        const term = terminals.find((t) => String(t.id) === selectedTerminalId) || activeTerminal;
        if (!term || !arrivalPoints.length) return;
        const def = arrivalPointIdTerminalToTerminal(term, arrivalPoints, terminals);
        if (def) setArrivalPointId(def);
    }, [arrivalRouteMode, selectedTerminalId, activeTerminal?.id, terminals, arrivalPoints]);

    useEffect(() => {
        if (arrivalRouteMode !== 'other_point' || !arrivalPointId) return;
        const cur = arrivalPoints.find((p) => String(p.id) === String(arrivalPointId));
        if (cur && arrivalPointHasLinkedTerminal(cur)) setArrivalPointId('');
    }, [arrivalRouteMode, arrivalPoints, arrivalPointId]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handlePassengersChange = (e) => {
        if (maxPassengersAllowed == null) return;
        setFormData((prev) => ({
            ...prev,
            passengers: sanitizePassengerField(e.target.value, maxPassengersAllowed),
        }));
    };

    const handleAmountManualChange = (e) => {
        setAmountManual(sanitizeDecimalMoneyInput(e.target.value));
    };

    const handlePagoLlamadorChange = (e) => {
        setPagoLlamador(sanitizeDecimalMoneyInput(e.target.value));
    };

    const applyVehicleFromRegistry = (v) => {
        if (!v) return;
        const driverName =
            v.driver_name && v.driver_last_name ? `${v.driver_name} ${v.driver_last_name}`.trim() : v.driver_name || '';
        setManualEntry(false);
        setVehicleLookupError('');
        setVehicleLocked(true);
        setFormData((prev) => ({
            ...prev,
            plate: normalizePeruPlate(v.plate) || formatPlateDisplay(v.plate),
            vehicle_type: v.type === 'camioneta' ? 'camioneta' : 'auto',
            company: v.company_name || '',
            driver_name: driverName,
            driver_nickname: v.driver_nickname || '',
            passengers: (() => {
                const cap = maxPassengersFromSeatCount(v);
                return cap != null
                    ? String(Math.min(cap, Math.max(1, parseInt(String(v.seat_count), 10))))
                    : prev.passengers;
            })(),
        }));
    };

    const clearVehicleSelection = () => {
        setVehicleLocked(false);
        setVehicleLookupError('');
        setLookupResetNonce((n) => n + 1);
        setFormData((prev) => ({
            ...emptyForm,
            passengers: prev.passengers,
        }));
    };

    const onVehiclePlateSelect = (e) => {
        const plate = e.target.value;
        setVehicleLookupError('');
        if (!plate) {
            setVehicleLocked(false);
            setFormData((prev) => ({ ...prev, plate: '' }));
            return;
        }
        const v = vehicles.find((x) => platesAlnumEqual(x.plate, plate));
        if (v) applyVehicleFromRegistry(v);
        else setFormData((prev) => ({ ...prev, plate }));
    };

    const onPlateFieldChange = (e) => {
        setFormData((prev) => ({ ...prev, plate: formatPlateAsTyping(e.target.value) }));
        setVehicleLookupError('');
    };

    const searchRegisteredPlate = () => {
        setVehicleLookupError('');
        const pCanon = normalizePeruPlate(formData.plate);
        if (pCanon) setFormData((prev) => ({ ...prev, plate: pCanon }));
        if (!pCanon) {
            setVehicleLookupError('Ingrese una placa válida: 6 caracteres alfanuméricos (ej. A3W-XU5 o ABC-123).');
            return;
        }
        const v = vehicles.find((x) => platesAlnumEqual(x.plate, pCanon));
        if (v) applyVehicleFromRegistry(v);
        else setVehicleLookupError('No registrada. Use «Entrada manual» si el vehículo no está en el sistema.');
    };

    const onDriverVehicleSelect = (e) => {
        const plate = e.target.value;
        setVehicleLookupError('');
        if (!plate) return;
        const v = vehicles.find((x) => platesAlnumEqual(x.plate, plate));
        if (v) applyVehicleFromRegistry(v);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        const chosenTerminal = terminals.find((t) => String(t.id) === selectedTerminalId) || activeTerminal;
        if (!chosenTerminal) {
            toast.error('⚠ No hay terminal de origen válida.');
            setLoading(false);
            return;
        }
        if (user?.role === 'admin' && chosenTerminal) selectTerminal(chosenTerminal);

        const hubDefArrivalId = arrivalPointIdTerminalToTerminal(chosenTerminal, arrivalPoints, terminals);
        if (arrivalRouteMode === 'hub_to_hub') {
            if (!hubDefArrivalId) {
                toast.error(
                    'No se pudo resolver el destino «terminal opuesto». En Puntos de llegada, vincule un punto al terminal de destino, o use «Hacia otro punto de llegada» (rutas del dueño u otros destinos sin terminal).',
                );
                setLoading(false);
                return;
            }
        } else {
            if (arrivalPointsForOtherMode.length === 0) {
                toast.error(
                    'No hay puntos sin terminal vinculada. Cree destinos en «Puntos de llegada» (sin asignar terminal) o use «Terminal a terminal».',
                );
                setLoading(false);
                return;
            }
            if (!arrivalPointId) {
                toast.error('Seleccione el punto de llegada del viaje.');
                setLoading(false);
                return;
            }
            const selAp = arrivalPoints.find((p) => String(p.id) === String(arrivalPointId));
            if (!selAp || arrivalPointHasLinkedTerminal(selAp)) {
                toast.error(
                    'Ese destino está reservado al hub terminal. Elija otro punto o use «Terminal a terminal».',
                );
                setLoading(false);
                return;
            }
        }
        const resolvedArrivalId = arrivalRouteMode === 'hub_to_hub' ? hubDefArrivalId : arrivalPointId;

        const plateCanon = normalizePeruPlate(formData.plate);
        if (!plateCanon) {
            toast.error('Placa inválida: 6 caracteres alfanuméricos en formato XXX-XXX (ej. A3W-XU5).');
            setLoading(false);
            return;
        }

        if (!vehicleLocked && !manualEntry) {
            toast.error('Identifique el vehículo desde el registro (lista, placa o conductor) o use «entrada manual».');
            setLoading(false);
            return;
        }
        if (manualEntry) {
            if (!formData.plate?.trim() || !formData.driver_name?.trim()) {
                toast.error('En modo manual complete placa y nombre del conductor.');
                setLoading(false);
                return;
            }
        }

        const paxRaw = String(formData.passengers ?? '').trim();
        const pax = paxRaw === '' ? NaN : parseInt(paxRaw, 10);
        if (!Number.isFinite(pax) || pax < 1) {
            toast.error('Indique la cantidad de pasajeros (número entero, mínimo 1).');
            setLoading(false);
            return;
        }
        if (maxPassengersAllowed == null) {
            toast.error(
                'El vehículo no tiene asientos registrados. Complételos en Administración → Vehículos (campo asientos).',
            );
            setLoading(false);
            return;
        }
        if (pax > maxPassengersAllowed) {
            toast.error(`La cantidad de pasajeros no puede superar ${maxPassengersAllowed} (asientos registrados del vehículo).`);
            setLoading(false);
            return;
        }
        const amountStr = String(amountManual ?? '').trim().replace(',', '.');
        const amountNum = parseFloat(amountStr);
        if (!Number.isFinite(amountNum) || amountNum <= 0) {
            toast.error('Indique el monto cobrado (soles), mayor que cero.');
            setLoading(false);
            return;
        }

        const now = new Date();
        const departure_date = now.toISOString().split('T')[0];
        const departure_time = now.toTimeString().split(' ')[0];
        const departure_terminal = chosenTerminal.name;

        const llamadorTrim = pagoLlamador.trim();
        const payload = {
            ...formData,
            plate: plateCanon,
            passengers: pax,
            departure_date,
            departure_time,
            departure_terminal: user?.role === 'admin' ? departure_terminal : undefined,
            arrival_point_id: Number(resolvedArrivalId),
            amount_charged: Math.round(amountNum * 100) / 100,
            ...(llamadorTrim ? { pago_llamador: llamadorTrim } : {}),
        };
        if (user?.role === 'cajero') delete payload.departure_terminal;

        try {
            const response = await api.post('/tickets', payload);
            const ap = arrivalPoints.find((p) => String(p.id) === String(resolvedArrivalId));
            const arrival_point_summary =
                response.data.arrival_point_summary || (ap ? `${ap.place_name}, ${ap.department}` : '');

            const fullTicket = {
                ...formData,
                plate: plateCanon,
                passengers: pax,
                departure_date,
                departure_time,
                departure_terminal: response.data.departure_terminal || departure_terminal,
                arrival_point_summary,
                code: response.data.code,
                correlative_number: response.data.correlative_number,
                id: response.data.id,
                status: 'active',
                amount_charged: response.data.amount_charged,
                ...(response.data.pago_llamador ? { pago_llamador: response.data.pago_llamador } : {}),
            };
            toast.success(`✓ Ticket N° ${response.data.correlative_number} — ${response.data.code}`);
            setLastTicket(fullTicket);
            setLastReminderDismissed(false);
            printTicket(fullTicket);
            setFormData(emptyForm);
            setAmountManual('');
            setPagoLlamador('');
            setLookupMode('list');
            setManualEntry(false);
            setVehicleLocked(false);
            setVehicleLookupError('');
            setArrivalRouteMode('hub_to_hub');
            const def = arrivalPointIdTerminalToTerminal(chosenTerminal, arrivalPoints, terminals);
            setArrivalPointId(def || '');
        } catch (error) {
            toast.error(error.response?.data?.message || error.response?.data?.error || 'Error al emitir ticket');
        } finally {
            setLoading(false);
        }
    };

    const formatMoney = (amt) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(amt || 0);

    const depTerminalForHint = terminals.find((t) => String(t.id) === selectedTerminalId) || activeTerminal;
    const oppositeTerminalHint =
        depTerminalForHint && terminals.length > 0 ? getOppositeTerminal(depTerminalForHint, terminals) : null;
    const hubDefaultPointId = arrivalPointIdTerminalToTerminal(depTerminalForHint, arrivalPoints, terminals);
    const hubDefaultPoint = arrivalPoints.find((p) => String(p.id) === String(hubDefaultPointId));

    return (
        <div className="ticket-emit-page">
            <div className="ticket-emit-header-actions">
                <div>
                    <h1>
                        <Ticket className="text-primary inline-icon" size={28} style={{ marginRight: 10, verticalAlign: 'middle' }} />
                        Emitir ticket
                    </h1>
                    <p className="text-muted">
                        Registre origen del viaje, ruta y vehículo; el correlativo es global. Para listar, reimprimir o anular tickets use el menú <strong>Tickets</strong>.
                    </p>
                </div>
                <Link to={RUTAS.TICKETS} className="btn btn-secondary ticket-emit-reports-link">
                    <FileText size={18} /> Ir a Tickets
                </Link>
            </div>

            {lastTicket && !lastReminderDismissed && (
                <div className="ticket-emit-reminder" role="status" aria-live="polite">
                    <div className="ticket-emit-reminder-main">
                        <span className="ticket-emit-reminder-title">Último emitido</span>
                        <span className="ticket-emit-reminder-code">{lastTicket.code}</span>
                        {lastTicket.correlative_number != null && (
                            <span className="ticket-emit-reminder-meta">N° {lastTicket.correlative_number}</span>
                        )}
                        <span className="ticket-emit-reminder-meta">{formatPlateDisplay(lastTicket.plate)}</span>
                        <span className="ticket-emit-reminder-meta">{formatMoney(lastTicket.amount_charged ?? 0)}</span>
                    </div>
                    <div className="ticket-emit-reminder-actions">
                        <button
                            type="button"
                            className="btn btn-secondary ticket-emit-reminder-btn"
                            title="Reimprimir último ticket"
                            onClick={() => printTicket(lastTicket)}
                        >
                            <Printer size={16} />
                        </button>
                        <button
                            type="button"
                            className="btn btn-secondary ticket-emit-reminder-btn"
                            title="Ocultar recordatorio"
                            onClick={() => setLastReminderDismissed(true)}
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit} className="card form-card ticket-emit-form">
                <div className="ticket-emit-split">
                    <div
                        className="ticket-emit-highlight ticket-emit-highlight--terminal form-group"
                        style={{ padding: '12px 14px', background: 'rgba(255,193,7,0.07)', borderRadius: '8px', border: '1px solid rgba(255,193,7,0.25)' }}
                    >
                        <label className="ticket-emit-label-row">
                            <MapPin size={14} color="var(--primary)" />
                            <strong>Terminal origen *</strong>
                        </label>
                        {user?.role === 'admin' ? (
                            <select
                                className="form-control form-select-enhanced"
                                value={selectedTerminalId}
                                onChange={(e) => {
                                    const id = e.target.value;
                                    setSelectedTerminalId(id);
                                    const t = terminals.find((x) => String(x.id) === id);
                                    if (t) selectTerminal(t);
                                }}
                                required
                            >
                                <option value="">-- Seleccione terminal --</option>
                                {terminals.map((t) => (
                                    <option key={t.id} value={String(t.id)}>
                                        {t.name} ({t.city})
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <div className="form-control" style={{ background: 'rgba(0,0,0,0.25)', cursor: 'default' }}>
                                {activeTerminal?.name || 'Sin terminal asignada'} {activeTerminal?.city ? `· ${activeTerminal.city}` : ''}
                            </div>
                        )}
                    </div>

                    <div
                        className="ticket-emit-highlight ticket-emit-highlight--route form-group ticket-arrival-route-block"
                        style={{ padding: '12px 14px', background: 'rgba(33,150,243,0.08)', borderRadius: '8px', border: '1px solid rgba(33,150,243,0.25)' }}
                    >
                        <label className="ticket-emit-label-row">
                            <Navigation size={14} color="#64B5F6" />
                            <strong>Ruta / llegada *</strong>
                        </label>

                        <div className="ticket-route-type-options ticket-route-type-options--compact" role="radiogroup" aria-label="Tipo de ruta">
                            <label className={`ticket-route-type-option ${arrivalRouteMode === 'hub_to_hub' ? 'is-selected' : ''}`}>
                                <input
                                    type="radio"
                                    name="arrivalRouteMode"
                                    checked={arrivalRouteMode === 'hub_to_hub'}
                                    onChange={() => {
                                        setArrivalRouteMode('hub_to_hub');
                                        const term = terminals.find((t) => String(t.id) === selectedTerminalId) || activeTerminal;
                                        const def = arrivalPointIdTerminalToTerminal(term, arrivalPoints, terminals);
                                        if (def) setArrivalPointId(def);
                                    }}
                                />
                                <span>
                                    <strong>Terminal ↔ terminal</strong>
                                    <small className="text-muted ticket-emit-help" title="Destino: la otra terminal del catálogo; punto según vínculo en Puntos de llegada">
                                        Hub opuesto (automático).
                                    </small>
                                </span>
                            </label>
                            <label className={`ticket-route-type-option ${arrivalRouteMode === 'other_point' ? 'is-selected' : ''}`}>
                                <input
                                    type="radio"
                                    name="arrivalRouteMode"
                                    checked={arrivalRouteMode === 'other_point'}
                                    onChange={() => {
                                        setArrivalRouteMode('other_point');
                                        setArrivalPointId((prev) => {
                                            const cur = arrivalPoints.find((x) => String(x.id) === String(prev));
                                            if (cur && arrivalPointHasLinkedTerminal(cur)) return '';
                                            return prev;
                                        });
                                    }}
                                />
                                <span>
                                    <strong>Otro destino</strong>
                                    <small className="text-muted ticket-emit-help" title="Solo puntos sin terminal vinculada: rutas del dueño, acuerdos, etc.">
                                        Sin hub · lista libre.
                                    </small>
                                </span>
                            </label>
                        </div>

                        {arrivalRouteMode === 'hub_to_hub' ? (
                            <div className="ticket-hub-arrival-summary ticket-hub-arrival-summary--compact">
                                {oppositeTerminalHint ? (
                                    <p className="ticket-hub-line">
                                        <strong>→</strong> {oppositeTerminalHint.name}
                                        {oppositeTerminalHint.city ? ` (${oppositeTerminalHint.city})` : ''}
                                    </p>
                                ) : (
                                    <p className="text-muted ticket-hub-line">Sin terminal opuesta en catálogo.</p>
                                )}
                                {hubDefaultPoint ? (
                                    <p className="ticket-hub-line ticket-hub-line--muted">
                                        {hubDefaultPoint.place_name} — {hubDefaultPoint.department}
                                    </p>
                                ) : (
                                    <p className="text-muted ticket-hub-line" title="Configure vínculo en Puntos de llegada o use Otro destino">
                                        Punto hub no resuelto.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <>
                                <p className="text-muted ticket-emit-micro" style={{ marginBottom: '6px' }}>
                                    Solo puntos sin terminal vinculada.
                                </p>
                                {arrivalPointsForOtherMode.length === 0 ? (
                                    <p className="text-muted" style={{ fontSize: '13px', margin: 0 }}>
                                        No hay destinos sin terminal vinculada. Cree uno en «Puntos de llegada» dejando «Terminal vinculada» vacío, o emita en modo «Terminal a terminal».
                                    </p>
                                ) : (
                                    <select
                                        className="form-control form-select-enhanced"
                                        value={
                                            arrivalPointsForOtherMode.some((p) => String(p.id) === String(arrivalPointId))
                                                ? arrivalPointId
                                                : ''
                                        }
                                        onChange={(e) => setArrivalPointId(e.target.value)}
                                        required={arrivalRouteMode === 'other_point'}
                                    >
                                        <option value="">-- Ciudad / lugar de llegada --</option>
                                        {arrivalPointsForOtherMode.map((p) => (
                                            <option key={p.id} value={String(p.id)}>
                                                {p.place_name} — {p.department}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </>
                        )}
                        {arrivalPoints.length === 0 && (
                            <p className="text-muted" style={{ fontSize: '12px', marginTop: '8px' }}>
                                No hay puntos registrados. El administrador debe crearlos en «Puntos de llegada».
                            </p>
                        )}
                    </div>
                </div>

                <hr className="ticket-emit-divider" />

                <div className="ticket-emit-vehicle-block">
                    <h3 className="ticket-emit-section-title">
                        <Truck size={18} className="text-primary" /> Vehículo
                    </h3>
                    <p className="text-muted" style={{ fontSize: '13px', marginBottom: '16px' }}>
                        Identifique el vehículo desde el registro (lista, placa o conductor) o use entrada manual si no está catalogado.
                    </p>

                    {vehicleLocked ? (
                        <>
                            <div className="ticket-vehicle-summary">
                                <h4>
                                    <Truck size={18} /> Datos del registro (solo lectura)
                                </h4>
                                <dl>
                                    <dt>Placa</dt>
                                    <dd>{formatPlateDisplay(formData.plate)}</dd>
                                    <dt>Tipo</dt>
                                    <dd>{formData.vehicle_type === 'camioneta' ? 'Camioneta' : 'Auto'}</dd>
                                    <dt>Empresa</dt>
                                    <dd>{formData.company?.trim() ? formData.company : '— Independiente / sin empresa —'}</dd>
                                    <dt>Conductor</dt>
                                    <dd>{formData.driver_name || '—'}</dd>
                                    <dt>Apelativo</dt>
                                    <dd>{formData.driver_nickname?.trim() ? formData.driver_nickname : '—'}</dd>
                                </dl>
                            </div>
                            <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ marginBottom: '16px' }}
                                onClick={clearVehicleSelection}
                            >
                                Cambiar vehículo
                            </button>
                        </>
                    ) : manualEntry ? (
                        <>
                            <div className="form-row">
                                <div className="form-group" style={{ flex: 1 }}>
                                    <label>Placa * (formato XXX-XXX, ej. A3W-XU5)</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        name="plate"
                                        value={formData.plate}
                                        onChange={onPlateFieldChange}
                                        required
                                        maxLength={7}
                                        placeholder="A3W-XU5"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Tipo *</label>
                                    <select
                                        className="form-control form-select-enhanced"
                                        name="vehicle_type"
                                        value={formData.vehicle_type}
                                        onChange={handleChange}
                                        required
                                    >
                                        <option value="auto">Auto</option>
                                        <option value="camioneta">Camioneta</option>
                                    </select>
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group" style={{ flex: 1 }}>
                                    <label>Empresa de transporte</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        name="company"
                                        value={formData.company}
                                        onChange={handleChange}
                                        placeholder="Independiente si vacío"
                                    />
                                </div>
                            </div>
                            <h4 style={{ margin: '12px 0 10px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem' }}>
                                <User size={18} className="text-primary" /> Conductor
                            </h4>
                            <div className="form-row">
                                <div className="form-group">
                                    <label>Nombre completo *</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        name="driver_name"
                                        value={formData.driver_name}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Apelativo</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        name="driver_nickname"
                                        value={formData.driver_nickname}
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>
                            <button
                                type="button"
                                className="text-primary"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', marginBottom: '16px', padding: 0 }}
                                onClick={() => {
                                    setManualEntry(false);
                                    setVehicleLookupError('');
                                    setFormData((prev) => ({
                                        ...emptyForm,
                                        passengers: prev.passengers,
                                    }));
                                }}
                            >
                                ← Volver a búsqueda por registro
                            </button>
                        </>
                    ) : (
                        <>
                            <div className="ticket-lookup-tabs" role="tablist">
                                <button
                                    type="button"
                                    role="tab"
                                    className={lookupMode === 'list' ? 'active' : ''}
                                    onClick={() => {
                                        setLookupMode('list');
                                        setVehicleLookupError('');
                                    }}
                                >
                                    Lista de vehículos
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    className={lookupMode === 'plate' ? 'active' : ''}
                                    onClick={() => {
                                        setLookupMode('plate');
                                        setVehicleLookupError('');
                                        setFormData((prev) => ({ ...prev, plate: '' }));
                                        setVehicleLocked(false);
                                    }}
                                >
                                    Por placa
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    className={lookupMode === 'driver' ? 'active' : ''}
                                    onClick={() => {
                                        setLookupMode('driver');
                                        setVehicleLookupError('');
                                    }}
                                >
                                    Por conductor
                                </button>
                            </div>

                            {lookupMode === 'list' && (
                                <div className="form-group">
                                    <label>Vehículo registrado *</label>
                                    <select
                                        className="form-control form-select-enhanced"
                                        value={formData.plate}
                                        onChange={onVehiclePlateSelect}
                                        required
                                    >
                                        <option value="">-- Seleccione placa / empresa --</option>
                                        {vehicles.map((v) => {
                                            const pv = normalizePeruPlate(v.plate) || formatPlateDisplay(v.plate);
                                            return (
                                                <option key={v.id} value={pv}>
                                                    {formatPlateDisplay(v.plate)}
                                                    {v.company_name ? ` · ${v.company_name}` : ''}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>
                            )}

                            {lookupMode === 'plate' && (
                                <div className="form-group ticket-plate-search-row">
                                    <div className="form-group">
                                        <label>Placa *</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            value={formData.plate}
                                            onChange={onPlateFieldChange}
                                            maxLength={7}
                                            placeholder="A3W-XU5"
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    searchRegisteredPlate();
                                                }
                                            }}
                                        />
                                    </div>
                                    <button type="button" className="btn btn-primary" style={{ marginBottom: '1rem' }} onClick={searchRegisteredPlate}>
                                        Buscar en registro
                                    </button>
                                </div>
                            )}

                            {lookupMode === 'driver' && (
                                <div className="form-group">
                                    <label>Conductor (registrado en un vehículo) *</label>
                                    <select
                                        key={lookupResetNonce}
                                        className="form-control form-select-enhanced"
                                        defaultValue=""
                                        onChange={(e) => {
                                            onDriverVehicleSelect(e);
                                            e.target.selectedIndex = 0;
                                        }}
                                        required
                                    >
                                        <option value="">-- Nombre · placa --</option>
                                        {vehiclesByDriverOption.map((v) => {
                                            const dn =
                                                v.driver_name && v.driver_last_name
                                                    ? `${v.driver_name} ${v.driver_last_name}`.trim()
                                                    : v.driver_name || 'Sin nombre';
                                            const pv = normalizePeruPlate(v.plate) || formatPlateDisplay(v.plate);
                                            return (
                                                <option key={v.id} value={pv}>
                                                    {dn} — {formatPlateDisplay(v.plate)}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>
                            )}

                            {vehicleLookupError && (
                                <p className="text-muted" style={{ fontSize: '13px', color: 'var(--danger)', marginBottom: '10px' }}>
                                    {vehicleLookupError}
                                </p>
                            )}

                            <button
                                type="button"
                                className="text-primary"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', marginBottom: '16px', padding: 0 }}
                                onClick={() => {
                                    setManualEntry(true);
                                    setVehicleLookupError('');
                                    setVehicleLocked(false);
                                    setFormData((prev) => ({
                                        ...emptyForm,
                                        passengers: prev.passengers,
                                    }));
                                }}
                            >
                                Vehículo no está en el registro — entrada manual
                            </button>
                        </>
                    )}
                </div>

                <hr className="ticket-emit-divider" />

                <h3 className="ticket-emit-section-title">
                    <CreditCard size={18} className="text-primary" /> Cobro
                </h3>
                <p className="text-muted" style={{ fontSize: '13px', marginBottom: '12px' }}>
                    Ingrese el <strong>monto cobrado</strong> manualmente (solo números; soles). <strong>Pago llamador</strong> es opcional, solo números, y se muestra en el ticket impreso.
                </p>
                {passengersBlockedNoSeats && (
                    <p className="text-muted" style={{ fontSize: '13px', marginBottom: '10px', color: 'var(--warning, #d97706)' }}>
                        Este vehículo no tiene <strong>asientos</strong> registrados. Complételos en <strong>Administración → Vehículos</strong> para poder indicar pasajeros.
                    </p>
                )}
                <div className="form-row ticket-emit-cobro-row">
                    <div className="form-group">
                        <label>
                            Pasajeros *{' '}
                            {maxPassengersAllowed != null
                                ? `(1–${maxPassengersAllowed} según asientos del vehículo)`
                                : vehicleForPlate
                                  ? '(defina asientos en Vehículos)'
                                  : '(identifique el vehículo en el registro)'}
                        </label>
                        <input
                            ref={passengersInputRef}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            className="form-control ticket-emit-passengers-input"
                            name="passengers"
                            value={formData.passengers}
                            onChange={handlePassengersChange}
                            placeholder="Ej. cantidad de pasajeros del viaje"
                            disabled={!vehicleForPlate || passengersBlockedNoSeats}
                            title={
                                maxPassengersAllowed != null
                                    ? `Enteros de 1 a ${maxPassengersAllowed} (asientos registrados)`
                                    : 'Registre asientos del vehículo primero'
                            }
                            onKeyDown={(e) => {
                                if (['e', 'E', '+', '-', '.', ','].includes(e.key)) e.preventDefault();
                            }}
                        />
                    </div>
                    <div className="form-group" style={{ flex: 1 }}>
                        <label>Monto cobrado (S/) *</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            className="form-control"
                            value={amountManual}
                            onChange={handleAmountManualChange}
                            placeholder="Ej. 25.00"
                            autoComplete="off"
                            title="Solo números y decimales (soles)"
                            onKeyDown={(e) => {
                                if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
                            }}
                        />
                    </div>
                </div>
                <div className="form-group">
                    <label>Pago llamador (solo impresión, opcional)</label>
                    <input
                        type="text"
                        inputMode="decimal"
                        className="form-control"
                        value={pagoLlamador}
                        onChange={handlePagoLlamadorChange}
                        placeholder="Ej. 5.00"
                        autoComplete="off"
                        title="Solo números (soles)"
                        onKeyDown={(e) => {
                            if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
                        }}
                    />
                </div>
                <button type="submit" className="btn btn-primary ticket-emit-submit" disabled={loading} style={{ width: '100%', marginTop: '8px' }}>
                    <Save size={18} /> {loading ? 'Generando...' : 'Generar e imprimir'}
                </button>
            </form>
        </div>
    );
};

export default TicketEmit;
