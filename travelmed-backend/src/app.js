import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { globalLimiter, authLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorMiddleware.js';
import { NotFoundError } from './utils/errors.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import medicineRoutes from './routes/medicineRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import scenarioRoutes from './routes/scenarioRoutes.js';
import testimonialRoutes from './routes/testimonialRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import logRoutes from './routes/logRoutes.js';
import productRoutes from './routes/productRoutes.js';
import consultationRoutes from './routes/consultationRoutes.js';
import { kitTypeRoutes, medicineCategoryRoutes } from './routes/catalogRoutes.js';

dotenv.config();

const app = express();

// Trust first reverse proxy (Nginx / Cloudflare) for accurate client IP & rate limiting
app.set('trust proxy', 1);

// Health check for load balancers / Docker
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

// Global Middlewares
app.use(helmet());
const allowedOrigins = [
  'https://travelmed.org',
  'https://www.travelmed.org',
  'https://admin.travelmed.org',
  'http://187.127.170.239:3003',
  'http://187.127.170.239:3004',
  'http://187.127.170.239:8080',
  'http://localhost:3000',
  'http://localhost:3001',
];

if (process.env.FRONTEND_URL && !allowedOrigins.includes(process.env.FRONTEND_URL)) {
  allowedOrigins.push(process.env.FRONTEND_URL);
}

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const msg = `The CORS policy for this site does not allow access from specified Origin: ${origin}`;
    return callback(new Error(msg), false);
  },
  credentials: true
}));
app.use(express.json({
  verify: (req, _res, buf) => {
    if (req.originalUrl === '/api/payments/webhook') {
      req.rawBody = buf;
    }
  },
}));

// Apply global rate limit
app.use(globalLimiter);

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/travel-scenarios', scenarioRoutes);
app.use('/api/testimonials', testimonialRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/products', productRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/kit-types', kitTypeRoutes);
app.use('/api/medicine-categories', medicineCategoryRoutes);

// Handle undefined routes
app.all('*', (req, res, next) => {
  next(new NotFoundError(`Can't find ${req.originalUrl} on this server.`));
});

// Centralized Error Handler
app.use(errorHandler);

export default app;
