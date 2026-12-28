import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '../data');
export const DB_FILE = path.join(DATA_DIR, 'db.json');
export const PUBLIC_UPLOAD_DIR = path.resolve(__dirname, '../storage/public');
export const PRIVATE_UPLOAD_DIR = path.resolve(__dirname, '../storage/private');

export function ensureDirectories() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
  for (const folder of ['home', 'services', 'jobs', 'updates', 'branding', 'ads']) {
    fs.mkdirSync(path.join(PUBLIC_UPLOAD_DIR, folder), { recursive: true });
  }
}

export function nowIso() {
  return new Date().toISOString();
}

export function makeId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function emptyDb() {
  return {
    homeSections: [],
    navigation: [],
    serviceCategories: [],
    services: [],
    chatbotFlows: [],
    jobs: [],
    jobApplications: [],
    updates: [],
    applications: [],
    users: [],
    notifications: [],
    settings: {},
    adminLogs: [],
    files: [],
  };
}

export function buildFlowsFromCatalog(db) {
  const now = nowIso();
  const categories = [...(db.serviceCategories || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );
  const services = [...(db.services || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  const buildServiceResponse = (srv) => {
    const docRows = (srv.requiredDocs || [])
      .map(
        (doc, idx) =>
          `${idx + 1}$${doc.label}${doc.labelTa ? ` (${doc.labelTa})` : ''}$${
            doc.required ? 'Required' : 'Optional'
          }`
      )
      .join('\n');
    const lines = [
      `H1: ${srv.title}${srv.titleTa ? ` (${srv.titleTa})` : ''}`,
      srv.description || '',
      '',
      `H2: Service Info`,
      `- Fee: ₹${srv.fee ?? 0}`,
      `- Processing Time: ${srv.processingTime || 'Fast Track'}`,
    ];
    if (docRows) {
      lines.push('', 'H2: தேவையான ஆவணங்கள் (Required Documents)', '', 'table:', 'S.No$Document$Status', docRows);
    }
    if (srv.instructions && srv.instructions.length > 0) {
      lines.push('', 'H2: குறிப்பு (Note)', ...srv.instructions.map((i) => `- ${i}`));
    }
    return {
      title: srv.title,
      description: lines.join('\n'),
      actions: [
        {
          id: `act_form_${srv.id}`,
          type: 'open_form',
          buttonText: srv.comingSoon ? 'View Service Details' : `Apply Online (₹${srv.fee ?? 0})`,
          serviceId: srv.id,
        },
        {
          id: `act_wa_${srv.id}`,
          type: 'whatsapp_msg',
          buttonText: 'Ask on WhatsApp',
          message: `Hi, I need help applying for ${srv.title}.`,
        },
      ],
    };
  };

  return categories.map((cat, cIdx) => {
    const catServices = services.filter((s) => s.categoryId === cat.id);
    return {
      id: `flow_${cat.id}`,
      parentId: null,
      title: cat.name,
      titleTa: cat.nameTa || '',
      buttonText: cat.nameTa ? `${cat.nameTa} · ${cat.name}` : cat.name,
      description: cat.description || '',
      status: cat.enabled ? 'published' : 'disabled',
      sortOrder: cat.order ?? cIdx + 1,
      updatedAt: now,
      children: catServices.map((srv, sIdx) => {
        const optionChildren = (srv.chatbotOptions || []).map((opt, oIdx) => ({
          id: `flow_opt_${srv.id}_${opt.id || oIdx}`,
          parentId: `flow_${srv.id}`,
          title: opt.label,
          titleTa: '',
          buttonText: `${opt.label}${opt.feeDelta ? ` (+₹${opt.feeDelta})` : ''}`,
          description: opt.description || '',
          status: 'published',
          sortOrder: oIdx + 1,
          linkedServiceId: srv.id,
          updatedAt: now,
          response: {
            title: `${srv.title} — ${opt.label}`,
            description: [
              `H1: ${srv.title}`,
              `Selected Option: **${opt.label}**`,
              opt.description || srv.description || '',
              '',
              `- Total Fee: ₹${Math.max(0, (srv.fee ?? 0) + (opt.feeDelta ?? 0))}`,
              `- Processing Time: ${srv.processingTime || 'Fast Track'}`,
            ].join('\n'),
            actions: [
              {
                id: `act_opt_form_${srv.id}_${opt.id || oIdx}`,
                type: 'open_form',
                buttonText: `Apply: ${opt.label}`,
                serviceId: srv.id,
              },
              {
                id: `act_opt_wa_${srv.id}_${opt.id || oIdx}`,
                type: 'whatsapp_share',
                buttonText: 'Share on WhatsApp',
                shareContent: `${srv.title} (${opt.label}) - Fee ₹${Math.max(0, (srv.fee ?? 0) + (opt.feeDelta ?? 0))}`,
              },
            ],
          },
          children: [],
        }));

        return {
          id: `flow_${srv.id}`,
          parentId: `flow_${cat.id}`,
          title: srv.title,
          titleTa: srv.titleTa || '',
          buttonText: srv.title,
          description: srv.description || '',
          status: srv.enabled && srv.status === 'published' ? 'published' : 'disabled',
          sortOrder: srv.order ?? sIdx + 1,
          linkedServiceId: srv.id,
          response: optionChildren.length > 0 ? undefined : buildServiceResponse(srv),
          children: optionChildren,
          updatedAt: now,
        };
      }),
    };
  });
}

let state = emptyDb();

export function loadDb() {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    state = emptyDb();
    return state;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    state = { ...emptyDb(), ...parsed };
  } catch (err) {
    console.error('[db] Failed to parse db.json, initializing empty state:', err);
    state = emptyDb();
  }
  return state;
}

export function getDb() {
  return state;
}

export function saveDb(nextState = state) {
  ensureDirectories();
  state = nextState;
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function addAdminLog({ actor, action, entityType, entityId = '', summary, metadata = {} }) {
  const entry = {
    id: makeId('log'),
    actorUid: actor?.uid || 'system',
    actorEmail: actor?.email || 'system',
    action,
    entityType,
    entityId,
    summary: String(summary || '').slice(0, 500),
    metadata,
    createdAt: nowIso(),
  };
  state.adminLogs.unshift(entry);
  if (state.adminLogs.length > 1000) {
    state.adminLogs = state.adminLogs.slice(0, 1000);
  }
  return entry;
}

export function addNotification({ userId, title, message, type = 'application', referenceId = '' }) {
  if (!userId) return null;
  const notif = {
    id: makeId('ntf'),
    userId,
    title,
    message,
    type,
    referenceId,
    read: false,
    readAt: null,
    createdAt: nowIso(),
  };
  state.notifications.unshift(notif);
  return notif;
}

export function slugify(input) {
  const cleaned = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `item-${Date.now()}`;
}
