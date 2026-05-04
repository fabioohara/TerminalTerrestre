/**
 * Rutas públicas de la SPA en español (sin tildes en la URL).
 * Los endpoints del backend siguen en /api/... (no cambian).
 */
export const RUTAS = {
    INICIAR_SESION: '/iniciar-sesion',
    PANEL: '/panel',
    /** Listado y gestión de tickets (anular, CSV, etc.) */
    TICKETS: '/registro-tickets',
    /** Ingresos y gráficas (contador / admin) */
    REPORTES: '/reportes',
    BOLETOS_NUEVO: '/boletos/nuevo',
    BOLETOS_ESCANEAR: '/boletos/escanear',
    NO_AUTORIZADO: '/no-autorizado',
    ADMIN: {
        NOTIFICACIONES: '/admin/notificaciones',
        USUARIOS: '/admin/usuarios',
        EMPRESAS: '/admin/empresas',
        CONDUCTORES: '/admin/conductores',
        VEHICULOS: '/admin/vehiculos',
        TERMINALES: '/admin/terminales',
        PUNTOS_LLEGADA: '/admin/puntos-llegada',
        TARIFAS: '/admin/tarifas',
    },
};
