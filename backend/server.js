require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const client = require('prom-client');

const logger = require('./utils/logger');
const { sequelize } = require('./models');
const { initSocket, getAllowedOrigins } = require('./socket');
const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFound } = require('./middleware/errorHandler');

if (!process.env.JWT_SECRET) {
    logger.error('FATAL: JWT_SECRET environment variable is not set.');
    process.exit(1);
}

const app = express();
const server = http.createServer(app);
const PORT = parseInt(process.env.PORT || '3001', 10);

app.set('trust proxy', 1);

// Prometheus metrics
client.collectDefaultMetrics();
const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'code'],
    buckets: [0.05, 0.1, 0.5, 1, 2, 5]
});

// Security headers (cross-origin resource policy allows /uploads media in browser)
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Strict CORS allowlist
const allowedOrigins = getAllowedOrigins();
app.use(cors({
    origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Request logging & duration timing
app.use((req, res, next) => {
    const end = httpRequestDuration.startTimer();
    res.on('finish', () => {
        const route = req.route ? req.route.path : req.path;
        end({ method: req.method, route, code: res.statusCode });
        if (req.path !== '/api/health') {
            logger.info(`${req.method} ${req.path} -> ${res.statusCode}`);
        }
    });
    next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Safe static serving for local fallback uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
    }
}));

// Expose Socket.IO to all routes BEFORE mounting routers
app.use((req, _res, next) => {
    req.io = app.get('io') || null;
    next();
});

// Global API rate limiter
app.use('/api/', apiLimiter);

// Health check
app.get('/api/health', async (_req, res) => {
    try {
        await sequelize.authenticate();
        res.json({
            status: 'ok',
            database: 'connected',
            redis: process.env.REDIS_ENABLED === 'true' ? 'enabled' : 'disabled',
            uptime: Math.floor(process.uptime())
        });
    } catch {
        res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/history', require('./routes/history'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/users', require('./routes/users'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/groups', require('./routes/groups'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/chatbot', require('./routes/chatbot'));
app.use('/api/parties', require('./routes/parties'));
app.use('/api/playlists', require('./routes/playlists'));
app.use('/api/media', require('./routes/media'));

// Metrics endpoint (protected in production via METRICS_TOKEN)
app.get('/metrics', async (req, res) => {
    if (process.env.NODE_ENV === 'production') {
        const expected = process.env.METRICS_TOKEN;
        const provided = req.headers.authorization;
        if (!expected || provided !== `Bearer ${expected}`) {
            return res.status(403).json({ error: 'Forbidden' });
        }
    }
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
});

app.get('/', (_req, res) => {
    res.json({ name: 'Samvaad API', status: 'running', health: '/api/health' });
});

// 404 & Global error handler (must be last)
app.use(notFound);
app.use(errorHandler);

(async () => {
    try {
        await sequelize.authenticate();
        logger.info('PostgreSQL connection established');

        const syncMode = process.env.DB_SYNC_ALTER === 'true' ? { alter: true } : {};
        await sequelize.sync(syncMode);
        logger.info('Database schema synced');

        const io = await initSocket(server);
        app.set('io', io);
        logger.info('Socket.IO initialized');

        server.listen(PORT, () => {
            logger.info(`Samvaad backend running on http://localhost:${PORT}`);
        });
    } catch (err) {
        logger.error(`Failed to start server: ${err.message}`);
        process.exit(1);
    }
})();
