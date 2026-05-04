import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Plus, Edit2, Trash2, X, Check, MapPinned, AlertTriangle, Shield } from 'lucide-react';
import './ArrivalPointsManage.css';

function isProtectedArrivalPoint(p) {
    return p?.is_system_base === true || p?.is_system_base === 1;
}

/** Hub predeterminado: flag BD o vínculo a Terminal Lima / Huancayo (misma regla que el backend). */
function isLockedHubArrivalPoint(p, hubTerminalIds) {
    if (!p) return false;
    if (isProtectedArrivalPoint(p)) return true;
    const tid = p.linked_terminal_id;
    if (tid == null || tid === '') return false;
    return hubTerminalIds.has(Number(tid));
}

const ArrivalPointsManage = () => {
    const toast = useToast();
    const [items, setItems] = useState([]);
    const [terminals, setTerminals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        id: null,
        place_name: '',
        department: '',
        address: '',
        linked_terminal_id: '',
    });
    const [deleteTarget, setDeleteTarget] = useState(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                const [apRes, tRes] = await Promise.all([api.get('/arrival-points'), api.get('/terminals')]);
                if (!cancelled) {
                    setItems(apRes.data || []);
                    setTerminals(tRes.data || []);
                }
            } catch {
                if (!cancelled) toast.error('Error al cargar puntos de llegada o terminales.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const hubTerminalIds = useMemo(() => {
        const ids = new Set();
        for (const t of terminals) {
            if (t.name === 'Terminal Lima' || t.name === 'Terminal Huancayo') {
                ids.add(Number(t.id));
            }
        }
        return ids;
    }, [terminals]);

    const fetchItems = async () => {
        try {
            setLoading(true);
            const [apRes, tRes] = await Promise.all([api.get('/arrival-points'), api.get('/terminals')]);
            setItems(apRes.data || []);
            setTerminals(tRes.data || []);
        } catch {
            toast.error('Error al cargar puntos de llegada.');
        } finally {
            setLoading(false);
        }
    };

    const terminalLabel = (tid) => {
        if (tid == null || tid === '') return null;
        const t = terminals.find((x) => Number(x.id) === Number(tid));
        return t ? `${t.name} (${t.city})` : `Terminal #${tid}`;
    };

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const { id, ...payload } = formData;
            if (id) {
                await api.put(`/arrival-points/${id}`, payload);
                toast.success('✓ Punto actualizado.');
            } else {
                await api.post('/arrival-points', payload);
                toast.success('✓ Punto creado.');
            }
            setShowForm(false);
            setFormData({ id: null, place_name: '', department: '', address: '', linked_terminal_id: '' });
            fetchItems();
        } catch (err) {
            toast.error(err.response?.data?.message || err.response?.data?.error || 'Error al guardar.');
        }
    };

    const handleDelete = async () => {
        try {
            await api.delete(`/arrival-points/${deleteTarget.id}`);
            setDeleteTarget(null);
            toast.success('✓ Eliminado.');
            fetchItems();
        } catch {
            toast.error('No se pudo eliminar.');
            setDeleteTarget(null);
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Cargando...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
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
                        style={{
                            background: '#1a1a1a',
                            border: '1px solid var(--primary)',
                            borderRadius: '12px',
                            padding: '30px',
                            maxWidth: '420px',
                            width: '90%',
                            textAlign: 'center',
                        }}
                    >
                        <AlertTriangle size={48} color="var(--warning)" style={{ marginBottom: '16px' }} />
                        <h3 style={{ marginBottom: '10px' }}>¿Eliminar punto de llegada?</h3>
                        <p className="text-muted" style={{ marginBottom: '24px' }}>
                            <strong>{deleteTarget.place_name}</strong>
                        </p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                            <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
                                <X size={16} /> Cancelar
                            </button>
                            <button type="button" className="btn" style={{ background: 'var(--danger)', color: 'white' }} onClick={handleDelete}>
                                <Trash2 size={16} /> Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <header className="arrival-points-header">
                <div className="arrival-points-header__top">
                    <h2 className="arrival-points-header__title">
                        <MapPinned size={26} className="text-primary" aria-hidden />
                        Puntos de llegada
                    </h2>
                    {!showForm && (
                        <div className="arrival-points-header__actions">
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => {
                                    setShowForm(true);
                                    setFormData({ id: null, place_name: '', department: '', address: '', linked_terminal_id: '' });
                                }}
                            >
                                <Plus size={18} /> Nuevo punto
                            </button>
                        </div>
                    )}
                </div>
                <p className="text-muted arrival-points-header__help">
                    Ciudades o lugares de destino. Los puntos predeterminados vinculados a <strong>Terminal Lima</strong> y <strong>Terminal Huancayo</strong> no se
                    pueden eliminar; solo puede editar la <strong>dirección</strong> (texto de calle / referencia). El resto es editable por completo. Opcionalmente
                    vincule otros puntos a una <strong>terminal del catálogo</strong> para la ruta «terminal a terminal».
                </p>
            </header>

            {showForm ? (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3 style={{ marginBottom: '15px' }}>
                        {formData.id && isLockedHubArrivalPoint(formData, hubTerminalIds)
                            ? 'Editar punto predeterminado (solo dirección)'
                            : formData.id
                              ? 'Editar punto'
                              : 'Nuevo punto'}
                    </h3>
                    {formData.id && isLockedHubArrivalPoint(formData, hubTerminalIds) && (
                        <p className="text-muted" style={{ marginBottom: '16px', fontSize: '14px' }}>
                            Este destino está vinculado al hub <strong>Lima</strong> o <strong>Huancayo</strong>. Solo puede modificar el texto de la dirección; ciudad,
                            departamento y terminal no son editables.
                        </p>
                    )}
                    <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                        <div className="form-group">
                            <label>Ciudad / lugar *</label>
                            <input
                                type="text"
                                className="form-control"
                                name="place_name"
                                value={formData.place_name}
                                onChange={handleInputChange}
                                required
                                disabled={Boolean(formData.id && isLockedHubArrivalPoint(formData, hubTerminalIds))}
                            />
                        </div>
                        <div className="form-group">
                            <label>Departamento *</label>
                            <input
                                type="text"
                                className="form-control"
                                name="department"
                                value={formData.department}
                                onChange={handleInputChange}
                                required
                                disabled={Boolean(formData.id && isLockedHubArrivalPoint(formData, hubTerminalIds))}
                            />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label>Dirección (opcional)</label>
                            <input type="text" className="form-control" name="address" value={formData.address} onChange={handleInputChange} />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label>Terminal vinculada (opcional)</label>
                            <select
                                className="form-control"
                                name="linked_terminal_id"
                                value={formData.linked_terminal_id}
                                onChange={handleInputChange}
                                disabled={Boolean(formData.id && isLockedHubArrivalPoint(formData, hubTerminalIds))}
                            >
                                <option value="">— Ninguna (solo catálogo de destinos) —</option>
                                {terminals.map((t) => (
                                    <option key={t.id} value={String(t.id)}>
                                        {t.name} ({t.city})
                                    </option>
                                ))}
                            </select>
                            <small className="text-muted" style={{ display: 'block', marginTop: '6px' }}>
                                Si asigna la terminal de <strong>Lima</strong> o <strong>Huancayo</strong>, al emitir en modo «Terminal a terminal» se usará este
                                punto como llegada al salir del otro hub.
                            </small>
                        </div>
                        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                                <X size={18} /> Cancelar
                            </button>
                            <button type="submit" className="btn btn-primary">
                                <Check size={18} /> Guardar
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
                    {items.map((p) => (
                        <div
                            key={p.id}
                            className="card"
                            style={{
                                padding: '18px',
                                border: '1px solid rgba(255,255,255,0.08)',
                                background: 'rgba(255,255,255,0.03)',
                            }}
                        >
                            <div style={{ fontWeight: '700', fontSize: '16px', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                {p.place_name}
                                {isLockedHubArrivalPoint(p, hubTerminalIds) && (
                                    <span
                                        style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            padding: '2px 8px',
                                            borderRadius: '6px',
                                            background: 'rgba(100, 181, 246, 0.15)',
                                            border: '1px solid rgba(100, 181, 246, 0.35)',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                        }}
                                    >
                                        <Shield size={12} /> Predeterminado
                                    </span>
                                )}
                            </div>
                            <div className="text-muted" style={{ fontSize: '13px', marginBottom: '4px' }}>
                                {p.department}
                            </div>
                            {p.address && (
                                <div className="text-muted" style={{ fontSize: '12px', marginBottom: '12px' }}>
                                    {p.address}
                                </div>
                            )}
                            {p.linked_terminal_id != null && Number(p.linked_terminal_id) > 0 && (
                                <div
                                    style={{
                                        fontSize: '12px',
                                        marginBottom: '12px',
                                        padding: '6px 10px',
                                        borderRadius: '6px',
                                        background: 'rgba(255,215,0,0.1)',
                                        border: '1px solid rgba(255,215,0,0.25)',
                                    }}
                                >
                                    <strong>Terminal vinculada:</strong> {terminalLabel(p.linked_terminal_id) || `#${p.linked_terminal_id}`}
                                </div>
                            )}
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    style={{ padding: '6px 12px' }}
                                    onClick={() => {
                                        setFormData({
                                            ...p,
                                            linked_terminal_id:
                                                p.linked_terminal_id != null && p.linked_terminal_id !== ''
                                                    ? String(p.linked_terminal_id)
                                                    : '',
                                        });
                                        setShowForm(true);
                                    }}
                                >
                                    <Edit2 size={14} /> Editar
                                </button>
                                {!isLockedHubArrivalPoint(p, hubTerminalIds) && (
                                    <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', color: '#ff6b6b' }} onClick={() => setDeleteTarget(p)}>
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                    {items.length === 0 && <p className="text-muted">No hay puntos registrados.</p>}
                </div>
            )}
        </div>
    );
};

export default ArrivalPointsManage;
