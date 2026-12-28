import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import {
  createAuthMiddleware,
  sanitizeUser,
} from './auth.mjs';
import {
  PRIVATE_UPLOAD_DIR,
  PUBLIC_UPLOAD_DIR,
  addAdminLog,
  addNotification,
  buildFlowsFromCatalog,
  ensureDirectories,
  getDb,
  loadDb,
  makeId,
  nowIso,
  saveDb,
  slugify,
} from './db.mjs';
import { buildSeedDatabase } from './seedData.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../../dist');
const PORT = Number(process.env.PORT || 4000);

ensureDirectories();
const initialDb = loadDb();
if (initialDb.users.length === 0 && initialDb.homeSections.length === 0) {
  saveDb(buildSeedDatabase());
  console.log('[server] Auto-seeded local database on first launch.');
}
if (!Array.isArray(initialDb.chatbotFlows) || initialDb.chatbotFlows.length === 0) {
  if (initialDb.serviceCategories.length > 0 || initialDb.services.length > 0) {
    initialDb.chatbotFlows = buildFlowsFromCatalog(initialDb);
    saveDb(initialDb);
    console.log('[server] Auto-initialized hierarchical chatbotFlows from service catalog.');
  }
}

const getDefaultUser = () => {
  const users = getDb().users;
  return users.find((u) => u.role === 'admin') || users[0] || null;
};
const { optionalAuth, requireAuth, requireStaffOrAdmin, requireAdmin } =
  createAuthMiddleware(getDefaultUser);

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));

// Public uploaded assets (images only)
app.use('/uploads', express.static(PUBLIC_UPLOAD_DIR, { maxAge: '1d' }));

// Allowed MIME types for file validation
const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const DOC_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function safeExt(originalName, fallback = '.bin') {
  const ext = path.extname(String(originalName || '')).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : fallback;
}

const publicUpload = multer({
  storage: multer.diskStorage({
    destination(req, _file, cb) {
      const folder = String(req.body?.folder || req.query?.folder || 'services');
      const allowed = ['home', 'services', 'jobs', 'updates', 'branding', 'ads'];
      const target = allowed.includes(folder) ? folder : 'services';
      const dir = path.join(PUBLIC_UPLOAD_DIR, target);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename(_req, file, cb) {
      cb(null, `${Date.now()}_${makeId('img')}${safeExt(file.originalname, '.png')}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WEBP, or GIF images are allowed (max 5 MB).'));
      return;
    }
    cb(null, true);
  },
});

const privateUpload = multer({
  storage: multer.diskStorage({
    destination(_req, _file, cb) {
      fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
      cb(null, PRIVATE_UPLOAD_DIR);
    },
    filename(_req, file, cb) {
      cb(null, `${Date.now()}_${makeId('doc')}${safeExt(file.originalname, '.pdf')}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (!DOC_MIMES.has(file.mimetype)) {
      cb(new Error('Only PDF, DOC, DOCX, JPG, PNG, or WEBP files are allowed (max 10 MB).'));
      return;
    }
    cb(null, true);
  },
});

// ---------------------------------------------------------------------------
// HEALTH
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  const db = getDb();
  res.json({
    ok: true,
    mode: 'local-express-json',
    timestamp: nowIso(),
    counts: {
      homeSections: db.homeSections.length,
      services: db.services.length,
      jobs: db.jobs.length,
      updates: db.updates.length,
      applications: db.applications.length,
      users: db.users.length,
    },
  });
});

// ---------------------------------------------------------------------------
// LOCAL WORKSPACE PROFILE (no sign-in / login required)
// ---------------------------------------------------------------------------
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const { displayName, phone, address, notificationPrefs } = req.body || {};
  const db = getDb();
  const user = db.users.find((u) => u.uid === req.user.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (typeof displayName === 'string' && displayName.trim().length >= 2) {
    user.displayName = displayName.trim().slice(0, 120);
  }
  if (typeof phone === 'string') user.phone = phone.trim().slice(0, 30);
  if (typeof address === 'string') user.address = address.trim().slice(0, 400);
  if (notificationPrefs && typeof notificationPrefs === 'object') {
    user.notificationPrefs = {
      emailUpdates: Boolean(notificationPrefs.emailUpdates),
      statusAlerts: Boolean(notificationPrefs.statusAlerts),
    };
  }
  user.updatedAt = nowIso();
  saveDb();
  res.json({ user: sanitizeUser(user) });
});

// ---------------------------------------------------------------------------
// SETTINGS & NAVIGATION
// ---------------------------------------------------------------------------
const PUBLIC_SETTINGS_KEYS = ['general', 'contact', 'footer', 'chatbot', 'maintenance', 'ads'];

app.get('/api/settings', (_req, res) => {
  const db = getDb();
  const result = {};
  for (const key of PUBLIC_SETTINGS_KEYS) {
    result[key] = db.settings[key] || {};
  }
  res.json({ settings: result });
});

app.put('/api/settings/:key', requireAdmin, (req, res) => {
  const key = req.params.key;
  if (!PUBLIC_SETTINGS_KEYS.includes(key)) {
    res.status(400).json({ error: 'Invalid settings section.' });
    return;
  }
  const db = getDb();
  const updated = {
    ...(db.settings[key] || {}),
    ...(req.body || {}),
    updatedAt: nowIso(),
  };
  db.settings[key] = updated;
  addAdminLog({
    actor: req.user,
    action: 'settings.update',
    entityType: 'settings',
    entityId: key,
    summary: `Updated "${key}" website settings`,
  });
  saveDb();
  res.json({ key, data: updated });
});

app.get('/api/navigation', optionalAuth, (req, res) => {
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  const items = getDb()
    .navigation.filter((n) => includeAll || n.enabled)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  res.json({ items });
});

app.post('/api/navigation', requireAdmin, (req, res) => {
  const { label, labelTa = '', path: navPath, order = 0, enabled = true, openInNewTab = false, location = 'both' } = req.body || {};
  if (!String(label || '').trim() || !String(navPath || '').trim()) {
    res.status(400).json({ error: 'Label and path are required.' });
    return;
  }
  const db = getDb();
  const item = {
    id: makeId('nav'),
    label: String(label).trim().slice(0, 60),
    labelTa: String(labelTa).trim().slice(0, 80),
    path: String(navPath).trim().slice(0, 200),
    order: Number(order) || db.navigation.length + 1,
    enabled: Boolean(enabled),
    openInNewTab: Boolean(openInNewTab),
    location: ['header', 'footer', 'both'].includes(location) ? location : 'both',
    updatedAt: nowIso(),
  };
  db.navigation.push(item);
  addAdminLog({ actor: req.user, action: 'navigation.create', entityType: 'navigation', entityId: item.id, summary: `Added navigation link "${item.label}"` });
  saveDb();
  res.status(201).json({ item });
});

app.put('/api/navigation/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.navigation.findIndex((n) => n.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Navigation item not found.' });
  const prev = db.navigation[idx];
  db.navigation[idx] = {
    ...prev,
    ...(req.body || {}),
    id: prev.id,
    updatedAt: nowIso(),
  };
  addAdminLog({ actor: req.user, action: 'navigation.update', entityType: 'navigation', entityId: prev.id, summary: `Updated navigation link "${db.navigation[idx].label}"` });
  saveDb();
  res.json({ item: db.navigation[idx] });
});

