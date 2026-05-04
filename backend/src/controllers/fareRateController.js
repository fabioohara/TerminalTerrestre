const db = require('../database/db');

const kx = db._knex;

async function assertArrivalNotSameAsDepartureTerminal(departureTerminalId, arrivalPointId) {
    const depId = Number(departureTerminalId);
    const apId = arrivalPointId === '' || arrivalPointId === undefined || arrivalPointId === null ? null : Number(arrivalPointId);
    if (!apId || Number.isNaN(apId)) return null;
    if (!Number.isFinite(depId)) return null;
    const ap = await kx('arrival_points').where('id', apId).first();
    if (!ap) return 'Punto de llegada no válido.';
    const linked = ap.linked_terminal_id != null ? Number(ap.linked_terminal_id) : null;
    if (linked && !Number.isNaN(linked) && linked === depId) {
        return 'El punto de llegada no puede representar la misma terminal que la de origen.';
    }
    return null;
}

exports.getAll = async (req, res) => {
    try {
        const rows = await kx('fare_rates as f')
            .select(
                'f.id',
                'f.departure_terminal_id',
                'f.arrival_point_id',
                'f.is_formal',
                'f.passenger_min',
                'f.passenger_max',
                'f.amount',
                'f.created_at',
                't.name as departure_terminal_name',
                't.city as departure_terminal_city',
                'ap.place_name as arrival_place_name',
                'ap.department as arrival_department',
                'ap.linked_terminal_id as arrival_linked_terminal_id',
            )
            .leftJoin('terminals as t', 't.id', 'f.departure_terminal_id')
            .leftJoin('arrival_points as ap', 'ap.id', 'f.arrival_point_id')
            .orderBy(['f.departure_terminal_id', 'f.is_formal', 'f.passenger_min', 'f.arrival_point_id']);
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.create = async (req, res) => {
    const { departure_terminal_id, arrival_point_id, is_formal, passenger_min, passenger_max, amount } = req.body;
    if (passenger_min > passenger_max) {
        return res.status(400).json({ message: 'Pasajero mínimo no puede ser mayor que el máximo.' });
    }
    const apRaw = arrival_point_id === '' || arrival_point_id === undefined ? null : arrival_point_id;
    try {
        const sameErr = await assertArrivalNotSameAsDepartureTerminal(departure_terminal_id, apRaw);
        if (sameErr) return res.status(400).json({ message: sameErr });

        const dup = await kx('fare_rates')
            .where({
                departure_terminal_id,
                is_formal: Boolean(is_formal),
                passenger_min,
                passenger_max,
            })
            .where((qb) => {
                if (apRaw == null) qb.whereNull('arrival_point_id');
                else qb.where('arrival_point_id', apRaw);
            })
            .first();
        if (dup) {
            return res.status(409).json({ message: 'Ya existe una tarifa con el mismo tramo, terminal, llegada y tipo de conductor.' });
        }
        const row = {
            departure_terminal_id,
            arrival_point_id: apRaw,
            is_formal: Boolean(is_formal),
            passenger_min,
            passenger_max,
            amount,
        };
        let newId;
        if (kx.client.config.client === 'pg') {
            const r = await kx('fare_rates').insert(row).returning('id');
            newId = r[0].id;
        } else {
            const ins = await kx('fare_rates').insert(row);
            newId = Array.isArray(ins) ? ins[0] : ins;
        }
        res.status(201).json({ id: newId, message: 'Tarifa creada.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.update = async (req, res) => {
    const id = Number(req.params.id);
    const { departure_terminal_id, arrival_point_id, is_formal, passenger_min, passenger_max, amount } = req.body;
    if (passenger_min != null && passenger_max != null && passenger_min > passenger_max) {
        return res.status(400).json({ message: 'Pasajero mínimo no puede ser mayor que el máximo.' });
    }
    const patch = {};
    if (departure_terminal_id != null) patch.departure_terminal_id = departure_terminal_id;
    if (arrival_point_id !== undefined) {
        patch.arrival_point_id = arrival_point_id === '' || arrival_point_id === null ? null : arrival_point_id;
    }
    if (is_formal !== undefined) patch.is_formal = Boolean(is_formal);
    if (passenger_min != null) patch.passenger_min = passenger_min;
    if (passenger_max != null) patch.passenger_max = passenger_max;
    if (amount != null) patch.amount = amount;
    if (Object.keys(patch).length === 0) {
        return res.status(400).json({ message: 'Nada que actualizar.' });
    }
    try {
        const existing = await kx('fare_rates').where('id', id).first();
        if (!existing) return res.status(404).json({ message: 'Tarifa no encontrada.' });

        const mergedDep = patch.departure_terminal_id !== undefined ? patch.departure_terminal_id : existing.departure_terminal_id;
        const mergedAp =
            patch.arrival_point_id !== undefined ? patch.arrival_point_id : existing.arrival_point_id;

        const sameErr = await assertArrivalNotSameAsDepartureTerminal(mergedDep, mergedAp);
        if (sameErr) return res.status(400).json({ message: sameErr });

        const n = await kx('fare_rates').where('id', id).update(patch);
        if (!n) return res.status(404).json({ message: 'Tarifa no encontrada.' });
        res.json({ message: 'Tarifa actualizada.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.delete = async (req, res) => {
    const id = Number(req.params.id);
    try {
        const n = await kx('fare_rates').where('id', id).delete();
        if (!n) return res.status(404).json({ message: 'Tarifa no encontrada.' });
        res.json({ message: 'Tarifa eliminada.' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};
