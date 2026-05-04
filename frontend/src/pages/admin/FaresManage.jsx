import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Plus, Edit2, Trash2, X, Check, Banknote, AlertTriangle } from 'lucide-react';

const TIER_OPTIONS = [
    { key: '1', label: '1 pasajero', passenger_min: 1, passenger_max: 1 },
    { key: '2_4', label: '2 a 4 pasajeros', passenger_min: 2, passenger_max: 4 },
    { key: '5_6', label: '5 a 6 pasajeros', passenger_min: 5, passenger_max: 6 },
    { key: '7_7', label: '7 pasajeros', passenger_min: 7, passenger_max: 7 },
];

function tierKeyForRow(passenger_min, passenger_max) {
    const hit = TIER_OPTIONS.find((t) => t.passenger_min === passenger_min && t.passenger_max === passenger_max);
    return hit ? hit.key : 'custom';
}

/** Misma línea visual que origen: "Terminal Lima - Lima" solo cuando es terminal del catálogo. */
function terminalNameDashCity(t) {
    if (!t?.name) return '';
    return t.city ? `${t.name} - ${t.city}` : t.name;
}

/** Etiqueta de llegada: puntos ligados a terminal usan nombre + ciudad; el resto lugar — departamento. */
function arrivalLabelForPoint(p, terminals) {
    if (p.linked_terminal_id != null && p.linked_terminal_id !== '') {
        const t = terminals.find((x) => Number(x.id) === Number(p.linked_terminal_id));
        if (t?.name) return terminalNameDashCity(t);
    }
    return `${p.place_name} — ${p.department}`;
}

function arrivalLabelForFareRow(row, terminals) {
    if (row.arrival_point_id == null) return 'Cualquier destino (comodín)';
    if (row.arrival_linked_terminal_id != null && row.arrival_linked_terminal_id !== '') {
        const t = terminals.find((x) => Number(x.id) === Number(row.arrival_linked_terminal_id));
        if (t?.name) return terminalNameDashCity(t);
    }
    const p = row.arrival_place_name || row.arrival_point_id;
    const d = row.arrival_department || '';
    return d ? `${p} — ${d}` : String(p);
}

function sanitizeUIntInput(raw, max = 200) {
    const d = String(raw).replace(/\D/g, '');
    if (d === '') return '';
    let n = parseInt(d, 10);
    if (Number.isNaN(n)) return '';
    if (n < 1) n = 1;
    if (n > max) n = max;
    return String(n);
}

function sanitizeMoneyInput(raw) {
    let s = String(raw).replace(/[^\d.]/g, '');
    const parts = s.split('.');
    if (parts.length > 2) s = `${parts[0]}.${parts.slice(1).join('')}`;
    const dot = s.indexOf('.');
    if (dot >= 0) {
        const int = s.slice(0, dot);
        let dec = s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
        s = dec.length ? `${int}.${dec}` : `${int}.`;
    }
    return s;
}

const emptyForm = {
    id: null,
    departure_terminal_id: '',
    arrival_point_id: '',
    is_formal: true,
    tier_key: '2_4',
    passenger_min: 2,
    passenger_max: 4,
    amount: '',
};

