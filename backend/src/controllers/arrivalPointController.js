const db = require('../database/db');
const { writeAudit } = require('../services/auditService');
const { isHubLockedArrivalPoint } = require('../constants/arrivalPoints');

const kx = db._knex;

exports.getAll = async (req, res) => {
    try {
        const rows = await kx('arrival_points').select('*').orderBy('department').orderBy('place_name');
        res.json(rows || []);
    } catch (err) {
        console.error('[arrivalPointController.getAll]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const row = await kx('arrival_points').where({ id: req.params.id }).first();
        if (!row) return res.status(404).json({ message: 'Punto de llegada no encontrado' });
        res.json(row);
    } catch (err) {
        console.error('[arrivalPointController.getById]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

function resolveInsertId(insertRes, returningRow) {
    if (returningRow && returningRow.id != null) return Number(returningRow.id);
    if (Array.isArray(insertRes) && insertRes[0] != null) return Number(insertRes[0]);
    if (typeof insertRes === 'number' || typeof insertRes === 'bigint') return Number(insertRes);
    return null;
}

function parseLinkedTerminalId(raw) {
    if (raw === '' || raw === undefined || raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
}

exports.create = async (req, res) => {
    const { place_name, department, address, linked_terminal_id } = req.body;
    try {
        const row = {
            place_name,
            department,
            address: address || null,
            linked_terminal_id: parseLinkedTerminalId(linked_terminal_id),
            is_system_base: false,
        };
        const client = kx.client.config.client;
        let id;
        if (client === 'pg') {
            const ret = await kx('arrival_points').insert(row).returning('id');
            id = resolveInsertId(null, ret[0]);
        } else {
            const insertRes = await kx('arrival_points').insert(row);
            id = resolveInsertId(insertRes);
        }
        if (id == null) {
            console.error('[arrivalPointController.create] No se pudo obtener el id insertado');
            return res.status(500).json({ error: 'No se pudo crear el registro' });
        }
        writeAudit({ req, action: 'create', entity: 'arrival_point', entityId: String(id) }).catch(() => {});
        res.status(201).json({
            id,
            place_name,
            department,
            address: address || null,
            linked_terminal_id: row.linked_terminal_id,
            is_system_base: false,
        });
    } catch (err) {
        console.error('[arrivalPointController.create]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

exports.update = async (req, res) => {
    const { place_name, department, address, linked_terminal_id } = req.body;
    try {
        const existing = await kx('arrival_points').where({ id: req.params.id }).first();
        if (!existing) return res.status(404).json({ message: 'No encontrado' });
        const newLinked = parseLinkedTerminalId(linked_terminal_id);
        const oldLinked = existing.linked_terminal_id != null ? Number(existing.linked_terminal_id) : null;
        const hubLocked = await isHubLockedArrivalPoint(kx, existing);

        if (hubLocked) {
            if (newLinked !== oldLinked) {
                return res.status(403).json({
                    message: 'No se puede cambiar el vínculo a terminal de los puntos predeterminados (Terminal Lima / Terminal Huancayo).',
                });
            }
            const pn = place_name != null ? String(place_name).trim().toLowerCase() : '';
            const dep = department != null ? String(department).trim() : '';
            const sameName = pn === String(existing.place_name).trim().toLowerCase();
            const sameDep = dep === String(existing.department || '').trim();
            if (!sameName || !sameDep) {
                return res.status(403).json({
                    message: 'En los puntos predeterminados solo puede editar la dirección (no ciudad, departamento ni vínculo).',
                });
            }
            const n = await kx('arrival_points').where({ id: req.params.id }).update({ address: address || null });
            if (!n) return res.status(404).json({ message: 'No encontrado' });
            writeAudit({ req, action: 'update', entity: 'arrival_point', entityId: req.params.id }).catch(() => {});
            return res.json({ message: 'Actualizado' });
        }

        const n = await kx('arrival_points')
            .where({ id: req.params.id })
            .update({
                place_name,
                department,
                address: address || null,
                linked_terminal_id: newLinked,
            });
        if (!n) return res.status(404).json({ message: 'No encontrado' });
        writeAudit({ req, action: 'update', entity: 'arrival_point', entityId: req.params.id }).catch(() => {});
        res.json({ message: 'Actualizado' });
    } catch (err) {
        console.error('[arrivalPointController.update]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const row = await kx('arrival_points').where({ id: req.params.id }).first();
        if (!row) return res.status(404).json({ message: 'No encontrado' });
        if (await isHubLockedArrivalPoint(kx, row)) {
            return res.status(403).json({
                message: 'No se puede eliminar el punto predeterminado vinculado a Terminal Lima ni a Terminal Huancayo.',
            });
        }
        const n = await kx('arrival_points').where({ id: req.params.id }).delete();
        if (!n) return res.status(404).json({ message: 'No encontrado' });
        writeAudit({ req, action: 'delete', entity: 'arrival_point', entityId: req.params.id }).catch(() => {});
        res.json({ message: 'Eliminado' });
    } catch (err) {
        console.error('[arrivalPointController.delete]', err.message);
        return res.status(500).json({ error: err.message });
    }
};