app.delete('/api/navigation/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.navigation.find((n) => n.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Navigation item not found.' });
  db.navigation = db.navigation.filter((n) => n.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'navigation.delete', entityType: 'navigation', entityId: target.id, summary: `Deleted navigation link "${target.label}"` });
  saveDb();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// HOME SECTIONS CMS
// ---------------------------------------------------------------------------
app.get('/api/home-sections', optionalAuth, (req, res) => {
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  const items = getDb()
    .homeSections.filter((s) => includeAll || (s.enabled && s.status === 'published'))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  res.json({ items });
});

app.post('/api/home-sections', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!String(body.title || '').trim() || !String(body.type || '').trim()) {
    res.status(400).json({ error: 'Section title and type are required.' });
    return;
  }
  const db = getDb();
  const now = nowIso();
  const item = {
    id: makeId('sec'),
    type: String(body.type),
    title: String(body.title).trim().slice(0, 200),
    subtitle: String(body.subtitle || '').slice(0, 240),
    description: String(body.description || '').slice(0, 2000),
    badge: String(body.badge || '').slice(0, 120),
    imageUrl: String(body.imageUrl || ''),
    mobileImageUrl: String(body.mobileImageUrl || ''),
    buttons: Array.isArray(body.buttons) ? body.buttons : [],
    featuredServiceIds: Array.isArray(body.featuredServiceIds) ? body.featuredServiceIds : [],
    items: Array.isArray(body.items) ? body.items : [],
    backgroundStyle: ['light', 'navy', 'teal', 'subtle'].includes(body.backgroundStyle) ? body.backgroundStyle : 'light',
    order: Number.isFinite(Number(body.order)) ? Number(body.order) : db.homeSections.length + 1,
    enabled: body.enabled !== false,
    status: body.status === 'published' ? 'published' : 'draft',
    updatedBy: req.user.email,
    createdAt: now,
    updatedAt: now,
  };
  db.homeSections.push(item);
  addAdminLog({ actor: req.user, action: 'home.create', entityType: 'homeSections', entityId: item.id, summary: `Created home section "${item.title}" (${item.status})` });
  saveDb();
  res.status(201).json({ item });
});

app.put('/api/home-sections/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.homeSections.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Section not found.' });
  const prev = db.homeSections[idx];
  const body = req.body || {};
  db.homeSections[idx] = {
    ...prev,
    ...body,
    id: prev.id,
    createdAt: prev.createdAt,
    updatedBy: req.user.email,
    updatedAt: nowIso(),
  };
  addAdminLog({ actor: req.user, action: 'home.update', entityType: 'homeSections', entityId: prev.id, summary: `Updated home section "${db.homeSections[idx].title}" (${db.homeSections[idx].status})` });
  saveDb();
  res.json({ item: db.homeSections[idx] });
});

app.post('/api/home-sections/reorder', requireAdmin, (req, res) => {
  const { orderedIds } = req.body || {};
  if (!Array.isArray(orderedIds)) {
    res.status(400).json({ error: 'orderedIds array is required.' });
    return;
  }
  const db = getDb();
  orderedIds.forEach((id, index) => {
    const sec = db.homeSections.find((s) => s.id === id);
    if (sec) {
      sec.order = index + 1;
      sec.updatedAt = nowIso();
    }
  });
  addAdminLog({ actor: req.user, action: 'home.reorder', entityType: 'homeSections', summary: `Reordered ${orderedIds.length} home sections` });
  saveDb();
  res.json({ items: [...db.homeSections].sort((a, b) => a.order - b.order) });
});

app.post('/api/home-sections/publish-all', requireAdmin, (req, res) => {
  const db = getDb();
  let count = 0;
  const now = nowIso();
  db.homeSections.forEach((sec) => {
    if (sec.status === 'draft') {
      sec.status = 'published';
      sec.updatedAt = now;
      sec.updatedBy = req.user.email;
      count += 1;
    }
  });
  addAdminLog({ actor: req.user, action: 'home.publish_all', entityType: 'homeSections', summary: `Published ${count} draft home section(s)` });
  saveDb();
  res.json({ ok: true, publishedCount: count });
});

app.delete('/api/home-sections/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.homeSections.find((s) => s.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Section not found.' });
  db.homeSections = db.homeSections.filter((s) => s.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'home.delete', entityType: 'homeSections', entityId: target.id, summary: `Deleted home section "${target.title}"` });
  saveDb();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// SERVICE CATEGORIES & SERVICES
// ---------------------------------------------------------------------------
app.get('/api/service-categories', optionalAuth, (req, res) => {
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  const items = getDb()
    .serviceCategories.filter((c) => includeAll || c.enabled)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  res.json({ items });
});

