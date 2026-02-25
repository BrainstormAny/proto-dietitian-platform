import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Auth middleware
function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { id: number; role: string; dietitianId?: number; clientId?: number };
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: string; dietitianId?: number; clientId?: number };
    }
  }
}

// Helper: compute client status
async function getClientStatus(clientId: number): Promise<string> {
  const recentLogs = await prisma.foodLog.findMany({
    where: { clientId },
    orderBy: { loggedAt: 'desc' },
    take: 7
  });
  if (recentLogs.length === 0) return 'critical';
  if (recentLogs.length >= 5) return 'on_track';
  return 'needs_attention';
}

// ============ AUTH ROUTES ============

app.post('/api/auth/register', async (req, res) => {
  const { email, password, name, role, dietitianId } = req.body;
  const hashedPassword = await bcrypt.hash(password, 10);
  
  try {
    if (role === 'dietitian') {
      const dietitian = await prisma.dietitian.create({
        data: { email, password: hashedPassword, name }
      });
      const token = jwt.sign({ id: dietitian.id, role: 'dietitian', dietitianId: dietitian.id }, JWT_SECRET, { expiresIn: '7d' });
      res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      res.json({ token, role: 'dietitian', user: { id: dietitian.id, name: dietitian.name, email: dietitian.email } });
    } else {
      const client = await prisma.client.create({
        data: { email, password: hashedPassword, name, dietitianId: dietitianId || null }
      });
      const token = jwt.sign({ id: client.id, role: 'client', clientId: client.id, dietitianId: client.dietitianId }, JWT_SECRET, { expiresIn: '7d' });
      res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
      res.json({ token, role: 'client', user: { id: client.id, name: client.name, email: client.email } });
    }
  } catch (e) {
    res.status(400).json({ error: 'Email already exists' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password, role } = req.body;
  
  if (role === 'dietitian') {
    const dietitian = await prisma.dietitian.findUnique({ where: { email } });
    if (!dietitian || !await bcrypt.compare(password, dietitian.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: dietitian.id, role: 'dietitian', dietitianId: dietitian.id }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ token, role: 'dietitian', user: { id: dietitian.id, name: dietitian.name, email: dietitian.email } });
  } else {
    const client = await prisma.client.findUnique({ where: { email } });
    if (!client || !await bcrypt.compare(password, client.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: client.id, role: 'client', clientId: client.id, dietitianId: client.dietitianId }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ token, role: 'client', user: { id: client.id, name: client.name, email: client.email } });
  }
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

// ============ DIETITIAN ROUTES ============

app.get('/api/dietitian/clients', authenticate, async (req, res) => {
  if (req.user?.role !== 'dietitian') return res.status(403).json({ error: 'Forbidden' });
  
  const clients = await prisma.client.findMany({
    where: { dietitianId: req.user.dietitianId },
    select: { id: true, name: true, email: true, goal: true, targetCalories: true }
  });
  
  const clientsWithStatus = await Promise.all(clients.map(async (c) => ({
    ...c,
    status: await getClientStatus(c.id)
  })));
  
  res.json(clientsWithStatus);
});

app.get('/api/dietitian/clients/:id', authenticate, async (req, res) => {
  if (req.user?.role !== 'dietitian') return res.status(403).json({ error: 'Forbidden' });
  
  const client = await prisma.client.findFirst({
    where: { id: parseInt(req.params.id), dietitianId: req.user.dietitianId }
  });
  if (!client) return res.status(404).json({ error: 'Client not found' });
  
  const weightLogs = await prisma.weightLog.findMany({
    where: { clientId: client.id },
    orderBy: { loggedAt: 'desc' },
    take: 30
  });
  
  const foodLogs = await prisma.foodLog.findMany({
    where: { clientId: client.id },
    orderBy: { loggedAt: 'desc' },
    take: 20
  });
  
  res.json({
    ...client,
    status: await getClientStatus(client.id),
    weightLogs: weightLogs.reverse(),
    recentFoodLogs: foodLogs
  });
});

app.get('/api/dietitian/appointments', authenticate, async (req, res) => {
  if (req.user?.role !== 'dietitian') return res.status(403).json({ error: 'Forbidden' });
  
  const appointments = await prisma.appointment.findMany({
    where: { dietitianId: req.user.dietitianId },
    include: { client: { select: { name: true } } },
    orderBy: { scheduledAt: 'asc' }
  });
  
  res.json(appointments.map(a => ({
    id: a.id,
    clientName: a.client.name,
    scheduledAt: a.scheduledAt,
    durationMinutes: a.durationMinutes,
    status: a.status
  })));
});

app.get('/api/dietitian/messages', authenticate, async (req, res) => {
  if (req.user?.role !== 'dietitian') return res.status(403).json({ error: 'Forbidden' });
  
  // Get unique clients who have messaged
  const clients = await prisma.client.findMany({
    where: { dietitianId: req.user.dietitianId },
    select: { id: true, name: true }
  });
  
  const messages = await Promise.all(clients.map(async (c) => {
    const lastMsg = await prisma.message.findFirst({
      where: {
        OR: [
          { senderId: c.id, senderRole: 'client', recipientId: req.user!.dietitianId },
          { senderId: req.user!.dietitianId, senderRole: 'dietitian', recipientId: c.id }
        ]
      },
      orderBy: { sentAt: 'desc' }
    });
    return { clientId: c.id, clientName: c.name, lastMessage: lastMsg?.content, lastAt: lastMsg?.sentAt };
  }));
  
  res.json(messages.filter(m => m.lastMessage));
});

app.get('/api/dietitian/messages/:clientId', authenticate, async (req, res) => {
  if (req.user?.role !== 'dietitian') return res.status(403).json({ error: 'Forbidden' });
  
  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { senderId: parseInt(req.params.clientId), senderRole: 'client', recipientId: req.user.dietitianId },
        { senderId: req.user.dietitianId, senderRole: 'dietitian', recipientId: parseInt(req.params.clientId) }
      ]
    },
    orderBy: { sentAt: 'asc' }
  });
  
  res.json(messages);
});

