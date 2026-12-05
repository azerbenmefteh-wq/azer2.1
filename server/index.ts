import express from 'express';
import { createServer } from 'node:http';
import { randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';

type Status = 'NEEDS_HELP' | 'HELPER_ON_THE_WAY' | 'HELPED';
type Category = 'mobility' | 'orientation' | 'medical' | 'transport' | 'daily' | 'emergency';
type HelpRequest = {
  id: string;
  name: string;
  phone: string;
  category: Category;
  description: string;
  urgency: 'normal' | 'urgent';
  status: Status;
  latitude: number;
  longitude: number;
  address: string;
  createdAt: string;
  city?: string;
  when?: string;
  helperName?: string;
  eta?: number;
  confirmationCode?: string;
};

const app = express();
const httpServer = createServer(app);
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://nextgenfseg.netlify.app',
  'http://192.168.1.165:5173',
  'http://127.0.0.1:5173',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
].filter((origin): origin is string => Boolean(origin));
const io = new Server(httpServer, {
  cors: { origin: allowedOrigins, credentials: true },
});
const port = Number(process.env.PORT || 3001);
const directory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(directory, '..');
const storePath = path.join(projectDirectory, 'server', 'data', 'requests.json');
const distPath = path.join(projectDirectory, 'dist');
const validCategories = new Set<Category>(['mobility', 'orientation', 'medical', 'transport', 'daily', 'emergency']);
let requests: HelpRequest[] = [];
let persistenceQueue = Promise.resolve();

function persist() {
  const snapshot = JSON.stringify(requests, null, 2);
  const save = persistenceQueue.catch(() => undefined).then(async () => {
    await mkdir(path.dirname(storePath), { recursive: true });
    const temporary = `${storePath}.${randomUUID()}.tmp`;
    await writeFile(temporary, snapshot, 'utf8');
    await rename(temporary, storePath);
  });
  persistenceQueue = save;
  return save;
}

function publicRequests() {
  return requests.map(({ confirmationCode: _confirmationCode, phone, ...request }) => ({
    ...request,
    phone: request.status === 'HELPED' ? '' : phone,
  }));
}

async function broadcastRequests() {
  await persist();
  io.emit('requests:changed', publicRequests());
}

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '20kb' }));
app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));
app.get('/api/requests', (_request, response) => response.json(publicRequests()));
app.post('/api/requests', async (request, response, next) => {
  try {
    const body = request.body as Partial<HelpRequest>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const when = typeof body.when === 'string' ? body.when.trim() : '';
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (!name || name.length > 100 || !/^[+()\d\s.-]{8,20}$/.test(phone) || phone.replace(/\D/g, '').length < 8
      || !city || city.length > 100 || !when || when.length > 100
      || !description || description.length > 500 || !body.category || !validCategories.has(body.category)
      || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      response.status(400).json({ error: 'Invalid request details' });
      return;
    }
    const code = String(randomInt(0, 10000)).padStart(4, '0');
    const item: HelpRequest = {
      id: randomUUID(), name, phone, category: body.category,
      description, urgency: body.urgency === 'urgent' ? 'urgent' : 'normal',
      status: 'NEEDS_HELP', latitude, longitude,
      city, when,
      address: typeof body.address === 'string' ? body.address.slice(0, 300) : `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
      createdAt: new Date().toISOString(), confirmationCode: code,
    };
    requests.unshift(item);
    await broadcastRequests();
    response.status(201).json({ request: publicRequests().find((saved) => saved.id === item.id), code });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/requests/:id/status', async (request, response, next) => {
  try {
    const item = requests.find((entry) => entry.id === request.params.id);
    if (!item) { response.status(404).json({ error: 'Request not found' }); return; }
    const body = request.body as { status?: Status; helperName?: string; eta?: number; code?: string };
    if (body.status === 'HELPER_ON_THE_WAY') {
      const helperName = typeof body.helperName === 'string' ? body.helperName.trim() : '';
      const eta = Number(body.eta);
      if (item.status !== 'NEEDS_HELP' || !helperName || helperName.length > 50 || !Number.isInteger(eta) || eta < 1 || eta > 240) {
        response.status(400).json({ error: 'Invalid volunteer details or request state' });
        return;
      }
      item.status = 'HELPER_ON_THE_WAY';
      item.helperName = helperName;
      item.eta = eta;
    } else if (body.status === 'NEEDS_HELP') {
      if (item.status !== 'HELPER_ON_THE_WAY') { response.status(409).json({ error: 'Request cannot be reopened from this state' }); return; }
      item.status = 'NEEDS_HELP';
      delete item.helperName;
      delete item.eta;
    } else if (body.status === 'HELPED') {
      const codeMatches = typeof body.code === 'string' && item.confirmationCode === body.code;
      const volunteerResolution = item.status === 'HELPER_ON_THE_WAY' && body.code === undefined;
      if ((!codeMatches && !volunteerResolution) || item.status === 'HELPED') {
        response.status(403).json({ error: 'Confirmation code required or does not match' });
        return;
      }
      item.status = 'HELPED';
      item.phone = '';
      delete item.confirmationCode;
    } else {
      response.status(400).json({ error: 'Unsupported request status' });
      return;
    }
    await broadcastRequests();
    response.json({ request: publicRequests().find((saved) => saved.id === item.id) });
  } catch (error) {
    next(error);
  }
});

if (existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_request, response) => response.sendFile(path.join(distPath, 'index.html')));
}

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error('API error:', error);
  response.status(500).json({ error: 'The service could not complete this request' });
});

async function start() {
  try {
    await mkdir(path.dirname(storePath), { recursive: true });
    try {
      const saved = JSON.parse(await readFile(storePath, 'utf8')) as HelpRequest[];
      if (!Array.isArray(saved)) throw new Error('Stored request data must be an array');
      requests = saved;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      requests = [];
      await persist();
    }
    httpServer.listen(port, '0.0.0.0', () =>
      console.log(`NEXT GEN API and Socket.io listening on http://192.168.1.165:${port}`)
    );
  } catch (error) {
    console.error('Unable to start NEXT GEN API:', error);
    process.exitCode = 1;
  }
}

void start();