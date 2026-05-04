import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Plus, Edit2, Trash2, X, Check, MapPin, AlertTriangle } from 'lucide-react';

const TerminalsManage = () => {
    const toast = useToast();
    const [terminals, setTerminals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ id: null, name: '', city: '', address: '' });
    const [deleteTarget, setDeleteTarget] = useState(null);

    useEffect(() => { fetchTerminals(); }, []);

    const fetchTerminals = async () => {
        try {
            setLoading(true);
            const res = await api.get('/terminals');
            setTerminals(res.data);
        } catch {
            toast.error('Error al cargar terminales.');
        }
        finally { setLoading(false); }
    };

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (formData.id) {
                await api.put(`/terminals/${formData.id}`, formData);
                toast.success('✓ Terminal actualizada.');
            } else {
                await api.post('/terminals', formData);
                toast.success('✓ Terminal creada.');
            }
            setShowForm(false);
            setFormData({ id: null, name: '', city: '', address: '' });
            fetchTerminals();
            // Refresh localStorage if this terminal was selected
            const saved = localStorage.getItem('activeTerminal');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.id === formData.id) {
                    localStorage.setItem('activeTerminal', JSON.stringify({ ...parsed, ...formData }));
                }
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Error al guardar.');
        }
    };

    const handleDelete = async () => {
        try {
            await api.delete(`/terminals/${deleteTarget.id}`);
            setDeleteTarget(null);
            toast.success('✓ Terminal eliminada.');
            fetchTerminals();
        } catch (err) {
            toast.error(err.response?.data?.message || 'No se pudo eliminar la terminal.');
            setDeleteTarget(null);
        }
    };

    if (loading) return <div style={{ padding: '20px' }}>Cargando...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
            {/* Modal de confirmación */}
            {deleteTarget && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
                    <div style={{ background: '#1a1a1a', border: '1px solid var(--primary)', borderRadius: '12px', padding: '30px', maxWidth: '420px', width: '90%', textAlign: 'center' }}>
                        <AlertTriangle size={48} color="var(--warning)" style={{ marginBottom: '16px' }} />
                        <h3 style={{ marginBottom: '10px' }}>¿Eliminar terminal?</h3>
                        <p className="text-muted" style={{ marginBottom: '24px' }}>Se eliminará <strong>"{deleteTarget.name}"</strong>. Esto no afecta tickets ya registrados.</p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                            <button className="btn btn-secondary" onClick={() => setDeleteTarget(null)}><X size={16} /> Cancelar</button>
                            <button className="btn" style={{ background: 'var(--danger)', color: 'white' }} onClick={handleDelete}><Trash2 size={16} /> Eliminar</button>
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2>Gestión de Terminales</h2>
                    <p className="text-muted">Lima y Huancayo son terminales del sistema (no eliminables).</p>
                </div>
                {!showForm && (
                    <button className="btn btn-primary" onClick={() => { setShowForm(true); setFormData({ id: null, name: '', city: '', address: '' }); }}>
                        <Plus size={18} /> Nueva Terminal
                    </button>
                )}
            </div>

            {showForm && (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3 style={{ marginBottom: '15px' }}>{formData.id ? 'Editar Terminal' : 'Nueva Terminal'}</h3>
                    <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                        <div className="form-group">
                            <label>Nombre de la Terminal *</label>
                            <input type="text" className="form-control" name="name" value={formData.name} onChange={handleInputChange} placeholder="Ej: Terminal Lima" required />
                        </div>
                        <div className="form-group">
                            <label>Ciudad *</label>
                            <input type="text" className="form-control" name="city" value={formData.city} onChange={handleInputChange} placeholder="Ej: Lima" required />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                            <label>Dirección (Opcional)</label>
                            <input type="text" className="form-control" name="address" value={formData.address} onChange={handleInputChange} placeholder="Ej: Av. Javier Prado 123" />
                        </div>
                        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}><X size={18} /> Cancelar</button>
                            <button type="submit" className="btn btn-primary"><Check size={18} /> {formData.id ? 'Actualizar' : 'Crear'}</button>
                        </div>
                    </form>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
                {terminals.map(t => (
                    <div key={t.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)', padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                                <MapPin size={18} color="var(--primary)" />
                                <span style={{ fontWeight: 'bold', fontSize: '15px' }}>{t.name}</span>
                            </div>
                            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>{t.city}</div>
                            {t.address && <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '12px', marginTop: '4px' }}>{t.address}</div>}
                            <div style={{ fontSize: '12px', marginTop: '10px', color: 'rgba(255,255,255,0.5)', lineHeight: 1.4 }}>
                                <span style={{ color: 'rgba(255,255,255,0.65)', fontWeight: 600 }}>Cajeros asignados: </span>
                                {Array.isArray(t.assigned_cashiers) && t.assigned_cashiers.length > 0
                                    ? t.assigned_cashiers.map((c) => c.name).join(', ')
                                    : <span className="text-muted">Ninguno</span>}
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                            <button className="btn btn-secondary" style={{ padding: '5px 10px' }} onClick={() => { setFormData({ ...t }); setShowForm(true); }}><Edit2 size={14} /></button>
                            {t.is_system_default ? (
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    style={{ padding: '5px 10px', opacity: 0.45, cursor: 'not-allowed' }}
                                    title="Terminal del sistema (Lima / Huancayo): no se puede eliminar"
                                    disabled
                                >
                                    <Trash2 size={14} />
                                </button>
                            ) : (
                                <button className="btn" style={{ padding: '5px 10px', background: 'var(--danger)', color: 'white' }} onClick={() => setDeleteTarget(t)} title="Eliminar terminal">
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {terminals.length === 0 && <p className="text-muted">No hay terminales registradas.</p>}
            </div>
        </div>
    );
};

export default TerminalsManage;