app.post('/api/service-categories', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!String(body.name || '').trim()) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const db = getDb();
  const now = nowIso();
  const item = {
    id: makeId('cat'),
    name: String(body.name).trim().slice(0, 120),
    nameTa: String(body.nameTa || '').trim().slice(0, 160),
    description: String(body.description || '').slice(0, 400),
    icon: String(body.icon || 'FileText'),
    color: String(body.color || '#0d9488'),
    order: Number.isFinite(Number(body.order)) ? Number(body.order) : db.serviceCategories.length + 1,
    enabled: body.enabled !== false,
    createdAt: now,
    updatedAt: now,
  };
  db.serviceCategories.push(item);
  addAdminLog({ actor: req.user, action: 'category.create', entityType: 'serviceCategories', entityId: item.id, summary: `Created service category "${item.name}"` });
  saveDb();
  res.status(201).json({ item });
});

app.put('/api/service-categories/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.serviceCategories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Category not found.' });
  const prev = db.serviceCategories[idx];
  db.serviceCategories[idx] = { ...prev, ...(req.body || {}), id: prev.id, updatedAt: nowIso() };
  addAdminLog({ actor: req.user, action: 'category.update', entityType: 'serviceCategories', entityId: prev.id, summary: `Updated service category "${db.serviceCategories[idx].name}"` });
  saveDb();
  res.json({ item: db.serviceCategories[idx] });
});

app.delete('/api/service-categories/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.serviceCategories.find((c) => c.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Category not found.' });
  db.serviceCategories = db.serviceCategories.filter((c) => c.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'category.delete', entityType: 'serviceCategories', entityId: target.id, summary: `Deleted service category "${target.name}"` });
  saveDb();
  res.json({ ok: true });
});

app.get('/api/services', optionalAuth, (req, res) => {
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  const categoryId = req.query.categoryId ? String(req.query.categoryId) : '';
  const search = req.query.q ? String(req.query.q).trim().toLowerCase() : '';
  let items = getDb().services.filter((s) => includeAll || (s.enabled && s.status === 'published'));
  if (categoryId) items = items.filter((s) => s.categoryId === categoryId);
  if (search) {
    items = items.filter((s) =>
      [
        s.title,
        s.titleTa,
        s.description,
        ...(s.chatbotKeywords || []),
        ...(s.eligibility || []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(search)
    );
  }
  items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  res.json({ items });
});

app.get('/api/services/:slugOrId', optionalAuth, (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  const key = req.params.slugOrId;
  const item = getDb().services.find((s) => s.id === key || s.slug === key);
  if (!item || (!isAdmin && (!item.enabled || item.status !== 'published'))) {
    res.status(404).json({ error: 'Service not found.' });
    return;
  }
  res.json({ item });
});

app.post('/api/services', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!String(body.title || '').trim() || !String(body.categoryId || '').trim()) {
    res.status(400).json({ error: 'Service title and category are required.' });
    return;
  }
  const db = getDb();
  const now = nowIso();
  const item = {
    id: makeId('srv'),
    categoryId: String(body.categoryId),
    title: String(body.title).trim().slice(0, 200),
    titleTa: String(body.titleTa || '').trim().slice(0, 220),
    slug: body.slug ? slugify(body.slug) : slugify(body.title),
    description: String(body.description || '').slice(0, 3000),
    imageUrl: String(body.imageUrl || ''),
    ogImageUrl: String(body.ogImageUrl || ''),
    fee: Math.max(0, Number(body.fee) || 0),
    processingTime: String(body.processingTime || '3 – 7 Working Days'),
    eligibility: Array.isArray(body.eligibility) ? body.eligibility.filter(Boolean) : [],
    requiredDocs: Array.isArray(body.requiredDocs) ? body.requiredDocs : [],
    instructions: Array.isArray(body.instructions) ? body.instructions.filter(Boolean) : [],
    standardFields: Array.isArray(body.standardFields) ? body.standardFields : ['fullName', 'phone', 'dob'],
    customFields: Array.isArray(body.customFields) ? body.customFields : [],
    chatbotOptions: Array.isArray(body.chatbotOptions) ? body.chatbotOptions : [],
    chatbotKeywords: Array.isArray(body.chatbotKeywords) ? body.chatbotKeywords.filter(Boolean) : [],
    comingSoon: Boolean(body.comingSoon),
    featured: Boolean(body.featured),
    enabled: body.enabled !== false,
    status: body.status === 'published' ? 'published' : 'draft',
    order: Number.isFinite(Number(body.order)) ? Number(body.order) : db.services.length + 1,
    createdAt: now,
    updatedAt: now,
  };
  db.services.push(item);
  addAdminLog({ actor: req.user, action: 'service.create', entityType: 'services', entityId: item.id, summary: `Created service "${item.title}" (${item.status})` });
  saveDb();
  res.status(201).json({ item });
});

app.put('/api/services/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Service not found.' });
  const prev = db.services[idx];
  const body = req.body || {};
  db.services[idx] = {
    ...prev,
    ...body,
    id: prev.id,
    slug: body.slug ? slugify(body.slug) : prev.slug,
    fee: body.fee !== undefined ? Math.max(0, Number(body.fee) || 0) : prev.fee,
    createdAt: prev.createdAt,
    updatedAt: nowIso(),
  };
  addAdminLog({ actor: req.user, action: 'service.update', entityType: 'services', entityId: prev.id, summary: `Updated service "${db.services[idx].title}"` });
  saveDb();
  res.json({ item: db.services[idx] });
});

app.delete('/api/services/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.services.find((s) => s.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Service not found.' });
  db.services = db.services.filter((s) => s.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'service.delete', entityType: 'services', entityId: target.id, summary: `Deleted service "${target.title}"` });
  saveDb();
  res.json({ ok: true });
});

function filterEnabledFlowTree(nodes) {
  return (Array.isArray(nodes) ? nodes : [])
    .filter((n) => n && n.status !== 'disabled')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((n) => ({
      ...n,
      children: filterEnabledFlowTree(n.children || []),
    }));
}

