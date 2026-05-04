const ABSOLUTE_MAX_PASSENGERS = 200;

/**
 * Solo cuenta asientos registrados en el vehículo (`seat_count`).
 * @returns {{ max: number, ok: true } | { max: null, ok: false }}
 */
function maxPassengersForVehicle(vehicle) {
    const sc = vehicle?.seat_count != null && vehicle.seat_count !== '' ? Number(vehicle.seat_count) : NaN;
    if (Number.isFinite(sc) && sc >= 1) {
        return { max: Math.min(ABSOLUTE_MAX_PASSENGERS, Math.floor(sc)), ok: true };
    }
    return { max: null, ok: false };
}

module.exports = {
    ABSOLUTE_MAX_PASSENGERS,
    maxPassengersForVehicle,
};
