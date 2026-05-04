const db = require('../database/db');
const { canonicalizePlate } = require('../utils/platePeru');
const { ABSOLUTE_MAX_PASSENGERS } = require('../constants/vehiclePassengers');

exports.getAll = (req, res) => {
    const query = `
        SELECT v.*, c.name as company_name, d.name as driver_name, d.last_name as driver_last_name, d.nickname as driver_nickname
        FROM vehicles v 
        LEFT JOIN companies c ON v.company_id = c.id
        LEFT JOIN drivers d ON v.driver_id = d.id
        ORDER BY v.plate ASC
    `;
    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getById = (req, res) => {
    const query = `
        SELECT v.*, c.name as company_name, d.name as driver_name, d.last_name as driver_last_name, d.nickname as driver_nickname
        FROM vehicles v 
        LEFT JOIN companies c ON v.company_id = c.id
        LEFT JOIN drivers d ON v.driver_id = d.id
        WHERE v.id = ?
    `;
    db.get(query, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ message: 'Vehicle not found' });
        res.json(row);
    });
};

exports.create = (req, res) => {
    const { plate, type, company_id, driver_id, seat_count } = req.body;
    const plateNorm = canonicalizePlate(plate);
    if (!plateNorm) {
        return res.status(400).json({
            message: 'Placa inválida. Use 6 caracteres alfanuméricos en formato XXX-XXX (ej. A3W-XU5 o ABC-123).',
        });
    }
    if (!['auto', 'camioneta'].includes(type)) {
        return res.status(400).json({ message: 'Tipo debe ser auto o camioneta.' });
    }
    const seats = seat_count != null && seat_count !== '' ? Number(seat_count) : NaN;
    if (!Number.isFinite(seats) || seats < 1 || seats > ABSOLUTE_MAX_PASSENGERS) {
        return res.status(400).json({
            message: `Indique la cantidad de asientos del vehículo (entero entre 1 y ${ABSOLUTE_MAX_PASSENGERS}).`,
        });
    }
    const cid = company_id === '' || company_id === undefined || company_id === null ? null : company_id;
    db.run(
        'INSERT INTO vehicles (plate, type, company_id, driver_id, seat_count) VALUES (?, ?, ?, ?, ?)',
        [plateNorm, type, cid, driver_id || null, Math.floor(seats)],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, plate: plateNorm, type, company_id: cid, driver_id, seat_count: Math.floor(seats) });
        }
    );
};

exports.update = (req, res) => {
    const { plate, type, company_id, driver_id, seat_count } = req.body;
    const plateNorm = canonicalizePlate(plate);
    if (!plateNorm) {
        return res.status(400).json({
            message: 'Placa inválida. Use 6 caracteres alfanuméricos en formato XXX-XXX (ej. A3W-XU5 o ABC-123).',
        });
    }
    const seats = seat_count != null && seat_count !== '' ? Number(seat_count) : NaN;
    if (!Number.isFinite(seats) || seats < 1 || seats > ABSOLUTE_MAX_PASSENGERS) {
        return res.status(400).json({
            message: `Indique la cantidad de asientos del vehículo (entero entre 1 y ${ABSOLUTE_MAX_PASSENGERS}).`,
        });
    }
    const cid = company_id === '' || company_id === undefined || company_id === null ? null : company_id;
    db.run(
        'UPDATE vehicles SET plate = ?, type = ?, company_id = ?, driver_id = ?, seat_count = ? WHERE id = ?',
        [plateNorm, type, cid, driver_id || null, Math.floor(seats), req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ message: 'Vehicle not found' });
            res.json({ message: 'Vehicle updated successfully' });
        }
    );
};

exports.delete = (req, res) => {
    db.run('DELETE FROM vehicles WHERE id = ?', [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ message: 'Vehicle not found' });
        res.json({ message: 'Vehicle deleted successfully' });
    });
};