function sanitizeFlowNodes(nodes, parentId = null) {
  return (Array.isArray(nodes) ? nodes : []).map((n, idx) => {
    const id = String(n?.id || makeId('flow')).slice(0, 120);
    const response =
      n?.response && typeof n.response === 'object' && String(n.response.title || '').trim()
        ? {
            title: String(n.response.title).trim().slice(0, 240),
            description: String(n.response.description || ''),
            actions: (Array.isArray(n.response.actions) ? n.response.actions : []).map((a) => ({
              id: String(a?.id || makeId('act')).slice(0, 100),
              type: ['open_form', 'url', 'whatsapp_msg', 'whatsapp_share'].includes(a?.type)
                ? a.type
                : 'url',
              buttonText: String(a?.buttonText || 'Open').trim().slice(0, 120),
              url: a?.url ? String(a.url).trim().slice(0, 600) : '',
              message: a?.message ? String(a.message).trim().slice(0, 1000) : '',
              shareContent: a?.shareContent ? String(a.shareContent).trim().slice(0, 1000) : '',
              serviceId: a?.serviceId ? String(a.serviceId).trim().slice(0, 120) : '',
            })),
          }
        : undefined;
    return {
      id,
      parentId,
      title: String(n?.title || 'Untitled Option').trim().slice(0, 200),
      titleTa: String(n?.titleTa || '').trim().slice(0, 200),
      buttonText: String(n?.buttonText || n?.title || 'Option').trim().slice(0, 180),
      description: String(n?.description || '').slice(0, 600),
      status: n?.status === 'disabled' ? 'disabled' : 'published',
      sortOrder: Number.isFinite(Number(n?.sortOrder)) ? Number(n.sortOrder) : idx + 1,
      linkedServiceId: n?.linkedServiceId ? String(n.linkedServiceId).trim().slice(0, 120) : '',
      response,
      children: sanitizeFlowNodes(n?.children || [], id),
      updatedAt: nowIso(),
    };
  });
}

function collectLinkedServiceIds(nodes, out = new Set()) {
  for (const n of Array.isArray(nodes) ? nodes : []) {
    if (n?.linkedServiceId) out.add(n.linkedServiceId);
    collectLinkedServiceIds(n?.children || [], out);
  }
  return out;
}

function ensureFlowsInitialized(db) {
  if (!Array.isArray(db.chatbotFlows) || db.chatbotFlows.length === 0) {
    if ((db.serviceCategories || []).length > 0 || (db.services || []).length > 0) {
      db.chatbotFlows = buildFlowsFromCatalog(db);
      saveDb();
    } else {
      db.chatbotFlows = [];
    }
  }
  return db.chatbotFlows;
}

// Hierarchical Chatbot Flows CRUD (joined with Application Form Templates)
app.get('/api/chatbot-flows', optionalAuth, (req, res) => {
  const db = getDb();
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  const tree = ensureFlowsInitialized(db);
  res.json({
    items: includeAll ? tree : filterEnabledFlowTree(tree),
    updatedAt: db.settings?.chatbot?.updatedAt || nowIso(),
  });
});

app.put('/api/chatbot-flows', requireAdmin, (req, res) => {
  const db = getDb();
  const rawItems = req.body?.items;
  if (!Array.isArray(rawItems)) {
    res.status(400).json({ error: 'items must be an array of flow nodes.' });
    return;
  }
  const sanitized = sanitizeFlowNodes(rawItems, null);
  db.chatbotFlows = sanitized;
  const ts = nowIso();
  if (db.settings?.chatbot) db.settings.chatbot.updatedAt = ts;
  addAdminLog({
    actor: req.user,
    action: 'chatbot_flows.update',
    entityType: 'chatbotFlows',
    summary: `Published chatbot flow hierarchy (${sanitized.length} root request(s))`,
  });
  saveDb();
  res.json({ items: sanitized, updatedAt: ts });
});

app.post('/api/chatbot-flows/sync-catalog', requireAdmin, (req, res) => {
  const db = getDb();
  const mode = req.body?.mode === 'reset' ? 'reset' : 'merge';
  const fresh = buildFlowsFromCatalog(db);
  let addedCount = 0;

  if (mode === 'reset' || !Array.isArray(db.chatbotFlows) || db.chatbotFlows.length === 0) {
    db.chatbotFlows = fresh;
    addedCount = collectLinkedServiceIds(fresh).size;
  } else {
    const existingIds = collectLinkedServiceIds(db.chatbotFlows);
    for (const freshCat of fresh) {
      let targetCat = db.chatbotFlows.find((n) => n.id === freshCat.id);
      const missingChildren = (freshCat.children || []).filter(
        (child) => child.linkedServiceId && !existingIds.has(child.linkedServiceId)
      );
      if (missingChildren.length === 0) continue;
      if (!targetCat) {
        db.chatbotFlows.push({ ...freshCat, children: missingChildren });
        addedCount += missingChildren.length;
      } else {
        targetCat.children = [...(targetCat.children || []), ...missingChildren];
        addedCount += missingChildren.length;
      }
    }
  }

  const ts = nowIso();
  if (db.settings?.chatbot) db.settings.chatbot.updatedAt = ts;
  addAdminLog({
    actor: req.user,
    action: 'chatbot_flows.sync_catalog',
    entityType: 'chatbotFlows',
    summary: mode === 'reset'
      ? `Rebuilt chatbot flows from service catalog (${addedCount} linked service(s))`
      : `Merged ${addedCount} missing service(s) into chatbot flows`,
  });
  saveDb();
  res.json({ items: db.chatbotFlows, addedCount, updatedAt: ts });
});

// Dynamic Chatbot Catalog (joined with hierarchical flows + services!)
app.get('/api/chatbot/catalog', (_req, res) => {
  const db = getDb();
  const categories = db.serviceCategories
    .filter((c) => c.enabled)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const services = db.services
    .filter((s) => s.enabled && s.status === 'published')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const flows = filterEnabledFlowTree(ensureFlowsInitialized(db));
  const chatbotSettings = db.settings.chatbot || {};
  const ads = (db.settings.ads?.items || []).filter(
    (ad) => ad.enabled && ad.placement === 'chatbot_card'
  );
  res.json({ settings: chatbotSettings, categories, services, flows, ads });
});