app.post('/api/dietitian/messages/:clientId', authenticate, async (req, res) => {
  if (req.user?.role !== 'dietitian') return res.status(403).json({ error: 'Forbidden' });
  
  const message = await prisma.message.create({
    data: {
      senderId: req.user.dietitianId,
      senderRole: 'dietitian',
      recipientId: parseInt(req.params.clientId),
      recipientRole: 'client',
      content: req.body.content
    }
  });
  
  res.json(message);
});

// ============ CLIENT ROUTES ============

app.get('/api/client/profile', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const client = await prisma.client.findUnique({
    where: { id: req.user.clientId },
    include: { dietitian: { select: { name: true } } }
  });
  
  if (!client) return res.status(404).json({ error: 'Client not found' });
  
  res.json({
    id: client.id,
    name: client.name,
    goal: client.goal,
    targetCalories: client.targetCalories,
    dietitianName: client.dietitian?.name
  });
});

app.get('/api/client/today', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const today = new Date().toISOString().split('T')[0];
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const weekStartStr = weekStart.toISOString().split('T')[0];
  
  const mealPlan = await prisma.mealPlan.findFirst({
    where: { clientId: req.user.clientId, weekStartDate: weekStartStr },
    include: { days: true }
  });
  
  const todayLogs = await prisma.foodLog.findMany({
    where: {
      clientId: req.user.clientId,
      loggedAt: { gte: new Date(today) }
    },
    orderBy: { loggedAt: 'asc' }
  });
  
  const client = await prisma.client.findUnique({ where: { id: req.user.clientId } });
  const caloriesConsumed = todayLogs.reduce((sum, log) => sum + (log.calories || 0), 0);
  
  res.json({
    date: today,
    mealPlan: mealPlan?.days || [],
    logged: {
      breakfast: todayLogs.filter(l => l.mealType === 'breakfast'),
      lunch: todayLogs.filter(l => l.mealType === 'lunch'),
      dinner: todayLogs.filter(l => l.mealType === 'dinner'),
      snack: todayLogs.filter(l => l.mealType === 'snack')
    },
    caloriesConsumed,
    caloriesTarget: client?.targetCalories || 2000,
    progressPercentage: client?.targetCalories ? Math.round((caloriesConsumed / client.targetCalories) * 100) : 0
  });
});

app.post('/api/client/food-log', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const log = await prisma.foodLog.create({
    data: {
      clientId: req.user.clientId,
      mealType: req.body.mealType,
      description: req.body.description,
      portion: req.body.portion,
      calories: req.body.calories,
      notes: req.body.notes
    }
  });
  
  res.json(log);
});

app.get('/api/client/food-log', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const logs = await prisma.foodLog.findMany({
    where: { clientId: req.user.clientId },
    orderBy: { loggedAt: 'desc' },
    take: 50
  });
  
  res.json(logs);
});

app.post('/api/client/weight', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const log = await prisma.weightLog.create({
    data: {
      clientId: req.user.clientId,
      weightKg: req.body.weightKg,
      notes: req.body.notes
    }
  });
  
  res.json(log);
});

app.get('/api/client/weight-history', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const logs = await prisma.weightLog.findMany({
    where: { clientId: req.user.clientId },
    orderBy: { loggedAt: 'asc' }
  });
  
  res.json(logs.map(l => ({ date: l.loggedAt.toISOString().split('T')[0], weightKg: l.weightKg })));
});

app.get('/api/client/messages', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { senderId: req.user.clientId, senderRole: 'client', recipientId: req.user.dietitianId },
        { senderId: req.user.dietitianId, senderRole: 'dietitian', recipientId: req.user.clientId }
      ]
    },
    orderBy: { sentAt: 'asc' }
  });
  
  res.json(messages);
});

app.post('/api/client/messages', authenticate, async (req, res) => {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'Forbidden' });
  
  const message = await prisma.message.create({
    data: {
      senderId: req.user.clientId,
      senderRole: 'client',
      recipientId: req.user.dietitianId!,
      recipientRole: 'dietitian',
      content: req.body.content
    }
  });
  
  res.json(message);
});

// ============ MOCK AI ROUTES ============

app.post('/api/ai/morning-briefing/:dietitianId', authenticate, async (req, res) => {
  // Mock AI briefing - just return sample data
  res.json({
    date: new Date().toISOString().split('T')[0],
    clientsNeedingAttention: [
      { clientId: 1, clientName: 'John Doe', reason: 'Missed 3 food logs this week' },
      { clientId: 2, clientName: 'Jane Smith', reason: 'Weight trending up for 2 weeks' }
    ],
    appointmentsToday: [
      { time: '10:00', clientName: 'John Doe' },
      { time: '14:00', clientName: 'Jane Smith' }
    ],
    quickWins: [
      'Client Jane hit protein goal 5 days in a row',
      'All clients logged breakfast today'
    ]
  });
});

app.post('/api/ai/client-analysis/:clientId', authenticate, async (req, res) => {
  res.json({
    summary: 'Client is showing good progress with meal plan compliance. Protein intake is consistent.',
    insights: [
      'Protein intake consistently above target',
      'Weekend meals show more deviation than weekdays',
      'Water intake could be improved'
    ],
    recommendations: [
      'Consider adding more variety to breakfast options',
      'Encourage increased water intake during day'
    ]
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