const FaresManage = () => {
    const toast = useToast();
    const [items, setItems] = useState([]);
    const [terminals, setTerminals] = useState([]);
    const [arrivalPoints, setArrivalPoints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState(emptyForm);
    const [deleteTarget, setDeleteTarget] = useState(null);

    /** No ofrecer como llegada el punto hub que representa la misma terminal que el origen. */
    const arrivalPointOptionsForForm = useMemo(() => {
        const depId = formData.departure_terminal_id ? Number(formData.departure_terminal_id) : NaN;
        if (!Number.isFinite(depId)) return arrivalPoints;
        return arrivalPoints.filter(
            (p) =>
                p.linked_terminal_id == null ||
                p.linked_terminal_id === '' ||
                Number(p.linked_terminal_id) !== depId,
        );
    }, [arrivalPoints, formData.departure_terminal_id]);

    const fetchAll = async () => {
        try {
            setLoading(true);
            const [fr, tr, ap] = await Promise.all([
                api.get('/fare-rates'),
                api.get('/terminals'),
                api.get('/arrival-points'),
            ]);
            setItems(fr.data || []);
            setTerminals(tr.data || []);
            setArrivalPoints(ap.data || []);
        } catch {
            toast.error('Error al cargar tarifas o catálogos.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAll();
    }, []);

    const applyTierKey = (key) => {
        if (key === 'custom') {
            setFormData((prev) => ({ ...prev, tier_key: 'custom' }));
            return;
        }
        const t = TIER_OPTIONS.find((x) => x.key === key);
        if (!t) return;
        setFormData((prev) => ({
            ...prev,
            tier_key: key,
            passenger_min: t.passenger_min,
            passenger_max: t.passenger_max,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const payload = {
            departure_terminal_id: Number(formData.departure_terminal_id),
            arrival_point_id: formData.arrival_point_id === '' ? null : Number(formData.arrival_point_id),
            is_formal: Boolean(formData.is_formal),
            passenger_min: Number(formData.passenger_min),
            passenger_max: Number(formData.passenger_max),
            amount: Number(formData.amount),
        };
        if (!Number.isFinite(payload.departure_terminal_id) || payload.departure_terminal_id < 1) {
            toast.error('Seleccione la terminal de origen.');
            return;
        }
        if (
            !Number.isFinite(payload.passenger_min) ||
            !Number.isFinite(payload.passenger_max) ||
            payload.passenger_min < 1 ||
            payload.passenger_max < 1
        ) {
            toast.error('Indique un tramo de pasajeros válido (enteros ≥ 1).');
            return;
        }
        if (payload.passenger_min > payload.passenger_max) {
            toast.error('El mínimo de pasajeros no puede ser mayor que el máximo.');
            return;
        }
        if (Number.isNaN(payload.amount) || payload.amount < 0) {
            toast.error('Indique un monto válido (mayor o igual a 0).');
            return;
        }
        if (payload.arrival_point_id != null) {
            const ap = arrivalPoints.find((x) => Number(x.id) === Number(payload.arrival_point_id));
            if (
                ap &&
                ap.linked_terminal_id != null &&
                ap.linked_terminal_id !== '' &&
                Number(ap.linked_terminal_id) === Number(payload.departure_terminal_id)
            ) {
                toast.error('El punto de llegada no puede ser la misma terminal que la de origen.');
                return;
            }
        }
        try {
            if (formData.id) {
                await api.put(`/fare-rates/${formData.id}`, payload);
                toast.success('✓ Tarifa actualizada.');
            } else {
                await api.post('/fare-rates', payload);
                toast.success('✓ Tarifa creada.');
            }
            setShowForm(false);
            setFormData(emptyForm);
            fetchAll();
        } catch (err) {
            toast.error(err.response?.data?.message || err.response?.data?.error || 'Error al guardar.');
        }
    };

    const openEdit = (row) => {
        const tk = tierKeyForRow(row.passenger_min, row.passenger_max);
        let apId = row.arrival_point_id != null ? String(row.arrival_point_id) : '';
        if (apId && row.arrival_linked_terminal_id != null && Number(row.arrival_linked_terminal_id) === Number(row.departure_terminal_id)) {
            apId = '';
        }
        setFormData({
            id: row.id,
            departure_terminal_id: String(row.departure_terminal_id),
            arrival_point_id: apId,
            is_formal: Boolean(row.is_formal),
            tier_key: tk,
            passenger_min: row.passenger_min,
            passenger_max: row.passenger_max,
            amount: String(row.amount),
        });
        setShowForm(true);
        if (apId === '' && row.arrival_point_id != null) {
            toast.info('La llegada coincidía con el origen; elija otro destino o use el comodín.');
        }
    };

    const handleDelete = async () => {
        try {
            await api.delete(`/fare-rates/${deleteTarget.id}`);
            setDeleteTarget(null);
            toast.success('✓ Eliminada.');
            fetchAll();
        } catch {
            toast.error('No se pudo eliminar.');
            setDeleteTarget(null);
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Cargando...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
            <div
                className="fares-beta-banner"
                style={{
                    marginBottom: '1.25rem',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: '1px dashed var(--border-color)',
                    background: 'var(--surface-elevated)',
                    fontSize: '0.9rem',
                    color: 'var(--text-main)',
                }}
            >
                <strong style={{ color: 'var(--primary-color)' }}>Próximamente</strong>
                {' — '}
                Este módulo de tarifario está en preparación y <strong>no se usa</strong> en la emisión de tickets (el monto se ingresa manualmente en caja).
                Puede explorarlo, pero la operación diaria no depende de esta pantalla.
            </div>
            {deleteTarget && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999,
                    }}
                >
                    <div
                        className="card"
                        style={{
                            maxWidth: '420px',
                            width: '90%',
                            textAlign: 'center',
                            border: '1px solid var(--primary)',
                        }}
                    >
                        <AlertTriangle size={48} color="var(--warning)" style={{ marginBottom: '16px' }} />
                        <h3 style={{ marginBottom: '10px' }}>¿Eliminar esta tarifa?</h3>
                        <p className="text-muted" style={{ marginBottom: '24px' }}>
                            {deleteTarget.departure_terminal_name || `Terminal #${deleteTarget.departure_terminal_id}`} ·{' '}
                            {deleteTarget.is_formal ? 'Formal' : 'Informal'} · {deleteTarget.passenger_min}–{deleteTarget.passenger_max} pas.
                        </p>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                            <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
                                Cancelar
                            </button>
                            <button type="button" className="btn btn-primary" style={{ background: 'var(--danger)' }} onClick={handleDelete}>
                                Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Banknote size={26} className="text-primary" />
                    Tarifario
                </h2>
                <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                        setFormData(emptyForm);
                        setShowForm(true);
                    }}
                >
                    <Plus size={18} /> Nueva tarifa
                </button>
            </div>

            <p className="text-muted" style={{ marginTop: '12px', maxWidth: '720px', fontSize: '14px' }}>
                Defina montos por <strong>terminal de origen</strong>, <strong>punto de llegada</strong> (o comodín «cualquier destino»),{' '}
                <strong>conductor formal</strong> (vehículo con empresa ligada) o <strong>informal</strong>, y tramo de pasajeros. Las filas con llegada
                específica tienen prioridad sobre el comodín.
            </p>

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="card fares-form-panel"
                    style={{
                        marginTop: '20px',
                        padding: '1.25rem',
                        border: '2px solid var(--primary-color)',
                        boxShadow: '0 0 0 1px rgba(255, 215, 0, 0.15)',
                    }}
                >
                    <div className="fares-form-panel__head">
                        <h3 style={{ margin: 0 }}>{formData.id ? 'Editar tarifa' : 'Nueva tarifa'}</h3>
                        <div className="fares-form-panel__actions">
                            <button
                                type="button"
                                className="btn btn-secondary fares-form-cancel-btn"
                                onClick={() => {
                                    setShowForm(false);
                                }}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                className="btn fares-form-close-x"
                                title="Cerrar sin guardar"
                                aria-label="Cerrar formulario"
                                onClick={() => {
                                    setShowForm(false);
                                }}
                            >
                                <X size={22} strokeWidth={2.5} />
                            </button>
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Terminal de origen *</label>
                            <select
                                className="form-control form-select-enhanced"
                                value={formData.departure_terminal_id}
                                onChange={(e) => {
                                    const newDep = e.target.value;
                                    setFormData((prev) => {
                                        let nextArrival = prev.arrival_point_id;
                                        if (nextArrival) {
                                            const ap = arrivalPoints.find((p) => String(p.id) === String(nextArrival));
                                            if (
                                                ap &&
                                                ap.linked_terminal_id != null &&
                                                ap.linked_terminal_id !== '' &&
                                                Number(ap.linked_terminal_id) === Number(newDep)
                                            ) {
                                                nextArrival = '';
                                            }
                                        }
                                        return { ...prev, departure_terminal_id: newDep, arrival_point_id: nextArrival };
                                    });
                                }}
                                required
                            >
                                <option value="">— Seleccione —</option>
                                {terminals.map((t) => (
                                    <option key={t.id} value={String(t.id)}>
                                        {terminalNameDashCity(t)}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Punto de llegada</label>
                            <select
                                className="form-control form-select-enhanced"
                                value={formData.arrival_point_id}
                                onChange={(e) => setFormData({ ...formData, arrival_point_id: e.target.value })}
                            >
                                <option value="">Cualquier destino (comodín por defecto)</option>
                                {arrivalPointOptionsForForm.map((p) => (
                                    <option key={p.id} value={String(p.id)}>
                                        {arrivalLabelForPoint(p, terminals)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label>Tipo de conductor *</label>
                            <select
                                className="form-control form-select-enhanced"
                                value={formData.is_formal ? 'formal' : 'informal'}
                                onChange={(e) => setFormData({ ...formData, is_formal: e.target.value === 'formal' })}
                            >
                                <option value="formal">Formal (empresa ligada al vehículo)</option>
                                <option value="informal">Informal (sin empresa ligada)</option>
                            </select>
                        </div>
                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Tramo de pasajeros *</label>
                            <select
                                className="form-control form-select-enhanced"
                                value={formData.tier_key}
                                onChange={(e) => applyTierKey(e.target.value)}
                            >
                                {TIER_OPTIONS.map((t) => (
                                    <option key={t.key} value={t.key}>
                                        {t.label}
                                    </option>
                                ))}
                                <option value="custom">Personalizado (min / max)</option>
                            </select>
                        </div>
                        {formData.tier_key === 'custom' && (
                            <>
                                <div className="form-group">
                                    <label>Mín.</label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        className="form-control"
                                        value={formData.passenger_min}
                                        onChange={(e) =>
                                            setFormData({ ...formData, passenger_min: sanitizeUIntInput(e.target.value, 200) || '' })
                                        }
                                        placeholder="1"
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Máx.</label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        className="form-control"
                                        value={formData.passenger_max}
                                        onChange={(e) =>
                                            setFormData({ ...formData, passenger_max: sanitizeUIntInput(e.target.value, 200) || '' })
                                        }
                                        placeholder="4"
                                        required
                                    />
                                </div>
                            </>
                        )}
                        <div className="form-group">
                            <label>Monto (S/) *</label>
                            <input
                                type="text"
                                inputMode="decimal"
                                className="form-control"
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: sanitizeMoneyInput(e.target.value) })}
                                placeholder="0.00"
                                required
                            />
                        </div>
                    </div>

                    <div className="fares-form-footer-btns">
                        <button type="submit" className="btn btn-primary">
                            <Check size={18} /> Guardar
                        </button>
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                                setShowForm(false);
                            }}
                        >
                            Cerrar sin guardar
                        </button>
                    </div>
                </form>
            )}

            <div style={{ marginTop: '24px', overflowX: 'auto' }}>
                <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                    <thead>
                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                            <th style={{ padding: '10px 8px' }}>Origen</th>
                            <th style={{ padding: '10px 8px' }}>Llegada</th>
                            <th style={{ padding: '10px 8px' }}>Conductor</th>
                            <th style={{ padding: '10px 8px' }}>Pasajeros</th>
                            <th style={{ padding: '10px 8px' }}>Monto</th>
                            <th style={{ padding: '10px 8px' }} />
                        </tr>
                    </thead>
                    <tbody>
                        {items.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="text-muted" style={{ padding: '20px' }}>
                                    No hay tarifas. Tras la migración se cargan valores por defecto para Lima y Huancayo (formal); el informal en Huancayo debe
                                    agregarse aquí.
                                </td>
                            </tr>
                        ) : (
                            items.map((row) => (
                                <tr key={row.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                                    <td style={{ padding: '10px 8px' }}>
                                        {row.departure_terminal_name
                                            ? row.departure_terminal_city
                                                ? `${row.departure_terminal_name} - ${row.departure_terminal_city}`
                                                : row.departure_terminal_name
                                            : `#${row.departure_terminal_id}`}
                                    </td>
                                    <td style={{ padding: '10px 8px' }}>{arrivalLabelForFareRow(row, terminals)}</td>
                                    <td style={{ padding: '10px 8px' }}>{row.is_formal ? 'Formal' : 'Informal'}</td>
                                    <td style={{ padding: '10px 8px' }}>
                                        {row.passenger_min === row.passenger_max ? row.passenger_min : `${row.passenger_min}–${row.passenger_max}`}
                                    </td>
                                    <td style={{ padding: '10px 8px' }}>
                                        {new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(row.amount)}
                                    </td>
                                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', marginRight: '6px' }} onClick={() => openEdit(row)} title="Editar">
                                            <Edit2 size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-secondary"
                                            style={{ padding: '6px 10px', color: 'var(--danger)' }}
                                            onClick={() => setDeleteTarget(row)}
                                            title="Eliminar"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default FaresManage;