// ---------------------------------------------------------------------------
// JOBS & JOB APPLICATIONS
// ---------------------------------------------------------------------------
app.get('/api/jobs', optionalAuth, (req, res) => {
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  let items = getDb().jobs.filter(
    (j) => includeAll || j.status === 'published' || j.status === 'expired'
  );
  const category = req.query.category ? String(req.query.category) : '';
  const location = req.query.location ? String(req.query.location) : '';
  const search = req.query.q ? String(req.query.q).trim().toLowerCase() : '';
  if (category) items = items.filter((j) => j.category === category);
  if (location) items = items.filter((j) => j.location.toLowerCase().includes(location.toLowerCase()));
  if (search) {
    items = items.filter((j) =>
      [j.title, j.companyName, j.location, j.category, j.qualifications, j.description]
        .join(' ')
        .toLowerCase()
        .includes(search)
    );
  }
  items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  res.json({ items });
});

app.get('/api/jobs/:slugOrId', optionalAuth, (req, res) => {
  const isAdmin = req.user?.role === 'admin';
  const key = req.params.slugOrId;
  const item = getDb().jobs.find((j) => j.id === key || j.slug === key);
  if (!item || (!isAdmin && item.status === 'draft')) {
    res.status(404).json({ error: 'Job posting not found.' });
    return;
  }
  res.json({ item });
});

app.post('/api/jobs', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!String(body.title || '').trim() || !String(body.companyName || '').trim()) {
    res.status(400).json({ error: 'Job title and company name are required.' });
    return;
  }
  const db = getDb();
  const now = nowIso();
  const item = {
    id: makeId('job'),
    title: String(body.title).trim().slice(0, 220),
    slug: body.slug ? slugify(body.slug) : slugify(body.title),
    companyName: String(body.companyName).trim().slice(0, 160),
    companyLogoUrl: String(body.companyLogoUrl || ''),
    bannerUrl: String(body.bannerUrl || ''),
    category: String(body.category || 'General'),
    location: String(body.location || 'Tamil Nadu'),
    qualifications: String(body.qualifications || ''),
    experience: String(body.experience || ''),
    salary: String(body.salary || ''),
    description: String(body.description || ''),
    richDetails: String(body.richDetails || ''),
    applyUrl: String(body.applyUrl || ''),
    actionLabel: String(body.actionLabel || 'Apply Now'),
    contactEmail: String(body.contactEmail || ''),
    contactPhone: String(body.contactPhone || ''),
    startDate: String(body.startDate || ''),
    deadline: String(body.deadline || ''),
    status: ['draft', 'published', 'expired'].includes(body.status) ? body.status : 'draft',
    comingSoon: Boolean(body.comingSoon),
    featured: Boolean(body.featured),
    displayOrder: Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : db.jobs.length + 1,
    whatsappShareText: String(body.whatsappShareText || ''),
    createdAt: now,
    updatedAt: now,
  };
  db.jobs.push(item);
  addAdminLog({ actor: req.user, action: 'job.create', entityType: 'jobs', entityId: item.id, summary: `Created job "${item.title}" (${item.status})` });
  saveDb();
  res.status(201).json({ item });
});

app.put('/api/jobs/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.jobs.findIndex((j) => j.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Job not found.' });
  const prev = db.jobs[idx];
  const body = req.body || {};
  db.jobs[idx] = {
    ...prev,
    ...body,
    id: prev.id,
    slug: body.slug ? slugify(body.slug) : prev.slug,
    createdAt: prev.createdAt,
    updatedAt: nowIso(),
  };
  addAdminLog({ actor: req.user, action: 'job.update', entityType: 'jobs', entityId: prev.id, summary: `Updated job "${db.jobs[idx].title}" (${db.jobs[idx].status})` });
  saveDb();
  res.json({ item: db.jobs[idx] });
});

app.post('/api/jobs/expire-overdue', requireAdmin, (req, res) => {
  const db = getDb();
  const today = nowIso().slice(0, 10);
  let expiredCount = 0;
  db.jobs.forEach((job) => {
    if (job.status === 'published' && job.deadline && job.deadline.slice(0, 10) < today) {
      job.status = 'expired';
      job.updatedAt = nowIso();
      expiredCount += 1;
    }
  });
  addAdminLog({ actor: req.user, action: 'jobs.expire_overdue', entityType: 'jobs', summary: `Marked ${expiredCount} overdue job(s) as expired` });
  saveDb();
  res.json({ ok: true, expiredCount });
});

app.delete('/api/jobs/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.jobs.find((j) => j.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Job not found.' });
  db.jobs = db.jobs.filter((j) => j.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'job.delete', entityType: 'jobs', entityId: target.id, summary: `Deleted job "${target.title}"` });
  saveDb();
  res.json({ ok: true });
});

app.get('/api/job-applications', requireAuth, (req, res) => {
  const isPrivileged = req.user.role === 'admin' || req.user.role === 'staff';
  let items = getDb().jobApplications;
  if (!isPrivileged) {
    items = items.filter((a) => a.userId === req.user.uid);
  } else if (req.query.jobId) {
    items = items.filter((a) => a.jobId === String(req.query.jobId));
  }
  res.json({ items });
});

app.post('/api/job-applications', requireAuth, (req, res) => {
  const body = req.body || {};
  const db = getDb();
  const job = db.jobs.find((j) => j.id === body.jobId);
  if (!job) return res.status(404).json({ error: 'Job posting not found.' });
  if (job.status === 'expired') {
    return res.status(400).json({ error: 'This job posting has expired.' });
  }
  const now = nowIso();
  const item = {
    id: makeId('japp'),
    jobId: job.id,
    jobTitle: job.title,
    companyName: job.companyName,
    userId: req.user.uid,
    applicantName: String(body.applicantName || req.user.displayName).trim().slice(0, 120),
    email: String(body.email || req.user.email).trim().slice(0, 180),
    phone: String(body.phone || req.user.phone || '').trim().slice(0, 30),
    qualification: String(body.qualification || '').trim().slice(0, 200),
    experience: String(body.experience || '').trim().slice(0, 120),
    coverNote: String(body.coverNote || '').trim().slice(0, 2000),
    resumeUrl: String(body.resumeUrl || ''),
    resumeName: String(body.resumeName || ''),
    status: 'submitted',
    createdAt: now,
    updatedAt: now,
  };
  db.jobApplications.unshift(item);
  addNotification({
    userId: req.user.uid,
    title: `Job Application Submitted: ${job.title}`,
    message: `Your application for ${job.companyName} was received.`,
    type: 'job',
    referenceId: item.id,
  });
  saveDb();
  res.status(201).json({ item });
});

