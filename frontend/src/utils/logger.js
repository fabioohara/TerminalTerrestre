/**
 * Logger que solo muestra errores en desarrollo.
 * En producción evita llenar la consola del navegador.
 */
export const devLog = (...args) => {
    if (import.meta.env.DEV) {
        console.log(...args);
    }
};

export const devError = (...args) => {
    if (import.meta.env.DEV) {
        console.error(...args);
    }
};
