const db = require('../database/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { writeAudit } = require('../services/auditService');

// Iniciar sesión
const login = (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Indique usuario y contraseña.' });
    }
    if (!process.env.JWT_SECRET) {
        return res.status(500).json({ message: 'Server misconfigured: JWT_SECRET missing' });
    }

    const userSql = `
        SELECT u.*, t.name AS terminal_name
        FROM users u
        LEFT JOIN terminals t ON u.terminal_id = t.id
        WHERE u.username = ? AND u.status = ?
    `;
    db.get(userSql, [username, 'active'], async (err, user) => {
        if (err) {
            return res.status(500).json({ message: 'Database error', error: err.message });
        }
        
        if (!user) {
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            writeAudit({
                req,
                action: 'login_failed',
                entity: 'auth',
                entityId: username,
            }).catch(() => {});
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
        }

        const payload = {
            id: user.id,
            username: user.username,
            name: user.name,
            role: user.role,
            terminal_id: user.terminal_id || null,
            terminal_name: user.terminal_name || null,
        };
        const token = jwt.sign(payload, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRES_IN || '24h',
        });
        writeAudit({
            req,
            action: 'login',
            entity: 'auth',
            entityId: user.id,
        }).catch(() => {});

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                name: user.name,
                username: user.username,
                role: user.role,
                terminal_id: user.terminal_id || null,
                terminal_name: user.terminal_name || null,
            },
        });
    });
};

// Seed: Para crear el primer administrador si no hay usuarios (solo entorno desarrollo/instalación)
const setupInitialAdmin = async (req, res) => {
    const allowSetup = process.env.ALLOW_SETUP === 'true' || process.env.NODE_ENV !== 'production';
    if (!allowSetup) {
        return res.status(404).json({ message: 'Not found' });
    }

    const { username, password, name } = req.body;
    if (!password || password.trim().length < 10) {
        return res.status(400).json({ message: 'Password requerido (mínimo 10 caracteres) para el setup inicial.' });
    }
    
    db.get('SELECT COUNT(*) as total FROM users', async (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error', error: err?.message || String(err) });
        
        const total = Number(row?.total ?? row?.count ?? 0);
        if (total > 0) {
            return res.status(400).json({ message: 'Users already exist. Setup closed.' });
        }

        try {
            const hashedPassword = await bcrypt.hash(password.trim(), 10);
            
            db.run(
                'INSERT INTO users (name, username, password, role) VALUES (?, ?, ?, ?)',
                [name || 'Admin Principal', username || 'admin', hashedPassword, 'admin'],
                function(err) {
                    if (err) return res.status(500).json({ message: 'Error creating user', error: err.message });
                    writeAudit({
                        req,
                        action: 'setup_admin',
                        entity: 'user',
                        entityId: this.lastID,
                        metadata: { username: username || 'admin' },
                    }).catch(() => {});
                    res.status(201).json({ message: 'Initial admin created successfully', id: this.lastID });
                }
            );
        } catch (error) {
            res.status(500).json({ message: 'Error hashing password' });
        }
    });
};

module.exports = { login, setupInitialAdmin };
