const db = require('../database/db');

exports.getAll = (req, res) => {
    const sql = `
        SELECT c.*,
               (SELECT COUNT(*) FROM vehicles v WHERE v.company_id = c.id) AS vehicle_count
        FROM companies c
        ORDER BY c.name ASC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getById = (req, res) => {
    db.get('SELECT * FROM companies WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ message: 'Company not found' });
        res.json(row);
    });
};

exports.create = (req, res) => {
    const { ruc, name, manager, address, phone } = req.body;
    db.run(
        'INSERT INTO companies (ruc, name, manager, address, phone) VALUES (?, ?, ?, ?, ?)',
        [ruc, name, manager, address, phone],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, ruc, name, manager, address, phone });
        }
    );
};

exports.update = (req, res) => {
    const { ruc, name, manager, address, phone } = req.body;
    db.run(
        'UPDATE companies SET ruc = ?, name = ?, manager = ?, address = ?, phone = ? WHERE id = ?',
        [ruc, name, manager, address, phone, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ message: 'Company not found' });
            res.json({ message: 'Company updated successfully' });
        }
    );
};

exports.delete = (req, res) => {
    db.run('DELETE FROM companies WHERE id = ?', [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ message: 'Company not found' });
        res.json({ message: 'Company deleted successfully' });
    });
};
