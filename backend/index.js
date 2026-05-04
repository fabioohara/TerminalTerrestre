const path = require('path');
const fs = require('fs');
const express = require('express');
const dotenv = require('dotenv');

/**
 * Hostinger suele ejecutar desde la carpeta nodejs/; el .env a veces está ahí o en backend/.
 * Por defecto dotenv no sobrescribe variables ya definidas por el panel (si el .env tiene 0 claves, todo viene del panel).
 */
function loadEnvFiles() {
    const candidates = [
        path.join(__dirname, '.env'),
        path.join(process.cwd(), 'backend', '.env'),
        path.join(process.cwd(), '.env'),
    ];
    for (const envPath of candidates) {
        if (!fs.existsSync(envPath)) continue;
        const result = dotenv.config({ path: envPath });
        if (result.error) continue;
        const n = result.parsed ? Object.keys(result.parsed).length : 0;
        if (n > 0) return { path: envPath, count: n };
    }
    dotenv.config({ path: path.join(__dirname, '.env') });
    return { path: path.join(__dirname, '.env'), count: 0 };
}

const envLoad = loadEnvFiles();
const logger = require('./src/logger');
if (envLoad.count > 0) {
    logger.info({ envFile: envLoad.path, keys: envLoad.count }, 'Variables cargadas desde archivo .env');
} else if (process.env.NODE_ENV === 'production') {
    logger.warn(
        'Ninguna variable en .env (rutas backend/.env, cwd/backend/.env, cwd/.env). MYSQL_* y JWT deben estar en el panel del hosting.'
    );
}

const db = require('./src/database/db');

const { createApp } = require('./src/app');
const cron = require('node-cron');
const { runDailyBackup } = require('./src/services/backupService');

const app = createApp();
const PORT = process.env.PORT || 3000;

const distPath = path.join(__dirname, '../frontend/dist');
if (process.env.NODE_ENV === 'production') {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET es requerido en producción.');
    }
    const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim());
    const hasMysql =
        process.env.MYSQL_HOST &&
        process.env.MYSQL_USER &&
        process.env.MYSQL_DATABASE;
    if (!hasDatabaseUrl && !hasMysql) {
        throw new Error(
            'Configura DATABASE_URL (recomendado) o MYSQL_HOST/MYSQL_USER/MYSQL_DATABASE.'
        );
    }
    if (fs.existsSync(distPath)) {
        app.use(express.static(distPath, { index: false }));
        // Express 5 / path-to-regexp: no usar app.get('*') (rompe al registrar la ruta).
        app.use((req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') return next();
            if (req.path.startsWith('/api') || req.path === '/health') return next();
            res.sendFile(path.join(distPath, 'index.html'), (err) => (err ? next(err) : undefined));
        });
    } else {
        logger.warn('frontend/dist no existe: solo API (revisa el build del frontend en el deploy).');
    }
}

app.listen(PORT, '0.0.0.0', () => {
    logger.info({ port: PORT }, 'Server listening');
});

db.ready.catch((err) => {
    logger.fatal(
        { err },
        'Base de datos: migraciones o conexión fallaron; la API responderá 503 hasta corregir .env y reiniciar.'
    );
});

// Programar backup diario si están configuradas las variables de Drive
if (process.env.GDRIVE_SERVICE_ACCOUNT_JSON_BASE64 && process.env.GDRIVE_FOLDER_ID) {
    const spec = process.env.BACKUP_CRON || '0 2 * * *';
    cron.schedule(spec, () => {
        runDailyBackup().catch((err) => logger.error({ err }, 'Error ejecutando backup diario'));
    }, { timezone: 'UTC' });
    logger.info({ spec }, 'Backup diario programado');
}
