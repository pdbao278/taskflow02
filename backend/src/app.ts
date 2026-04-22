import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimiter } from './middleware/rate-limit.middleware';
import { errorMiddleware } from './middleware/error.middleware';

// Import route modules
import authRoutes from './routes/auth.routes';
import workspaceRoutes from './routes/workspace.routes';
import memberRoutes, { invitePublicRouter } from './routes/member.routes';
import projectRoutes from './routes/project.routes';
import taskRoutes from './routes/task.routes';
import commentRoutes from './routes/comment.routes';
import activityRoutes from './routes/activity.routes';
import notificationRoutes from './routes/notification.routes';
import reportRoutes from './routes/report.routes';
import searchRoutes from './routes/search.routes';
import { startDueSoonCron } from './lib/due-soon.cron';

const app = express();

// === Core Middleware ===
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true, // Required for httpOnly cookies
}));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(rateLimiter);

// === Health Check ===
app.get('/api/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', timestamp: new Date().toISOString() } });
});

// === API Routes ===
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/workspaces', memberRoutes); // nested: /api/workspaces/:wid/members
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/tasks', commentRoutes);     // nested: /api/tasks/:id/comments
app.use('/api/tasks', activityRoutes);    // nested: /api/tasks/:id/activities
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/search', searchRoutes);

// Invite routes (public & protected endpoints)
app.use('/api/invites', invitePublicRouter);

// === Global Error Handler (must be last) ===
app.use(errorMiddleware);

// === Start Server ===
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 TaskFlow API server running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
  // Start background cron jobs
  startDueSoonCron();
});

export default app;