app.patch('/api/job-applications/:id', requireStaffOrAdmin, (req, res) => {
  const db = getDb();
  const idx = db.jobApplications.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Job application not found.' });
  const allowed = ['submitted', 'reviewed', 'shortlisted', 'rejected'];
  const status = req.body?.status;
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  db.jobApplications[idx].status = status;
  db.jobApplications[idx].updatedAt = nowIso();
  addAdminLog({ actor: req.user, action: 'job_application.update', entityType: 'jobApplications', entityId: req.params.id, summary: `Updated job application status to ${status}` });
  saveDb();
  res.json({ item: db.jobApplications[idx] });
});

// ---------------------------------------------------------------------------
// UPDATES & ANNOUNCEMENTS
// ---------------------------------------------------------------------------
app.get('/api/updates', optionalAuth, (req, res) => {
  const includeAll = req.query.all === 'true' && req.user?.role === 'admin';
  const today = nowIso().slice(0, 10);
  let items = getDb().updates.filter((u) => {
    if (includeAll) return true;
    if (u.status !== 'published') return false;
    if (u.expiryDate && u.expiryDate.slice(0, 10) < today) return false;
    return true;
  });
  items.sort((a, b) => String(b.publishDate || '').localeCompare(String(a.publishDate || '')));
  res.json({ items });
});

app.post('/api/updates', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!String(body.title || '').trim()) {
    return res.status(400).json({ error: 'Update title is required.' });
  }
  const db = getDb();
  const now = nowIso();
  const item = {
    id: makeId('upd'),
    title: String(body.title).trim().slice(0, 220),
    description: String(body.description || '').slice(0, 4000),
    category: String(body.category || 'Announcement').slice(0, 80),
    imageUrl: String(body.imageUrl || ''),
    publishDate: String(body.publishDate || now.slice(0, 10)),
    expiryDate: String(body.expiryDate || ''),
    status: body.status === 'published' ? 'published' : 'draft',
    featured: Boolean(body.featured),
    showAsPopup: Boolean(body.showAsPopup),
    actionLabel: String(body.actionLabel || ''),
    actionUrl: String(body.actionUrl || ''),
    createdAt: now,
    updatedAt: now,
  };
  db.updates.unshift(item);
  addAdminLog({ actor: req.user, action: 'update.create', entityType: 'updates', entityId: item.id, summary: `Created update "${item.title}" (${item.status})` });
  saveDb();
  res.status(201).json({ item });
});

app.put('/api/updates/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.updates.findIndex((u) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Update not found.' });
  const prev = db.updates[idx];
  db.updates[idx] = { ...prev, ...(req.body || {}), id: prev.id, createdAt: prev.createdAt, updatedAt: nowIso() };
  addAdminLog({ actor: req.user, action: 'update.update', entityType: 'updates', entityId: prev.id, summary: `Updated announcement "${db.updates[idx].title}"` });
  saveDb();
  res.json({ item: db.updates[idx] });
});

app.delete('/api/updates/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.updates.find((u) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Update not found.' });
  db.updates = db.updates.filter((u) => u.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'update.delete', entityType: 'updates', entityId: target.id, summary: `Deleted announcement "${target.title}"` });
  saveDb();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// SERVICE APPLICATIONS (PRIVATE + SAFE PUBLIC STATUS LOOKUP)
// ---------------------------------------------------------------------------
app.get('/api/applications/lookup', (req, res) => {
  const rawPhone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
  const rawDob = String(req.query.dob || '').trim().slice(0, 10);
  if (rawPhone.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
    return res.status(400).json({ error: 'Valid 10-digit phone number and YYYY-MM-DD date of birth are required.' });
  }
  const matches = getDb()
    .applications.filter((a) => {
      const aPhone = String(a.customerPhone || a.formData?.phone || '').replace(/\D/g, '').slice(-10);
      const aDob = String(a.formData?.dob || '').trim().slice(0, 10);
      return aPhone === rawPhone && aDob === rawDob;
    })
    .map((a) => ({
      id: a.id,
      serviceTitle: a.serviceTitle,
      selectedOption: a.selectedOption || '',
      feeAmount: a.feeAmount,
      paymentStatus: a.paymentStatus,
      status: a.status,
      statusHistory: (a.statusHistory || []).map((h) => ({
        status: h.status,
        note: h.note || '',
        at: h.at,
      })),
      adminNotes: a.adminNotes || '',
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    }));
  res.json({ items: matches });
});

app.get('/api/applications', requireAuth, (req, res) => {
  const isPrivileged = req.user.role === 'admin' || req.user.role === 'staff';
  let items = getDb().applications;
  if (!isPrivileged) {
    items = items.filter((a) => a.userId === req.user.uid);
  }
  if (req.query.status) {
    items = items.filter((a) => a.status === String(req.query.status));
  }
  res.json({ items });
});

app.get('/api/applications/:id', requireAuth, (req, res) => {
  const isPrivileged = req.user.role === 'admin' || req.user.role === 'staff';
  const item = getDb().applications.find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Application not found.' });
  if (!isPrivileged && item.userId !== req.user.uid) {
    return res.status(403).json({ error: 'Forbidden.' });
  }
  res.json({ item });
});

