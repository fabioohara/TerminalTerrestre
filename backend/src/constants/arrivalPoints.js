/**
 * Puntos de llegada del sistema (hubs Lima / Huancayo): marcados con `is_system_base` en BD
 * y vinculados a las terminales del catálogo. No usar coincidencia por nombre (permite otros destinos «Lima», etc.).
 */
function isProtectedArrivalPoint(row) {
    if (!row) return false;
    if (row.is_system_base === true || row.is_system_base === 1) return true;
    return false;
}

const HUB_TERMINAL_NAMES = new Set(['Terminal Lima', 'Terminal Huancayo']);

/**
 * Punto predeterminado hub: flag en BD o vínculo explícito a Terminal Lima / Huancayo.
 * @param {import('knex').Knex} kx
 * @param {object} row fila arrival_points
 */
async function isHubLockedArrivalPoint(kx, row) {
    if (!row) return false;
    if (isProtectedArrivalPoint(row)) return true;
    const tid = row.linked_terminal_id != null ? Number(row.linked_terminal_id) : null;
    if (!tid || Number.isNaN(tid)) return false;
    const t = await kx('terminals').where({ id: tid }).first();
    return t && HUB_TERMINAL_NAMES.has(String(t.name || '').trim());
}

module.exports = { isProtectedArrivalPoint, isHubLockedArrivalPoint, HUB_TERMINAL_NAMES };
