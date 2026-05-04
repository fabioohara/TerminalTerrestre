const db = require('../database/db');

exports.getAll = (req, res) => {
    const sql = `
        SELECT d.*,
               (SELECT v.plate FROM vehicles v WHERE v.driver_id = d.id ORDER BY v.id ASC LIMIT 1) AS vehicle_plate,
               (SELECT c.name FROM vehicles v
                LEFT JOIN companies c ON c.id = v.company_id
                WHERE v.driver_id = d.id ORDER BY v.id ASC LIMIT 1) AS company_name
        FROM drivers d
        ORDER BY d.name ASC, d.last_name ASC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getById = (req, res) => {
    db.get('SELECT * FROM drivers WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ message: 'Driver not found' });
        res.json(row);
    });
};

exports.create = (req, res) => {
    const { name, last_name, nickname, phone, dni } = req.body;
    db.run(
        'INSERT INTO drivers (name, last_name, nickname, phone, dni) VALUES (?, ?, ?, ?, ?)',
        [name, last_name, nickname || null, phone || null, dni || null],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, name, last_name, nickname, phone, dni });
        }
    );
};

exports.update = (req, res) => {
    const { name, last_name, nickname, phone, dni } = req.body;
    db.run(
        'UPDATE drivers SET name = ?, last_name = ?, nickname = ?, phone = ?, dni = ? WHERE id = ?',
        [name, last_name, nickname || null, phone || null, dni || null, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ message: 'Driver not found' });
            res.json({ message: 'Driver updated successfully' });
        }
    );
};

exports.delete = (req, res) => {
    db.run('DELETE FROM drivers WHERE id = ?', [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ message: 'Driver not found' });
        res.json({ message: 'Driver deleted successfully' });
    });
};