app.post('/api/applications', requireAuth, (req, res) => {
  const body = req.body || {};
  const db = getDb();
  const service = db.services.find((s) => s.id === body.serviceId);
  if (!service || !service.enabled || service.status !== 'published') {
    return res.status(404).json({ error: 'Service is not available.' });
  }

  let feeAmount = Number(service.fee) || 0;
  let selectedOptionLabel = '';
  if (body.selectedOptionId && Array.isArray(service.chatbotOptions)) {
    const opt = service.chatbotOptions.find((o) => o.id === body.selectedOptionId);
    if (opt) {
      selectedOptionLabel = opt.label;
      feeAmount = Math.max(0, feeAmount + (Number(opt.feeDelta) || 0));
    }
  }

  const now = nowIso();
  const paymentRef = String(body.paymentRef || '').trim().slice(0, 120);
  const item = {
    id: makeId('app'),
    userId: req.user.uid,
    customerName: String(body.formData?.fullName || req.user.displayName).trim().slice(0, 120),
    customerEmail: req.user.email,
    customerPhone: String(body.formData?.phone || req.user.phone || '').trim().slice(0, 30),
    serviceId: service.id,
    serviceTitle: service.title,
    categoryId: service.categoryId,
    selectedOption: selectedOptionLabel || String(body.selectedOption || ''),
    formData: body.formData && typeof body.formData === 'object' ? body.formData : {},
    documents: Array.isArray(body.documents) ? body.documents.slice(0, 20) : [],
    feeAmount,
    paymentStatus: feeAmount === 0 ? 'paid' : paymentRef ? 'pending' : 'unpaid',
    paymentMethod: String(body.paymentMethod || (feeAmount === 0 ? 'Free' : 'UPI')),
    paymentRef,
    status: 'submitted',
    statusHistory: [
      {
        status: 'submitted',
        note: 'Application submitted online',
        updatedBy: req.user.email,
        at: now,
      },
    ],
    adminNotes: '',
    createdAt: now,
    updatedAt: now,
  };
  db.applications.unshift(item);
  addNotification({
    userId: req.user.uid,
    title: `Application Submitted: ${service.title}`,
    message: `We received your request (Ref: ${item.id}). Track status and updates in your account portal.`,
    type: 'application',
    referenceId: item.id,
  });
  saveDb();
  res.status(201).json({ item });
});

app.patch('/api/applications/:id/documents', requireAuth, (req, res) => {
  const db = getDb();
  const item = db.applications.find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Application not found.' });
  const isPrivileged = req.user.role === 'admin' || req.user.role === 'staff';
  if (!isPrivileged && item.userId !== req.user.uid) {
    return res.status(403).json({ error: 'Forbidden.' });
  }
  const { documents } = req.body || {};
  if (!Array.isArray(documents)) {
    return res.status(400).json({ error: 'documents array required.' });
  }
  item.documents = documents.slice(0, 20);
  if (!isPrivileged && item.status === 'documents_required') {
    item.status = 'under_review';
    item.statusHistory.push({
      status: 'under_review',
      note: 'Customer uploaded requested documents',
      updatedBy: req.user.email,
      at: nowIso(),
    });
  }
  item.updatedAt = nowIso();
  saveDb();
  res.json({ item });
});

app.patch('/api/applications/:id', requireStaffOrAdmin, (req, res) => {
  const db = getDb();
  const item = db.applications.find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Application not found.' });
  const { status, paymentStatus, paymentRef, paymentMethod, adminNotes } = req.body || {};

  const allowedStatuses = ['submitted', 'under_review', 'documents_required', 'processing', 'approved', 'completed', 'rejected'];
  const allowedPayments = ['unpaid', 'pending', 'paid', 'refunded'];

  const prevStatus = item.status;
  if (status) {
    if (!allowedStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    item.status = status;
    item.statusHistory.push({
      status,
      note: String(adminNotes || '').slice(0, 500),
      updatedBy: req.user.email,
      at: nowIso(),
    });
  }
  if (paymentStatus) {
    if (!allowedPayments.includes(paymentStatus)) return res.status(400).json({ error: 'Invalid payment status.' });
    item.paymentStatus = paymentStatus;
  }
  if (typeof paymentRef === 'string') item.paymentRef = paymentRef.slice(0, 120);
  if (typeof paymentMethod === 'string') item.paymentMethod = paymentMethod.slice(0, 80);
  if (typeof adminNotes === 'string') item.adminNotes = adminNotes.slice(0, 2000);
  item.updatedAt = nowIso();

  if (status && status !== prevStatus) {
    addNotification({
      userId: item.userId,
      title: `Status Update: ${item.serviceTitle}`,
      message: `Your application (${item.id}) is now "${status.replace(/_/g, ' ')}".${adminNotes ? ` Note: ${adminNotes}` : ''}`,
      type: 'application',
      referenceId: item.id,
    });
  }

  addAdminLog({
    actor: req.user,
    action: 'application.update',
    entityType: 'applications',
    entityId: item.id,
    summary: `Updated application ${item.id} (${item.serviceTitle}) → ${item.status} / payment: ${item.paymentStatus}`,
  });
  saveDb();
  res.json({ item });
});

app.delete('/api/applications/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.applications.find((a) => a.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Application not found.' });
  db.applications = db.applications.filter((a) => a.id !== req.params.id);
  addAdminLog({ actor: req.user, action: 'application.delete', entityType: 'applications', entityId: target.id, summary: `Deleted application ${target.id}` });
  saveDb();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// NOTIFICATIONS
// ---------------------------------------------------------------------------
app.get('/api/notifications', requireAuth, (_req, res) => {
  res.json({ items: getDb().notifications });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  const db = getDb();
  const notif = db.notifications.find((n) => n.id === req.params.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found.' });
  notif.read = true;
  notif.readAt = nowIso();
  saveDb();
  res.json({ item: notif });
});

app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
  const db = getDb();
  const now = nowIso();
  db.notifications.forEach((n) => {
    if (!n.read) {
      n.read = true;
      n.readAt = now;
    }
  });
  saveDb();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// FILE UPLOADS (PUBLIC IMAGES + PRIVATE DOCUMENTS)
// ---------------------------------------------------------------------------
app.post('/api/uploads/public', requireAdmin, (req, res) => {
  publicUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.file) return res.status(400).json({ error: 'No file provided.' });
    const folder = path.basename(path.dirname(req.file.path));
    const url = `/uploads/${folder}/${req.file.filename}`;
    const record = {
      id: makeId('fil'),
      visibility: 'public',
      folder,
      originalName: req.file.originalname,
      fileName: req.file.filename,
      contentType: req.file.mimetype,
      size: req.file.size,
      url,
      ownerUid: req.user.uid,
      ownerEmail: req.user.email,
      createdAt: nowIso(),
    };
    const db = getDb();
    db.files.unshift(record);
    addAdminLog({ actor: req.user, action: 'file.upload_public', entityType: 'files', entityId: record.id, summary: `Uploaded CMS asset "${record.originalName}" to ${folder}` });
    saveDb();
    res.status(201).json({ file: record });
  });
});

