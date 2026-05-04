import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Plus, Edit2, Trash2, X, Check, AlertTriangle } from 'lucide-react';

const UsersManage = () => {
    const toast = useToast();
    const [users, setUsers] = useState([]);
    const [terminals, setTerminals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        id: null,
        name: '',
        username: '',
        password: '',
        role: 'cajero',
        terminal_id: '',
    });
    const [deleteTargetId, setDeleteTargetId] = useState(null);
    const [deleteTargetName, setDeleteTargetName] = useState('');

    useEffect(() => {
        fetchUsersAndTerminals();
    }, []);

    const fetchUsersAndTerminals = async () => {
        try {
            setLoading(true);
            const [usersRes, terminalsRes] = await Promise.all([api.get('/users'), api.get('/terminals')]);
            setUsers(usersRes.data);
            setTerminals(Array.isArray(terminalsRes.data) ? terminalsRes.data : []);
        } catch (error) {
            toast.error('Error al cargar usuarios o terminales.');
        } finally {
            setLoading(false);
        }
    };

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const response = await api.get('/users');
            setUsers(response.data);
        } catch (error) {
            toast.error('Error al cargar usuarios.');
        } finally {
            setLoading(false);
        }
    };

    /** Refresca terminales al abrir el formulario (p. ej. si se crearon desde otra pestaña). */
    const refreshTerminals = async () => {
        try {
            const res = await api.get('/terminals');
            setTerminals(Array.isArray(res.data) ? res.data : []);
        } catch {
            /* no bloquear el formulario */
        }
    };

    const handleInputChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const terminal_id =
                formData.role === 'cajero' && formData.terminal_id ? Number(formData.terminal_id) : null;
            if (formData.id) {
                const dataToSend = { name: formData.name, username: formData.username, role: formData.role, terminal_id };
                if (formData.password) dataToSend.password = formData.password;
                await api.put(`/users/${formData.id}`, dataToSend);
                toast.success(`✓ Usuario "${formData.name}" actualizado correctamente.`);
            } else {
                await api.post('/users', {
                    name: formData.name,
                    username: formData.username,
                    password: formData.password,
                    role: formData.role,
                    terminal_id,
                });
                toast.success(`✓ Usuario "${formData.name}" creado con éxito.`);
            }
            setShowForm(false);
            setFormData({ id: null, name: '', username: '', password: '', role: 'cajero', terminal_id: '' });
            fetchUsers();
        } catch (err) {
            toast.error(err.response?.data?.message || err.response?.data?.error || 'Error al guardar el usuario');
        }
    };

    const handleEdit = (user) => {
        setFormData({
            id: user.id,
            name: user.name,
            username: user.username,
            password: '',
            role: user.role,
            terminal_id: user.terminal_id ? String(user.terminal_id) : '',
        });
        setShowForm(true);
        refreshTerminals();
    };

    const confirmDelete = (user) => {
        setDeleteTargetId(user.id);
        setDeleteTargetName(user.name);
    };

    const handleDelete = async () => {
        try {
            await api.delete(`/users/${deleteTargetId}`);
            setDeleteTargetId(null);
            setDeleteTargetName('');
            toast.success('✓ Usuario eliminado correctamente.');
            fetchUsers();
        } catch (err) {
            toast.error('Error al eliminar usuario. Intenta de nuevo.');
            setDeleteTargetId(null);
        }
    };

    if (loading && users.length === 0) return <div style={{padding:'20px'}}>Cargando usuarios...</div>;

    return (
        <div className="card" style={{ padding: '2rem' }}>
            {/* Modal de confirmación de eliminación */}
            {deleteTargetId && (
                <div style={{
                    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
                }}>
                    <div style={{ background: '#1a1a1a', border: '1px solid var(--primary)', borderRadius: '12px', padding: '30px', maxWidth: '420px', width: '90%', textAlign: 'center' }}>
                        <AlertTriangle size={48} color="var(--warning)" style={{ marginBottom: '16px' }} />
                        <h3 style={{ marginBottom: '10px' }}>¿Eliminar usuario?</h3>
                        <p className="text-muted" style={{ marginBottom: '24px' }}>
                            Esta acción desactivará la cuenta de <strong>"{deleteTargetName}"</strong>. El usuario no podrá iniciar sesión.
                        </p>
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                            <button className="btn btn-secondary" onClick={() => setDeleteTargetId(null)}>
                                <X size={16} /> Cancelar
                            </button>
                            <button className="btn" style={{ background: 'var(--danger)', color: 'white' }} onClick={handleDelete}>
                                <Trash2 size={16} /> Sí, eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2>Gestión de Usuarios</h2>
                    <p className="text-muted">Administra los accesos de cajeros, contadores y administradores.</p>
                </div>
                {!showForm && (
                    <button className="btn btn-primary" onClick={() => {
                        setShowForm(true);
                        setFormData({ id: null, name: '', username: '', password: '', role: 'cajero', terminal_id: '' });
                        refreshTerminals();
                    }}>
                        <Plus size={18} /> Nuevo Usuario
                    </button>
                )}
            </div>

            {showForm ? (
                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3 style={{ marginBottom: '15px' }}>{formData.id ? 'Editar Usuario' : 'Nuevo Usuario'}</h3>
                    <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                        <div className="form-group">
                            <label>Nombre Completo *</label>
                            <input type="text" className="form-control" name="name" value={formData.name} onChange={handleInputChange} required />
                        </div>
                        <div className="form-group">
                            <label>Usuario (Login) *</label>
                            <input type="text" className="form-control" name="username" value={formData.username} onChange={handleInputChange} required />
                        </div>
                        <div className="form-group">
                            <label>Contraseña {formData.id ? <span className="text-muted">(vacío = no cambiar)</span> : '*'}</label>
                            <input type="password" className="form-control" name="password" value={formData.password} onChange={handleInputChange} required={!formData.id} minLength={6} />
                            <p className="text-muted" style={{ fontSize: '11px', marginTop: '6px' }}>
                                Mínimo 6 caracteres. Use una contraseña segura (letras, números).
                            </p>
                        </div>
                        <div className="form-group">
                            <label>Rol *</label>
                            <select className="form-control" name="role" value={formData.role} onChange={handleInputChange}>
                                <option value="admin">Administrador</option>
                                <option value="cajero">Cajero</option>
                                <option value="contador">Contador</option>
                            </select>
                        </div>
                        {formData.role === 'cajero' && (
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label>Terminal asignada *</label>
                                <select
                                    className="form-control"
                                    name="terminal_id"
                                    value={formData.terminal_id}
                                    onChange={handleInputChange}
                                    required
                                >
                                    <option value="">-- Seleccionar terminal --</option>
                                    {terminals.map((t) => (
                                        <option key={t.id} value={String(t.id)}>
                                            {t.name} ({t.city})
                                        </option>
                                    ))}
                                </select>
                                {terminals.length === 0 && (
                                    <p className="text-muted" style={{ fontSize: '12px', marginTop: '8px' }}>
                                        No hay terminales en el catálogo. Cree terminales en <strong>Gestión de Terminales</strong> primero.
                                    </p>
                                )}
                            </div>
                        )}
                        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                                <X size={18} /> Cancelar
                            </button>
                            <button type="submit" className="btn btn-primary">
                                <Check size={18} /> {formData.id ? 'Actualizar' : 'Crear Usuario'}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ borderBottom: '2px solid rgba(255,255,255,0.1)' }}>
                                <th style={{ padding: '12px' }}>Nombre</th>
                                <th style={{ padding: '12px' }}>Usuario</th>
                                <th style={{ padding: '12px' }}>Rol</th>
                                <th style={{ padding: '12px' }}>Terminal</th>
                                <th style={{ padding: '12px', textAlign: 'center' }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map(u => (
                                <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                    <td style={{ padding: '12px' }}>{u.name}</td>
                                    <td style={{ padding: '12px', color: 'rgba(255,255,255,0.6)' }}>{u.username}</td>
                                    <td style={{ padding: '12px' }}>
                                        <span className={`status-badge status-${u.role === 'admin' ? 'active' : u.role === 'cajero' ? 'success' : 'warning'}`}>
                                            {u.role === 'admin' ? 'Administrador' : u.role === 'cajero' ? 'Cajero' : 'Contador'}
                                        </span>
                                    </td>
                                    <td style={{ padding: '12px', color: 'rgba(255,255,255,0.65)', fontSize: '13px' }}>
                                        {u.terminal_name || '—'}
                                    </td>
                                    <td style={{ padding: '12px', textAlign: 'center' }}>
                                        <button className="btn btn-secondary" style={{ padding: '6px 12px', marginRight: '6px' }} onClick={() => handleEdit(u)} title="Editar">
                                            <Edit2 size={15} />
                                        </button>
                                        <button
                                            className="btn"
                                            style={{ padding: '6px 12px', background: u.username === 'admin' ? '#444' : 'var(--danger)', color: 'white', cursor: u.username === 'admin' ? 'not-allowed' : 'pointer' }}
                                            onClick={() => u.username !== 'admin' && confirmDelete(u)}
                                            title={u.username === 'admin' ? 'No se puede eliminar el admin principal' : 'Eliminar'}
                                            disabled={u.username === 'admin'}
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {users.length === 0 && (
                                <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center' }}>No hay usuarios registrados.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default UsersManage;
