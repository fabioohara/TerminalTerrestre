import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { devError } from '../../utils/logger';
import { formatPlateAsTyping, normalizePeruPlate, formatPlateDisplay } from '../../utils/platePeru';
import { Plus, Edit2, Trash2, X, Check } from 'lucide-react';

const VehiclesManage = () => {
    const toast = useToast();
    const [vehicles, setVehicles] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({ id: null, plate: '', type: 'auto', seat_count: '', company_id: '', driver_id: '' });
    useEffect(() => {
        fetchDependencies();
        fetchVehicles();
    }, []);

    const fetchDependencies = async () => {
        try {
            const [compRes, drivRes] = await Promise.all([
                api.get('/companies'),
                api.get('/drivers')
            ]);
            setCompanies(compRes.data);
            setDrivers(drivRes.data);
        } catch (error) {
            devError("Error cargando catálogos", error);
        }
    };

    const fetchVehicles = async () => {
        try {
            setLoading(true);
            const response = await api.get('/vehicles');
            setVehicles(response.data);
        } catch (error) {
            toast.error('Error al cargar vehículos.');
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        if (name === 'plate') {
            setFormData({ ...formData, plate: formatPlateAsTyping(value) });
            return;
        }
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const plateCanon = normalizePeruPlate(formData.plate);
        if (!plateCanon) {
            toast.error('Placa inválida: 6 caracteres alfanuméricos en formato XXX-XXX (ej. A3W-XU5).');
            return;
        }
        const sc = formData.seat_count === '' || formData.seat_count == null ? NaN : Number(formData.seat_count);
        if (!Number.isFinite(sc) || sc < 1 || sc > 200) {
            toast.error('Indique la cantidad de asientos (entero entre 1 y 200).');
            return;
        }
        try {
            const payload = { ...formData, plate: plateCanon, seat_count: Math.floor(sc) };
            if (!payload.company_id) payload.company_id = null;
            if (!payload.driver_id) payload.driver_id = null;

            if (formData.id) {
                await api.put(`/vehicles/${formData.id}`, payload);
            } else {
                await api.post('/vehicles', payload);
            }
            setShowForm(false);
            setFormData({ id: null, plate: '', type: 'auto', seat_count: '', company_id: '', driver_id: '' });
            fetchVehicles();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Error al guardar el vehículo');
        }
    };

    const handleEdit = (vehicle) => {
        setFormData({ 
            id: vehicle.id, 
            plate: formatPlateDisplay(vehicle.plate), 
            type: vehicle.type || 'auto',
            seat_count: vehicle.seat_count != null ? String(vehicle.seat_count) : '',
            company_id: vehicle.company_id || '', 
            driver_id: vehicle.driver_id || '' 
        });
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        if (window.confirm("¿Seguro que deseas eliminar este vehículo?")) {
            try {
                await api.delete(`/vehicles/${id}`);
                fetchVehicles();
            } catch (err) {
                toast.error('Error al eliminar vehículo.');
            }
        }
    };

    if (loading && vehicles.length === 0) return <div>Cargando parque automotor...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2>Gestión de Vehículos</h2>
                    <p className="text-muted">Asigna vehículos a empresas y conductores registrados.</p>
                </div>
                {!showForm && (
                    <button className="btn btn-primary" onClick={() => { setShowForm(true); setFormData({ id: null, plate: '', type: 'auto', seat_count: '', company_id: '', driver_id: '' }); }}>
                        <Plus size={18} /> Nuevo Vehículo
                    </button>
                )}
            </div>

            {showForm ? (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3>{formData.id ? 'Editar Vehículo' : 'Nuevo Vehículo'}</h3>
                    <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '15px' }}>
                        <div className="form-group">
                            <label>Placa (Perú) *</label>
                            <input
                                type="text"
                                className="form-control"
                                name="plate"
                                value={formData.plate}
                                onChange={handleInputChange}
                                onBlur={() =>
                                    setFormData((f) => ({
                                        ...f,
                                        plate: normalizePeruPlate(f.plate) || formatPlateAsTyping(f.plate),
                                    }))
                                }
                                placeholder="Ej: A3W-XU5"
                                maxLength={7}
                                title="Tres letras y tres números (formato Perú)"
                                required
                            />
                        </div>
                        <div className="form-group">
                            <label>Tipo de Vehículo *</label>
                            <select className="form-control" name="type" value={formData.type} onChange={handleInputChange} required>
                                <option value="auto">Auto</option>
                                <option value="camioneta">Camioneta</option>
                            </select>
                        </div>
                        
                        <div className="form-group">
                            <label>Asientos (pasajeros) *</label>
                            <input
                                type="number"
                                className="form-control"
                                name="seat_count"
                                min={1}
                                max={200}
                                value={formData.seat_count}
                                onChange={handleInputChange}
                                placeholder="Ej: 4"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Empresa (opcional: sin empresa / independiente)</label>
                            <select className="form-control" name="company_id" value={formData.company_id} onChange={handleInputChange}>
                                <option value="">Sin empresa / independiente</option>
                                {companies.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        
                        <div className="form-group">
                            <label>Conductor Asignado</label>
                            <select className="form-control" name="driver_id" value={formData.driver_id} onChange={handleInputChange}>
                                <option value="">-- Seleccionar Conductor --</option>
                                {drivers.map(d => (
                                    <option key={d.id} value={d.id}>{d.name} {d.last_name}</option>
                                ))}
                            </select>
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
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Placa</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Tipo</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Asientos</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Empresa</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Conductor Asignado</th>
                                <th style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'center' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {vehicles.map(v => (
                                <tr key={v.id}>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', fontWeight: 'bold' }}>
                                        <div style={{ background: 'rgba(255,215,0,0.15)', color: 'var(--primary)', padding: '4px 8px', borderRadius: '4px', display: 'inline-block', border: '1px solid var(--primary)' }}>
                                            {formatPlateDisplay(v.plate)}
                                        </div>
                                    </td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{v.type}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>{v.seat_count != null ? v.seat_count : '—'}</td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        {v.company_name ? v.company_name : <span className="text-muted">Independiente</span>}
                                    </td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        {v.driver_name ? `${v.driver_name} ${v.driver_last_name}` : <span className="text-warning">Sin Asignar</span>}
                                    </td>
                                    <td style={{ padding: '10px', borderBottom: '1px solid rgba(255,255,255,0.05)', textAlign: 'center' }}>
                                        <button className="btn btn-secondary" style={{ padding: '5px 10px', marginRight: '5px' }} onClick={() => handleEdit(v)} title="Editar">
                                            <Edit2 size={16} />
                                        </button>
                                        <button className="btn" style={{ padding: '5px 10px', background: 'var(--danger)', color: 'white' }} onClick={() => handleDelete(v.id)} title="Eliminar">
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {vehicles.length === 0 && <tr><td colSpan="6" style={{padding: '20px', textAlign: 'center'}}>No hay vehículos registrados</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default VehiclesManage;