app.post('/api/uploads/private', requireAuth, (req, res) => {
  privateUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.file) return res.status(400).json({ error: 'No file provided.' });
    const id = makeId('pfil');
    const record = {
      id,
      visibility: 'private',
      label: String(req.body?.label || 'Document').slice(0, 120),
      originalName: req.file.originalname,
      fileName: req.file.filename,
      contentType: req.file.mimetype,
      size: req.file.size,
      url: `/api/files/private/${id}`,
      ownerUid: req.user.uid,
      ownerEmail: req.user.email,
      createdAt: nowIso(),
    };
    const db = getDb();
    db.files.unshift(record);
    saveDb();
    res.status(201).json({ file: record });
  });
});

app.get('/api/files/private/:id', requireAuth, (req, res) => {
  const fileRec = getDb().files.find((f) => f.id === req.params.id && f.visibility === 'private');
  if (!fileRec) return res.status(404).json({ error: 'File not found.' });
  const isPrivileged = req.user.role === 'admin' || req.user.role === 'staff';
  if (!isPrivileged && fileRec.ownerUid !== req.user.uid) {
    return res.status(403).json({ error: 'Access denied to this document.' });
  }
  const absPath = path.join(PRIVATE_UPLOAD_DIR, fileRec.fileName);
  if (!fs.existsSync(absPath)) return res.status(404).json({ error: 'Stored file missing.' });
  res.setHeader('Content-Type', fileRec.contentType);
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(fileRec.originalName)}"`);
  res.sendFile(absPath);
});

app.get('/api/admin/files', requireStaffOrAdmin, (_req, res) => {
  res.json({ items: getDb().files });
});

app.delete('/api/admin/files/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const target = db.files.find((f) => f.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'File not found.' });
  const absPath =
    target.visibility === 'private'
      ? path.join(PRIVATE_UPLOAD_DIR, target.fileName)
      : path.join(PUBLIC_UPLOAD_DIR, target.folder || 'services', target.fileName);
  if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
  db.files = db.files.filter((f) => f.id !== target.id);
  addAdminLog({ actor: req.user, action: 'file.delete', entityType: 'files', entityId: target.id, summary: `Deleted file "${target.originalName}"` });
  saveDb();
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// ADMIN USERS, STATS & LOGS
// ---------------------------------------------------------------------------
app.get('/api/admin/overview', requireStaffOrAdmin, (_req, res) => {
  const db = getDb();
  const appsByStatus = {};
  for (const a of db.applications) {
    appsByStatus[a.status] = (appsByStatus[a.status] || 0) + 1;
  }
  const totalRevenue = db.applications
    .filter((a) => a.paymentStatus === 'paid')
    .reduce((sum, a) => sum + (Number(a.feeAmount) || 0), 0);

  res.json({
    stats: {
      totalServices: db.services.length,
      publishedServices: db.services.filter((s) => s.enabled && s.status === 'published').length,
      totalCategories: db.serviceCategories.length,
      totalJobs: db.jobs.length,
      activeJobs: db.jobs.filter((j) => j.status === 'published').length,
      totalUpdates: db.updates.length,
      publishedUpdates: db.updates.filter((u) => u.status === 'published').length,
      totalApplications: db.applications.length,
      pendingApplications: db.applications.filter((a) => ['submitted', 'under_review', 'documents_required'].includes(a.status)).length,
      totalJobApplications: db.jobApplications.length,
      totalCustomers: db.users.filter((u) => u.role === 'customer').length,
      totalUsers: db.users.length,
      totalFiles: db.files.length,
      totalRevenue,
    },
    appsByStatus,
    recentApplications: db.applications.slice(0, 6),
    recentLogs: db.adminLogs.slice(0, 8),
  });
});

app.get('/api/admin/users', requireStaffOrAdmin, (_req, res) => {
  const db = getDb();
  const items = db.users.map((u) => ({
    ...sanitizeUser(u),
    applicationsCount: db.applications.filter((a) => a.userId === u.uid).length,
    jobApplicationsCount: db.jobApplications.filter((j) => j.userId === u.uid).length,
  }));
  res.json({ items });
});

app.patch('/api/admin/users/:uid/role', requireAdmin, (req, res) => {
  const { role } = req.body || {};
  if (!['customer', 'staff', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role.' });
  }
  const db = getDb();
  const target = db.users.find((u) => u.uid === req.params.uid);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.uid === req.user.uid && role !== 'admin') {
    return res.status(400).json({ error: 'You cannot revoke your own admin role.' });
  }
  target.role = role;
  target.updatedAt = nowIso();
  addAdminLog({ actor: req.user, action: 'user.role.update', entityType: 'users', entityId: target.uid, summary: `Changed role of ${target.email} to ${role}` });
  saveDb();
  res.json({ user: sanitizeUser(target) });
});

app.get('/api/admin/logs', requireAdmin, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const entityType = String(req.query.entityType || '');
  let items = getDb().adminLogs;
  if (entityType) items = items.filter((l) => l.entityType === entityType);
  if (q) {
    items = items.filter((l) =>
      [l.actorEmail, l.action, l.entityType, l.summary].join(' ').toLowerCase().includes(q)
    );
  }
  res.json({ items: items.slice(0, 300) });
});

// Unknown API routes -> 404 JSON
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve built frontend when running production build locally
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[Subi API] Listening on http://127.0.0.1:${PORT} (no-login local mode)`);
});
