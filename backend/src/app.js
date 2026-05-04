const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pinoHttp = require('pino-http');
const logger = require('./logger');
const db = require('./database/db');

const authRoutes = require('./routes/authRoutes');
const apiRoutes = require('./routes/apiRoutes');

function createApp() {
    const app = express();

    app.disable('x-powered-by');
    if (process.env.NODE_ENV === 'production') {
        app.set('trust proxy', 1);
    }

    const isProd = process.env.NODE_ENV === 'production';
    app.use(
        helmet({
            contentSecurityPolicy: isProd
                ? {
                      useDefaults: true,
                      directives: {
                          scriptSrc: ["'self'", "'unsafe-inline'"],
                          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                          styleSrcElem: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
                          imgSrc: ["'self'", 'data:', 'blob:'],
                          connectSrc: ["'self'"],
                      },
                  }
                : false,
        })
    );
    app.use(pinoHttp({ logger }));

    const corsOrigin = process.env.CORS_ORIGIN;
    app.use(cors({
        origin: corsOrigin ? corsOrigin.split(',').map(s => s.trim()).filter(Boolean) : false,
        credentials: true,
    }));

    app.use(rateLimit({
        windowMs: 60 * 1000,
        limit: 120,
        standardHeaders: true,
        legacyHeaders: false,
    }));

    app.use(express.json());

    // El puerto debe escuchar enseguida (Hostinger u otros cortan si tarda). Las migraciones siguen en db.ready.
    app.use((req, res, next) => {
        if (!req.path.startsWith('/api')) return next();
        db.ready
            .then(() => next())
            .catch((err) => {
                logger.error({ err, path: req.path }, 'API no disponible: fallo de base de datos al arrancar');
                res.status(503).json({
                    code: 'DATABASE_UNAVAILABLE',
                    message:
                        'No se pudo conectar a la base de datos al iniciar el servidor. Esto no significa que el usuario o la contraseña sean incorrectos; es un fallo de configuración o red del servidor.',
                    ...(process.env.NODE_ENV !== 'production' ? { error: err.message } : {}),
                });
            });
    });

    app.use('/api/auth', authRoutes);
    app.use('/api', apiRoutes);

    app.get('/health', (req, res) => res.json({ ok: true }));

    return app;
}

module.exports = { createApp };

