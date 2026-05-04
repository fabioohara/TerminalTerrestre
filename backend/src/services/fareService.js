/**
 * Resuelve tarifa según terminal de origen, punto de llegada (o comodín),
 * tramo de pasajeros y si el conductor es formal (vehículo con empresa ligada).
 *
 * @param {import('knex').Knex} kx
 * @param {{ departureTerminalId: number, arrivalPointId: number, isFormal: boolean, passengers: number }} params
 * @returns {Promise<{ amount?: number, error?: string }>}
 */
async function resolveFare(kx, { departureTerminalId, arrivalPointId, isFormal, passengers }) {
    const depId = Number(departureTerminalId);
    const apId = Number(arrivalPointId);
    const p = Number(passengers);

    if (!depId || Number.isNaN(depId)) {
        return { error: 'Terminal de origen no válida para tarifa.' };
    }
    if (!apId || Number.isNaN(apId)) {
        return { error: 'Punto de llegada no válido para tarifa.' };
    }
    if (!Number.isFinite(p) || p < 1) {
        return { error: 'Indique al menos 1 pasajero para calcular el cobro.' };
    }

    const rows = await kx('fare_rates')
        .where({ departure_terminal_id: depId, is_formal: Boolean(isFormal) })
        .where('passenger_min', '<=', p)
        .where('passenger_max', '>=', p)
        .where((qb) => {
            qb.where('arrival_point_id', apId).orWhereNull('arrival_point_id');
        })
        .orderByRaw('(arrival_point_id IS NULL) ASC');

    const row = rows[0];
    if (!row) {
        return {
            error:
                'No hay tarifa configurada para esta ruta, tipo de conductor (formal/informal) y cantidad de pasajeros. ' +
                'Un administrador puede definirla en Administración → Tarifario.',
        };
    }

    return { amount: Number(row.amount) };
}

function isFormalDriverFromVehicle(vehicle) {
    if (!vehicle) return false;
    const cid = vehicle.company_id;
    return cid != null && cid !== '' && Number(cid) > 0;
}

module.exports = { resolveFare, isFormalDriverFromVehicle };
