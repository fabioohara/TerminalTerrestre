import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RUTAS } from '../constants/rutas';

const ProtectedRoute = ({ allowedRoles }) => {
    const { isAuthenticated, user, loading } = useAuth();

    if (loading) {
        return <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh'}}>
            <h2>Cargando Sistema...</h2>
        </div>;
    }

    if (!isAuthenticated) {
        return <Navigate to={RUTAS.INICIAR_SESION} replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user?.role)) {
        return <Navigate to={RUTAS.NO_AUTORIZADO} replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;
