import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { TerminalProvider } from './context/TerminalContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/layout/Layout';
import { useAuth } from './context/AuthContext';
import { RUTAS } from './constants/rutas';

// Pages
import Login from './pages/login/Login';
import Dashboard from './pages/dashboard/Dashboard';
import TicketEmit from './pages/tickets/TicketEmit';
import TicketScan from './pages/tickets/TicketScan';
import Reports from './pages/reports/Reports';
import IncomeReports from './pages/reports/IncomeReports';
import UsersManage from './pages/admin/UsersManage';
import CompaniesManage from './pages/admin/CompaniesManage';
import DriversManage from './pages/admin/DriversManage';
import VehiclesManage from './pages/admin/VehiclesManage';
import TerminalsManage from './pages/admin/TerminalsManage';
import ArrivalPointsManage from './pages/admin/ArrivalPointsManage';
import FaresManage from './pages/admin/FaresManage';
import Notifications from './pages/admin/Notifications';
import NoAutorizado from './pages/NoAutorizado';

const A = RUTAS.ADMIN;

// Redirige al inicio según rol
const HomeRedirect = () => {
    const { user } = useAuth();
    if (!user) return <Navigate to={RUTAS.INICIAR_SESION} replace />;
    if (user.role === 'cajero') return <Navigate to={RUTAS.BOLETOS_NUEVO} replace />;
    return <Navigate to={RUTAS.PANEL} replace />;
};

function App() {
  return (
    <ThemeProvider>
    <AuthProvider>
      <TerminalProvider>
      <ToastProvider>
      <Router>
        <Routes>
            <Route path={RUTAS.INICIAR_SESION} element={<Login />} />
            <Route path={RUTAS.NO_AUTORIZADO} element={<NoAutorizado />} />

            {/* Compatibilidad: URLs antiguas en inglés */}
            <Route path="/login" element={<Navigate to={RUTAS.INICIAR_SESION} replace />} />
            <Route path="/dashboard" element={<Navigate to={RUTAS.PANEL} replace />} />
            <Route path="/reports" element={<Navigate to={RUTAS.TICKETS} replace />} />
            {/* Antes «/reportes» era el listado de tickets; ahora el listado es /registro-tickets */}
            <Route path="/reportes/listado" element={<Navigate to={RUTAS.TICKETS} replace />} />
            <Route path="/tickets/new" element={<Navigate to={RUTAS.BOLETOS_NUEVO} replace />} />
            <Route path="/tickets/scan" element={<Navigate to={RUTAS.BOLETOS_ESCANEAR} replace />} />
            <Route path="/admin/notifications" element={<Navigate to={A.NOTIFICACIONES} replace />} />
            <Route path="/admin/users" element={<Navigate to={A.USUARIOS} replace />} />
            <Route path="/admin/companies" element={<Navigate to={A.EMPRESAS} replace />} />
            <Route path="/admin/drivers" element={<Navigate to={A.CONDUCTORES} replace />} />
            <Route path="/admin/vehicles" element={<Navigate to={A.VEHICULOS} replace />} />
            <Route path="/admin/terminals" element={<Navigate to={A.TERMINALES} replace />} />
            <Route path="/admin/arrival-points" element={<Navigate to={A.PUNTOS_LLEGADA} replace />} />
            <Route path="/admin/fare-rates" element={<Navigate to={A.TARIFAS} replace />} />
            <Route path="/unauthorized" element={<Navigate to={RUTAS.NO_AUTORIZADO} replace />} />

            <Route path="/" element={<HomeRedirect />} />

            <Route element={<Layout />}>
                <Route element={<ProtectedRoute allowedRoles={['admin', 'contador']} />}>
                    <Route path={RUTAS.PANEL} element={<Dashboard />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['admin', 'contador', 'cajero']} />}>
                    <Route path={RUTAS.TICKETS} element={<Reports />} />
                </Route>
                <Route element={<ProtectedRoute allowedRoles={['admin', 'contador']} />}>
                    <Route path={RUTAS.REPORTES} element={<IncomeReports />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['admin', 'cajero']} />}>
                    <Route path={RUTAS.BOLETOS_NUEVO} element={<TicketEmit />} />
                    <Route path={RUTAS.BOLETOS_ESCANEAR} element={<TicketScan />} />
                </Route>

                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                    <Route path={A.NOTIFICACIONES} element={<Notifications />} />
                    <Route path={A.USUARIOS} element={<UsersManage />} />
                    <Route path={A.EMPRESAS} element={<CompaniesManage />} />
                    <Route path={A.CONDUCTORES} element={<DriversManage />} />
                    <Route path={A.VEHICULOS} element={<VehiclesManage />} />
                    <Route path={A.TERMINALES} element={<TerminalsManage />} />
                    <Route path={A.PUNTOS_LLEGADA} element={<ArrivalPointsManage />} />
                    <Route path={A.TARIFAS} element={<FaresManage />} />
                </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </ToastProvider>
      </TerminalProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
