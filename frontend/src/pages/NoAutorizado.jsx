import { Link } from 'react-router-dom';
import { RUTAS } from '../constants/rutas';

export default function NoAutorizado() {
    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '24px',
                background: 'var(--bg-app, #0f1419)',
                color: 'var(--text-main, #e7e9ea)',
            }}
        >
            <h1 style={{ marginBottom: '8px' }}>No autorizado</h1>
            <p style={{ opacity: 0.85, marginBottom: '24px', textAlign: 'center', maxWidth: '420px' }}>
                No tienes permiso para acceder a esta sección.
            </p>
            <Link to={RUTAS.PANEL} className="btn btn-primary">
                Ir al panel
            </Link>
        </div>
    );
}
