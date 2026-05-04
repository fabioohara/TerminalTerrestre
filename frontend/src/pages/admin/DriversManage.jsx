import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Plus, Edit2, Trash2, X, Check, Users } from 'lucide-react';

const DriversManage = () => {
    const toast = useToast();
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ id: null, name: '', last_name: '', dni: '', nickname: '', phone: '' });
    useEffect(() => {
        fetchDrivers();
    }, []);

    const fetchDrivers = async () => {
        try {
            setLoading(true);
            const response = await api.get('/drivers');
            setDrivers(response.data);
        } catch (error) {
            toast.error('Error al cargar conductores.');
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (formData.id) {
                // Update
                await api.put(`/drivers/${formData.id}`, formData);
            } else {
                // Create
                await api.post('/drivers', formData);
            }
            setShowForm(false);
            setFormData({ id: null, name: '', last_name: '', dni: '', nickname: '', phone: '' });
            fetchDrivers();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Error al guardar el conductor');
        }
    };

    const handleEdit = (driver) => {
        setFormData({ ...driver });
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Seguro que deseas eliminar a este conductor?")) {
            try {
                await api.delete(`/drivers/${id}`);
                fetchDrivers();
            } catch (err) {
                toast.error('Error al eliminar conductor (Asegúrate de desasignarlo de sus vehículos primero).');
            }
        }
    };

    if (loading && drivers.length === 0) return <div>Cargando conductores...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2><Users size={24} className="inline-icon text-primary" style={{marginRight: '8px'}} />Gestión de Conductores</h2>
                    <p className="text-muted">Directorio de chóferes registrados (Independientes o de Empresa).</p>
                </div>
                {!showForm && (
                    <button className="btn btn-primary" onClick={() => { setShowForm(true); setFormData({ id: null, name: '', last_name: '', dni: '', nickname: '', phone: '' }); }}>
                        <Plus size={18} /> Nuevo Conductor
                    </button>
                )}
            </div>

            {showForm ? (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3>{formData.id ? 'Editar Conductor' : 'Nuevo Conductor'}</h3>
                    <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '15px' }}>
                        <div className="form-group">
                            <label>Nombre(s) *</label>
                            <input type="text" className="form-control" name="name" value={formData.name} onChange={handleInputChange} required />
                        </div>
                        <div className="form-group">
                            <label>Apellidos *</label>
                            <input type="text" className="form-control" name="last_name" value={formData.last_name || ''} onChange={handleInputChange} required />
                        </div>
                        <div className="form-group">
                            <label>DNI</label>
                            <input type="text" className="form-control" name="dni" value={formData.dni || ''} onChange={handleInputChange} placeholder="Ej: 40123456" maxLength={12} />
                        </div>
                        <div className="form-group">
                            <label>Apelativo (Opcional)</label>
                            <input type="text" className="form-control" name="nickname" value={formData.nickname || ''} onChange={handleInputChange} placeholder="Ej: Rayo" />
                        </div>
                        <div className="form-group">
                            <label>Teléfono Movil</label>
                            <input type="text" className="form-control" name="phone" value={formData.phone || ''} onChange={handleInputChange} />
                        </div>
                        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '10px', justifySelf: 'end', marginTop: '10px' }}>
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
                <div style={{ overflowX: 'auto' }}>
                    <table className="glass-table mt-4" style={{ width: '100%', textAlign: 'left' }}>
                        <thead>
                            <tr>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Nombres y Apellidos</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>DNI</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Vehículo</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Empresa</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Apelativo</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Teléfono</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'center' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {drivers.map(c => (
                                <tr key={c.id}>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', fontWeight: 'bold' }}>{c.name} {c.last_name}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{c.dni || '—'}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', fontFamily: 'monospace' }}>{c.vehicle_plate || '—'}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{c.company_name || <span className="text-muted">—</span>}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{c.nickname ? `"${c.nickname}"` : '--'}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{c.phone || '--'}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', textAlign: 'center' }}>
                                        <button className="btn btn-secondary" style={{ padding: '5px 10px', marginRight: '5px' }} onClick={() => handleEdit(c)} title="Editar">
                                            <Edit2 size={16} />
                                        </button>
                                        <button className="btn" style={{ padding: '5px 10px', background: 'var(--danger)', color: 'white' }} onClick={() => handleDelete(c.id)} title="Eliminar">
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {drivers.length === 0 && <tr><td colSpan="7" style={{padding: '20px', textAlign: 'center'}}>No hay conductores registrados</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default DriversManage;
