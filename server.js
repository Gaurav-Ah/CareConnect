const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { createServer } = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const { getJwtSecret } = require('./config/env');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const moodRoutes = require('./routes/mood');
const journalRoutes = require('./routes/journal');
const chatRoutes = require('./routes/chat');
const activitiesRoutes = require('./routes/activities');
const appointmentRoutes = require('./routes/appointments');

const { authMiddleware } = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');
const db = require('./models');
const socketHandlers = require('./socket/handlers');

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 5000;

// Validate JWT secret on boot
getJwtSecret();

// Trust Render / reverse-proxy headers for accurate IP rate limiting
app.set('trust proxy', 1);

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(new Error('Not allowed by CORS'));
};

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

app.set('io', io);

// Security middleware with CSP configured for CareConnect's CDNs & Socket.IO
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdn.jsdelivr.net'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'ws:', 'wss:']
      }
    }
  })
);
app.use(compression());

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    await db.sequelize.authenticate();
    res.status(200).json({
      status: 'OK',
      database: 'connected',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  } catch (err) {
    res.status(503).json({
      status: 'DEGRADED',
      database: 'disconnected',
      timestamp: new Date().toISOString()
    });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', authMiddleware, userRoutes);
app.use('/api/mood', authMiddleware, moodRoutes);
app.use('/api/journal', authMiddleware, journalRoutes);
app.use('/api/chat', authMiddleware, chatRoutes);
app.use('/api/activities', authMiddleware, activitiesRoutes);
app.use('/api/appointments', authMiddleware, appointmentRoutes);

// Serve static frontend from /public
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir, { maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0 }));

// Socket.IO JWT auth
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error('Authentication error'));
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    socket.userId = decoded.id;
    socket.userRole = decoded.role;
    next();
  } catch {
    next(new Error('Authentication error'));
  }
});

io.on('connection', (socket) => {
  socketHandlers(io, socket);
});

// Error handling middleware
app.use(errorHandler);

// 404 handler: JSON for API routes, custom 404 page for browser routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(publicDir, '404.html'));
});

async function startServer() {
  try {
    await db.sequelize.authenticate();
    console.log('Database connection established successfully.');

    if (process.env.DB_SYNC === 'true' || process.env.NODE_ENV !== 'production') {
      const useAlter = process.env.NODE_ENV !== 'production' && db.sequelize.getDialect() !== 'sqlite';
      await db.sequelize.sync({ alter: useAlter });
      console.log('Database synchronized.');

      const userCount = await db.User.count();
      if (userCount === 0) {
        await db.User.bulkCreate(
          [
            {
              email: 'admin@careconnect.com',
              password: process.env.SEED_ADMIN_PASSWORD || 'admin123',
              first_name: 'Admin',
              last_name: 'User',
              role: 'admin',
              is_verified: true
            },
            {
              email: 'therapist@careconnect.com',
              password: process.env.SEED_THERAPIST_PASSWORD || 'therapist123',
              first_name: 'Dr. Sarah',
              last_name: 'Johnson',
              role: 'therapist',
              is_verified: true,
              bio: 'Licensed clinical psychologist specializing in anxiety and depression.'
            },
            {
              email: 'volunteer@careconnect.com',
              password: process.env.SEED_VOLUNTEER_PASSWORD || 'volunteer123',
              first_name: 'Mike',
              last_name: 'Wilson',
              role: 'volunteer',
              is_verified: true,
              bio: 'Passionate about helping others through creative activities.'
            },
            {
              email: 'patient@careconnect.com',
              password: process.env.SEED_PATIENT_PASSWORD || 'patient123',
              first_name: 'Emily',
              last_name: 'Davis',
              role: 'patient',
              is_verified: true
            }
          ],
          { individualHooks: true }
        );
        console.log('Seeded initial CareConnect demo accounts.');
      }
    }

    server.listen(PORT, () => {
      console.log(`CareConnect server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Unable to start server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server, io };
