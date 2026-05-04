import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Plus, Edit2, Trash2, X, Check, Building } from 'lucide-react';

const CompaniesManage = () => {
    const toast = useToast();
    const [companies, setCompanies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ id: null, ruc: '', name: '', manager: '', address: '', phone: '' });
    useEffect(() => {
        fetchCompanies();
    }, []);

    const fetchCompanies = async () => {
        try {
            setLoading(true);
            const response = await api.get('/companies');
            setCompanies(response.data);
        } catch (error) {
            toast.error('Error al cargar empresas.');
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
                await api.put(`/companies/${formData.id}`, formData);
            } else {
                // Create
                await api.post('/companies', formData);
            }
            setShowForm(false);
            setFormData({ id: null, ruc: '', name: '', manager: '', address: '', phone: '' });
            fetchCompanies();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Error al guardar la empresa');
        }
    };

    const handleEdit = (company) => {
        setFormData({ ...company });
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Seguro que deseas eliminar esta empresa?")) {
            try {
                await api.delete(`/companies/${id}`);
                fetchCompanies();
            } catch (err) {
                toast.error('Error al eliminar empresa (Asegúrate que no tenga vehículos asociados).');
            }
        }
    };

    if (loading && companies.length === 0) return <div>Cargando empresas...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2><Building size={24} className="inline-icon text-primary" style={{marginRight: '8px'}} />Gestión de Empresas</h2>
                    <p className="text-muted">Administra las flotas de transporte registradas en el terminal.</p>
                </div>
                {!showForm && (
                    <button className="btn btn-primary" onClick={() => { setShowForm(true); setFormData({ id: null, ruc: '', name: '', manager: '', address: '', phone: '' }); }}>
                        <Plus size={18} /> Nueva Empresa
                    </button>
                )}
            </div>

            {showForm ? (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3>{formData.id ? 'Editar Empresa' : 'Nueva Empresa'}</h3>
                    <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'revert', gap: '15px', marginTop: '15px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '15px' }}>
                            <div className="form-group">
                                <label>RUC *</label>
                                <input type="text" className="form-control" name="ruc" value={formData.ruc} onChange={handleInputChange} required />
                            </div>
                            <div className="form-group">
                                <label>Empresa (razón social) *</label>
                                <input type="text" className="form-control" name="name" value={formData.name} onChange={handleInputChange} required />
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                            <div className="form-group">
                                <label>Gerente</label>
                                <input type="text" className="form-control" name="manager" value={formData.manager || ''} onChange={handleInputChange} />
                            </div>
                            <div className="form-group">
                                <label>Teléfono</label>
                                <input type="text" className="form-control" name="phone" value={formData.phone || ''} onChange={handleInputChange} />
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Dirección</label>
                            <input type="text" className="form-control" name="address" value={formData.address || ''} onChange={handleInputChange} />
                        </div>
                        <div style={{ display: 'flex', gap: '10px', justifySelf: 'end', marginTop: '10px' }}>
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
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>RUC</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Empresa</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Gerente</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Unidades</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Teléfono</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'center' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {companies.map(c => (
                                <tr key={c.id}>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', fontWeight: 'bold' }}>{c.ruc}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{c.name}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{c.manager || '--'}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', fontWeight: '600' }}>{c.vehicle_count ?? 0}</td>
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
                            {companies.length === 0 && <tr><td colSpan="6" style={{padding: '20px', textAlign: 'center'}}>No hay empresas registradas</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default CompaniesManage;
