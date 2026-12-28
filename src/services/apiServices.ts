import { signInAnonymously } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { ADMIN_ALLOWLIST_EMAIL, auth, db } from '../lib/firebase';
import type {
  AdminLog,
  AdsSettings,
  AppNotification,
  ApplicationStatus,
  ChatbotFlowNode,
  ChatbotSettings,
  ContactSettings,
  FooterSettings,
  GeneralSettings,
  HomeSection,
  JobApplication,
  JobPosting,
  MaintenanceSettings,
  NavItem,
  PaymentStatus,
  ServiceApplication,
  ServiceCategory,
  ServiceItem,
  StatusHistoryEntry,
  TimestampLike,
  UpdateItem,
  UploadedDocument,
  UserProfile,
  UserRole,
} from '../types';

export interface SiteSettingsBundle {
  general: GeneralSettings;
  contact: ContactSettings;
  footer: FooterSettings;
  chatbot: ChatbotSettings;
  maintenance: MaintenanceSettings;
  ads: AdsSettings;
}

export interface StoredFileRecord {
  id: string;
  visibility: 'public' | 'private';
  folder?: string;
  label?: string;
  originalName: string;
  fileName: string;
  contentType: string;
  size: number;
  url: string;
  ownerUid: string;
  ownerEmail: string;
  createdAt: TimestampLike | string;
}

export interface PublicApplicationStatusItem {
  id: string;
  serviceTitle: string;
  selectedOption?: string;
  feeAmount: number;
  paymentStatus: PaymentStatus;
  status: ApplicationStatus;
  statusHistory: { status: ApplicationStatus; note?: string; at: string }[];
  adminNotes?: string;
  createdAt?: TimestampLike | string | null;
  updatedAt?: TimestampLike | string | null;
}

export interface AdminOverviewData {
  stats: {
    totalServices: number;
    publishedServices: number;
    totalCategories: number;
    totalJobs: number;
    activeJobs: number;
    totalUpdates: number;
    publishedUpdates: number;
    totalApplications: number;
    pendingApplications: number;
    totalJobApplications: number;
    totalCustomers: number;
    totalUsers: number;
    totalFiles: number;
    totalRevenue: number;
  };
  appsByStatus: Record<string, number>;
  recentApplications: ServiceApplication[];
  recentLogs: AdminLog[];
}

export interface AdminUserItem extends UserProfile {
  applicationsCount: number;
  jobApplicationsCount: number;
}

const SETTING_KEYS: (keyof SiteSettingsBundle)[] = [
  'general',
  'contact',
  'footer',
  'chatbot',
  'maintenance',
  'ads',
];

const DEFAULT_SETTINGS: SiteSettingsBundle = {
  general: {
    siteName: 'Subi – e seva',
    siteNameTa: 'இ சேவை மையம் & CSC',
    tagline: 'Trusted Tamil Nadu e-Sevai, CSC & Digital Citizen Services',
    logoUrl: '',
    supportWhatsApp: '919787973615',
    primaryColor: '#167A45',
    accentColor: '#28A66A',
    paymentUpiId: 'subionline@upi',
    paymentInstructions: 'Pay via UPI or at the counter and enter the reference number.',
  },
  contact: {
    phone: '+91 97879 73615',
    whatsapp: '919787973615',
    email: 'support@subionline.local',
    address: 'Main Road, Burkitmanagaram',
    city: 'Tirunelveli',
    state: 'Tamil Nadu',
    pincode: '627351',
    workingHours: 'Mon – Sat: 9:00 AM – 8:00 PM',
  },
  footer: {
    description: 'Fast, transparent online assistance for Tamil Nadu e-Sevai certificates, PAN, Voter ID, Ration Card, Patta, and job alerts.',
    copyrightText: `© ${new Date().getFullYear()} Subi Online Service. All rights reserved.`,
    socialLinks: [],
  },
  chatbot: {
    enabled: true,
    botName: 'Subi e-Sevai 2.0 Assistant',
    subtitle: 'Bilingual Service Discovery · தமிழ் / English',
    welcomeMessage: 'Welcome to Subi Online Service! Choose a category or search any service.',
    welcomeMessageTa: 'வணக்கம்! தேவையான சேவையைத் தேர்ந்தெடுக்கவும்:',
    fallbackMessage: 'No exact match found. Try Income, Community, PAN, Voter, Ration, or Patta.',
    launcherLabel: 'e Sevai 2.0 Chatbot',
  },
  maintenance: {
    enabled: false,
    notice: 'Scheduled maintenance is in progress. Please check back shortly.',
  },
  ads: { items: [] },
};

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix = 'id') {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${rand}`;
}

function slugify(input: string) {
  const cleaned = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `item-${Date.now()}`;
}

function actorInfo() {
  const u = auth.currentUser;
  return {
    uid: u?.uid || 'guest',
    email: u?.email || 'citizen@subionline.local',
    name: u?.displayName || u?.email?.split('@')[0] || 'Citizen',
  };
}

/**
 * Recursively strips `undefined` properties while preserving Firestore
 * sentinel values like `serverTimestamp()` (`FieldValue`) and `Timestamp`.
 */
function stripUndefined<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefined(v);
    }
  }
  return out as T;
}

function toSortableMs(ts: TimestampLike | string | Date | null | undefined): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

function isOwnerToken(): boolean {
  const u = auth.currentUser;
  return Boolean(
    u &&
      !u.isAnonymous &&
      u.emailVerified &&
      (u.email || '').toLowerCase() === ADMIN_ALLOWLIST_EMAIL.toLowerCase()
  );
}

async function getCurrentRole(): Promise<UserRole> {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return 'customer';
  if (isOwnerToken()) return 'admin';
  try {
    const snap = await getDoc(doc(db, 'users', u.uid));
    if (snap.exists()) {
      const role = snap.data().role;
      if (role === 'admin' || role === 'staff') return role;
    }
  } catch {
    // Fallback to customer
  }
  return 'customer';
}

async function isCurrentUserAdmin(): Promise<boolean> {
  return (await getCurrentRole()) === 'admin';
}

async function isCurrentUserStaffOrAdmin(): Promise<boolean> {
  const role = await getCurrentRole();
  return role === 'admin' || role === 'staff';
}

async function ensureSubmitAuth() {
  if (auth.currentUser) return auth.currentUser;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch {
    throw new Error(
      'Unable to start a guest submission session. Ask the site admin to enable Anonymous Authentication in Firebase Console → Authentication → Sign-in method.'
    );
  }
}

async function listCollection<T>(name: string, constraints: QueryConstraint[] = []): Promise<T[]> {
  const colRef = collection(db, name);
  const q = constraints.length > 0 ? query(colRef, ...constraints) : colRef;
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as T) }));
}

async function hashLookupKey(phone: string, dob: string): Promise<string> {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  const cleanDob = String(dob || '').trim();
  if (digits.length < 10 || !cleanDob) return '';
  const raw = `${digits}_${cleanDob}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(raw);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return '';
}

function toPublicStatusHistory(history: StatusHistoryEntry[]) {
  return (history || []).map((entry) => ({
    status: entry.status,
    ...(entry.note ? { note: entry.note } : {}),
    at: entry.at,
  }));
}

async function writeAdminLog(action: string, entityType: string, entityId: string, summary: string) {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return;
  try {
    const id = makeId('log');
    await setDoc(doc(db, 'adminLogs', id), {
      id,
      actorUid: u.uid,
      actorEmail: u.email || 'admin@subionline.local',
      action,
      entityType,
      entityId,
      summary: summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if rules deny logging
  }
}

async function pushNotification(userId: string, title: string, message: string, type: AppNotification['type'], referenceId = '') {
  if (!userId || userId === 'guest') return;
  try {
    const id = makeId('ntf');
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId,
      title,
      message,
      type,
      referenceId,
      read: false,
      readAt: null,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal for non-staff callers (staff/admin only create notifications)
  }
}

function buildFlowsFromCatalog(categories: ServiceCategory[], services: ServiceItem[]): ChatbotFlowNode[] {
  const now = nowIso();
  const sortedCats = [...categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const sortedSrvs = [...services].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return sortedCats.map((cat, cIdx) => {
    const catSrvs = sortedSrvs.filter((s) => s.categoryId === cat.id);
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
      children: catSrvs.map((srv, sIdx) => {
        const optionChildren: ChatbotFlowNode[] = (srv.chatbotOptions || []).map((opt, oIdx) => ({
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
            description: `H1: ${srv.title}\nSelected Option: **${opt.label}**\n${opt.description || srv.description || ''}\n\n- Total Fee: ₹${Math.max(0, (srv.fee ?? 0) + (opt.feeDelta ?? 0))}\n- Processing Time: ${srv.processingTime || 'Fast Track'}`,
            actions: [
              { id: `act_opt_form_${srv.id}_${opt.id || oIdx}`, type: 'open_form', buttonText: `Apply: ${opt.label}`, serviceId: srv.id },
              { id: `act_opt_wa_${srv.id}_${opt.id || oIdx}`, type: 'whatsapp_share', buttonText: 'Share on WhatsApp', shareContent: `${srv.title} (${opt.label}) - Fee ₹${Math.max(0, (srv.fee ?? 0) + (opt.feeDelta ?? 0))}` },
            ],
          },
          children: [],
        }));

        const docRows = (srv.requiredDocs || [])
          .map((d, i) => `${i + 1}$${d.label}${d.labelTa ? ` (${d.labelTa})` : ''}$${d.required ? 'Required' : 'Optional'}`)
          .join('\n');
        const responseDesc = [
          `H1: ${srv.title}${srv.titleTa ? ` (${srv.titleTa})` : ''}`,
          srv.description || '',
          '',
          `H2: Service Info`,
          `- Fee: ₹${srv.fee ?? 0}`,
          `- Processing Time: ${srv.processingTime || 'Fast Track'}`,
          ...(docRows ? ['', 'H2: தேவையான ஆவணங்கள் (Required Documents)', '', 'table:', 'S.No$Document$Status', docRows] : []),
        ].join('\n');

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
          response: optionChildren.length > 0 ? undefined : {
            title: srv.title,
            description: responseDesc,
            actions: [
              { id: `act_form_${srv.id}`, type: 'open_form', buttonText: srv.comingSoon ? 'View Service Details' : `Apply Online (₹${srv.fee ?? 0})`, serviceId: srv.id },
              { id: `act_wa_${srv.id}`, type: 'whatsapp_msg', buttonText: 'Ask on WhatsApp', message: `Hi, I need help applying for ${srv.title}.` },
            ],
          },
          children: optionChildren,
          updatedAt: now,
        };
      }),
    };
  });
}

function filterEnabledFlowTree(nodes: ChatbotFlowNode[]): ChatbotFlowNode[] {
  return (Array.isArray(nodes) ? nodes : [])
    .filter((n) => n && n.status !== 'disabled')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((n) => ({ ...n, children: filterEnabledFlowTree(n.children || []) }));
}

function collectLinkedServiceIds(nodes: ChatbotFlowNode[], out = new Set<string>()) {
  for (const n of nodes || []) {
    if (n.linkedServiceId) out.add(n.linkedServiceId);
    collectLinkedServiceIds(n.children || [], out);
  }
  return out;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(file: File, maxDim = 960, quality = 0.72): Promise<{ dataUrl: string; size: number; contentType: string }> {
  const raw = await fileToDataUrl(file);
  if (typeof document === 'undefined') return { dataUrl: raw, size: Math.max(1, Math.round(file.size)), contentType: file.type || 'image/jpeg' };
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('Could not decode image.'));
    img.src = raw;
  });
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: raw, size: Math.max(1, Math.round(file.size)), contentType: file.type || 'image/jpeg' };
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return { dataUrl, size: Math.max(1, Math.round((dataUrl.length * 3) / 4)), contentType: 'image/jpeg' };
}

function sanitizeFileName(name: string): string {
  const cleaned = String(name || 'file').replace(/[/\\]/g, '_').replace(/\.\./g, '_').trim();
  return (cleaned || 'file').slice(0, 250);
}

// --- Auth Profile ---
export const authService = {
  async me(): Promise<UserProfile> {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) {
      return { uid: 'guest', displayName: 'Citizen', email: '', role: 'customer' };
    }
    const snap = await getDoc(doc(db, 'users', u.uid));
    if (snap.exists()) return snap.data() as UserProfile;
    return {
      uid: u.uid,
      displayName: u.displayName || u.email?.split('@')[0] || 'User',
      email: u.email || '',
      role: 'customer',
    };
  },
  async updateProfile(data: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'address' | 'notificationPrefs'>>) {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) throw new Error('Please sign in to update your profile.');
    const ref = doc(db, 'users', u.uid);
    const updated = stripUndefined({ ...data, updatedAt: serverTimestamp() });
    await updateDoc(ref, updated);
    const snap = await getDoc(ref);
    return snap.data() as UserProfile;
  },
};

// --- Settings, Navigation & Home Builder ---
export const cmsService = {
  async getSettings(): Promise<SiteSettingsBundle> {
    const snaps = await Promise.all(SETTING_KEYS.map((k) => getDoc(doc(db, 'settings', k))));
    const bundle: SiteSettingsBundle = { ...DEFAULT_SETTINGS };
    snaps.forEach((snap, idx) => {
      if (snap.exists()) {
        const k = SETTING_KEYS[idx];
        (bundle[k] as unknown) = { ...(bundle[k] as object), ...(snap.data() as object) };
      }
    });
    return bundle;
  },
  async updateSettings<K extends keyof SiteSettingsBundle>(key: K, data: Partial<SiteSettingsBundle[K]>) {
    const ref = doc(db, 'settings', key);
    const existing = await getDoc(ref);
    const merged = {
      ...(DEFAULT_SETTINGS[key] as object),
      ...(existing.exists() ? (existing.data() as object) : {}),
      ...(data as object),
    };
    const payload = stripUndefined({ ...merged, updatedAt: serverTimestamp() });
    await setDoc(ref, payload as Record<string, unknown>);
    await writeAdminLog('settings.update', 'settings', key, `Updated "${key}" website settings`);
    return { key, data: merged as SiteSettingsBundle[K] };
  },
  async getNavigation(all = false) {
    const allowAll = all && (await isCurrentUserAdmin());
    const constraints: QueryConstraint[] = allowAll ? [] : [where('enabled', '==', true)];
    const items = await listCollection<NavItem>('navigation', constraints);
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },
  async createNavItem(data: Omit<NavItem, 'id' | 'updatedAt'>) {
    const id = makeId('nav');
    const item = stripUndefined({
      ...data,
      id,
      order: Math.max(0, Math.round(Number(data.order) || 1)),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'navigation', id), item as Record<string, unknown>);
    await writeAdminLog('nav.create', 'navigation', id, `Created nav item "${data.label}"`);
    const snap = await getDoc(doc(db, 'navigation', id));
    return snap.data() as NavItem;
  },
  async updateNavItem(id: string, data: Partial<NavItem>) {
    const ref = doc(db, 'navigation', id);
    const existing = await getDoc(ref);
    const patch = stripUndefined({
      ...(existing.exists() ? (existing.data() as object) : {}),
      ...data,
      id,
      ...(data.order !== undefined ? { order: Math.max(0, Math.round(Number(data.order) || 0)) } : {}),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, patch as Record<string, unknown>);
    await writeAdminLog('nav.update', 'navigation', id, 'Updated navigation item');
    const snap = await getDoc(ref);
    return snap.data() as NavItem;
  },
  async deleteNavItem(id: string) {
    await deleteDoc(doc(db, 'navigation', id));
    await writeAdminLog('nav.delete', 'navigation', id, 'Deleted navigation item');
    return { ok: true };
  },
  async getHomeSections(all = false) {
    const allowAll = all && (await isCurrentUserAdmin());
    const constraints: QueryConstraint[] = allowAll
      ? []
      : [where('enabled', '==', true), where('status', '==', 'published')];
    const items = await listCollection<HomeSection>('homeSections', constraints);
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },
  async createHomeSection(data: Partial<HomeSection>) {
    const id = data.id || makeId('sec');
    const item = stripUndefined({
      ...data,
      id,
      type: data.type || 'promo_banner',
      title: data.title || 'New Section',
      order: Math.max(0, Math.round(Number(data.order) || 99)),
      enabled: data.enabled !== false,
      status: data.status || 'draft',
      updatedBy: 'admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'homeSections', id), item as Record<string, unknown>);
    await writeAdminLog('home_section.create', 'homeSections', id, `Created section "${data.title || 'New Section'}"`);
    const snap = await getDoc(doc(db, 'homeSections', id));
    return snap.data() as HomeSection;
  },
  async updateHomeSection(id: string, data: Partial<HomeSection>) {
    const ref = doc(db, 'homeSections', id);
    const existing = await getDoc(ref);
    const patch = stripUndefined({
      ...(existing.exists() ? (existing.data() as object) : {}),
      ...data,
      id,
      order: Math.max(0, Math.round(Number(data.order ?? (existing.data()?.order ?? 0)))),
      updatedBy: 'admin',
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, patch as Record<string, unknown>);
    await writeAdminLog('home_section.update', 'homeSections', id, `Updated home section "${data.title || id}"`);
    const snap = await getDoc(ref);
    return snap.data() as HomeSection;
  },
  async reorderHomeSections(orderedIds: string[]) {
    const batch = writeBatch(db);
    orderedIds.forEach((id, idx) => {
      batch.update(doc(db, 'homeSections', id), { order: idx + 1, updatedAt: serverTimestamp() });
    });
    await batch.commit();
    await writeAdminLog('home_section.reorder', 'homeSections', '', 'Reordered homepage sections');
    return cmsService.getHomeSections(true);
  },
  async publishAllHomeDrafts() {
    const all = await listCollection<HomeSection>('homeSections');
    const drafts = all.filter((s) => s.status !== 'published');
    const batch = writeBatch(db);
    drafts.forEach((s) => batch.update(doc(db, 'homeSections', s.id), { status: 'published', updatedAt: serverTimestamp() }));
    if (drafts.length > 0) await batch.commit();
    await writeAdminLog('home_section.publish_all', 'homeSections', '', `Published ${drafts.length} draft section(s)`);
    return { ok: true, publishedCount: drafts.length };
  },
  async deleteHomeSection(id: string) {
    await deleteDoc(doc(db, 'homeSections', id));
    await writeAdminLog('home_section.delete', 'homeSections', id, 'Deleted home section');
    return { ok: true };
  },
};

// --- Services & Categories ---
export const catalogService = {
  async getCategories(all = false) {
    const allowAll = all && (await isCurrentUserAdmin());
    const constraints: QueryConstraint[] = allowAll ? [] : [where('enabled', '==', true)];
    const items = await listCollection<ServiceCategory>('serviceCategories', constraints);
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },
  async createCategory(data: Partial<ServiceCategory>) {
    const id = data.id || makeId('cat');
    const item = stripUndefined({
      ...data,
      id,
      name: data.name || 'New Category',
      enabled: data.enabled !== false,
      order: Math.max(0, Math.round(Number(data.order) || 99)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'serviceCategories', id), item as Record<string, unknown>);
    await writeAdminLog('category.create', 'serviceCategories', id, `Created category "${data.name || 'New Category'}"`);
    const snap = await getDoc(doc(db, 'serviceCategories', id));
    return snap.data() as ServiceCategory;
  },
  async updateCategory(id: string, data: Partial<ServiceCategory>) {
    const ref = doc(db, 'serviceCategories', id);
    const existing = await getDoc(ref);
    const patch = stripUndefined({
      ...(existing.exists() ? (existing.data() as object) : {}),
      ...data,
      id,
      order: Math.max(0, Math.round(Number(data.order ?? (existing.data()?.order ?? 0)))),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, patch as Record<string, unknown>);
    await writeAdminLog('category.update', 'serviceCategories', id, `Updated category "${data.name || id}"`);
    const snap = await getDoc(ref);
    return snap.data() as ServiceCategory;
  },
  async deleteCategory(id: string) {
    await deleteDoc(doc(db, 'serviceCategories', id));
    await writeAdminLog('category.delete', 'serviceCategories', id, 'Deleted service category');
    return { ok: true };
  },
  async getServices(params?: { all?: boolean; categoryId?: string; q?: string }) {
    const allowAll = Boolean(params?.all) && (await isCurrentUserAdmin());
    const constraints: QueryConstraint[] = allowAll
      ? []
      : [where('enabled', '==', true), where('status', '==', 'published')];
    let items = await listCollection<ServiceItem>('services', constraints);
    if (params?.categoryId) items = items.filter((s) => s.categoryId === params.categoryId);
    if (params?.q?.trim()) {
      const q = params.q.trim().toLowerCase();
      items = items.filter((s) =>
        [s.title, s.titleTa, s.description, ...(s.chatbotKeywords || [])]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  },
  async getService(slugOrId: string) {
    const admin = await isCurrentUserAdmin();
    const items = await catalogService.getServices({ all: admin });
    const hit = items.find((s) => s.id === slugOrId || s.slug === slugOrId);
    if (!hit) throw new Error('Service not found.');
    return hit;
  },
  async createService(data: Partial<ServiceItem>) {
    const id = data.id || makeId('srv');
    const item = stripUndefined({
      ...data,
      id,
      slug: data.slug ? slugify(data.slug) : slugify(data.title || id),
      fee: Math.max(0, Number(data.fee) || 0),
      description: data.description || '',
      requiredDocs: data.requiredDocs || [],
      standardFields: data.standardFields || [],
      customFields: data.customFields || [],
      comingSoon: Boolean(data.comingSoon),
      enabled: data.enabled !== false,
      status: data.status || 'published',
      order: Math.max(0, Math.round(Number(data.order) || 99)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'services', id), item as Record<string, unknown>);
    await writeAdminLog('service.create', 'services', id, `Created service "${data.title || id}"`);
    const snap = await getDoc(doc(db, 'services', id));
    return snap.data() as ServiceItem;
  },
  async updateService(id: string, data: Partial<ServiceItem>) {
    const ref = doc(db, 'services', id);
    const existing = await getDoc(ref);
    const base = existing.exists() ? existing.data() : {};
    const patch = stripUndefined({
      ...base,
      ...data,
      id,
      ...(data.slug ? { slug: slugify(data.slug) } : {}),
      ...(data.fee !== undefined ? { fee: Math.max(0, Number(data.fee) || 0) } : {}),
      order: Math.max(0, Math.round(Number(data.order ?? (base.order ?? 0)))),
      createdAt: existing.exists() ? base.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, patch as Record<string, unknown>);
    await writeAdminLog('service.update', 'services', id, `Updated service "${data.title || id}"`);
    const snap = await getDoc(ref);
    return snap.data() as ServiceItem;
  },
  async deleteService(id: string) {
    await deleteDoc(doc(db, 'services', id));
    await writeAdminLog('service.delete', 'services', id, 'Deleted service');
    return { ok: true };
  },
  async getChatbotCatalog() {
    const [settingsBundle, categories, services, flowRes] = await Promise.all([
      cmsService.getSettings(),
      catalogService.getCategories(false),
      catalogService.getServices({ all: false }),
      chatbotFlowService.getFlows(false),
    ]);
    return {
      settings: settingsBundle.chatbot,
      categories,
      services,
      flows: flowRes.items,
      ads: (settingsBundle.ads?.items || []).filter((ad) => ad.enabled && ad.placement === 'chatbot_card'),
    };
  },
};

// --- Hierarchical Chatbot Flows ---
export const chatbotFlowService = {
  async getFlows(all = false) {
    const allowAll = all && (await isCurrentUserAdmin());
    if (allowAll) {
      const draftSnap = await getDoc(doc(db, 'chatbotFlows', 'draft'));
      if (draftSnap.exists()) {
        const data = draftSnap.data() as { items?: ChatbotFlowNode[]; updatedAt?: TimestampLike };
        return { items: Array.isArray(data.items) ? data.items : [], updatedAt: data.updatedAt ? String(data.updatedAt) : undefined };
      }
    }
    const snap = await getDoc(doc(db, 'chatbotFlows', 'main'));
    if (!snap.exists()) {
      return { items: [] as ChatbotFlowNode[], updatedAt: undefined };
    }
    const data = snap.data() as { items?: ChatbotFlowNode[]; updatedAt?: TimestampLike };
    const items = Array.isArray(data.items) ? data.items : [];
    return {
      items: allowAll ? items : filterEnabledFlowTree(items),
      updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
    };
  },
  async saveFlows(items: ChatbotFlowNode[]) {
    const cleaned = stripUndefined(items);
    const enabledOnly = filterEnabledFlowTree(cleaned);
    const batch = writeBatch(db);
    batch.set(doc(db, 'chatbotFlows', 'draft'), { items: cleaned, updatedAt: serverTimestamp() });
    batch.set(doc(db, 'chatbotFlows', 'main'), { items: enabledOnly, updatedAt: serverTimestamp() });
    await batch.commit();
    await writeAdminLog('chatbot_flows.update', 'chatbotFlows', 'main', `Saved chatbot flows (${cleaned.length} root requests)`);
    return { items: cleaned, updatedAt: nowIso() };
  },
  async syncFromCatalog(mode: 'merge' | 'reset' = 'merge') {
    const [categories, services, existingRes] = await Promise.all([
      catalogService.getCategories(true),
      catalogService.getServices({ all: true }),
      chatbotFlowService.getFlows(true),
    ]);
    const fresh = buildFlowsFromCatalog(categories, services);
    let addedCount = 0;
    let nextTree: ChatbotFlowNode[];

    if (mode === 'reset' || existingRes.items.length === 0) {
      nextTree = fresh;
      addedCount = collectLinkedServiceIds(fresh).size;
    } else {
      nextTree = [...existingRes.items];
      const existingIds = collectLinkedServiceIds(nextTree);
      for (const freshCat of fresh) {
        const missing = (freshCat.children || []).filter(
          (c) => c.linkedServiceId && !existingIds.has(c.linkedServiceId)
        );
        if (missing.length === 0) continue;
        const target = nextTree.find((n) => n.id === freshCat.id);
        if (target) target.children = [...(target.children || []), ...missing];
        else nextTree.push({ ...freshCat, children: missing });
        addedCount += missing.length;
      }
    }
    const saved = await chatbotFlowService.saveFlows(nextTree);
    return { items: saved.items, addedCount, updatedAt: saved.updatedAt };
  },
};

// --- Jobs ---
export const jobService = {
  async getJobs(params?: { all?: boolean; category?: string; location?: string; q?: string }) {
    const allowAll = Boolean(params?.all) && (await isCurrentUserAdmin());
    const constraints: QueryConstraint[] = allowAll
      ? []
      : [where('status', 'in', ['published', 'expired'])];
    let items = await listCollection<JobPosting>('jobs', constraints);
    if (params?.category) items = items.filter((j) => j.category === params.category);
    if (params?.location) items = items.filter((j) => j.location.toLowerCase().includes(params.location!.toLowerCase()));
    if (params?.q?.trim()) {
      const q = params.q.trim().toLowerCase();
      items = items.filter((j) =>
        [j.title, j.companyName, j.location, j.category, j.qualifications, j.description]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }
    return items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  },
  async getJob(slugOrId: string) {
    const admin = await isCurrentUserAdmin();
    const items = await jobService.getJobs({ all: admin });
    const hit = items.find((j) => j.id === slugOrId || j.slug === slugOrId);
    if (!hit) throw new Error('Job not found.');
    return hit;
  },
  async createJob(data: Partial<JobPosting>) {
    const id = data.id || makeId('job');
    const item = stripUndefined({
      ...data,
      id,
      slug: data.slug ? slugify(data.slug) : slugify(data.title || id),
      companyName: data.companyName || 'Recruitment Notice',
      category: data.category || 'State Government',
      location: data.location || 'Tamil Nadu',
      qualifications: data.qualifications || '',
      description: data.description || '',
      status: data.status || 'published',
      displayOrder: Math.max(0, Math.round(Number(data.displayOrder) || 0)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'jobs', id), item as Record<string, unknown>);
    await writeAdminLog('job.create', 'jobs', id, `Created job "${data.title || id}"`);
    const snap = await getDoc(doc(db, 'jobs', id));
    return snap.data() as JobPosting;
  },
  async updateJob(id: string, data: Partial<JobPosting>) {
    const ref = doc(db, 'jobs', id);
    const existing = await getDoc(ref);
    const base = existing.exists() ? existing.data() : {};
    const patch = stripUndefined({
      ...base,
      ...data,
      id,
      ...(data.slug ? { slug: slugify(data.slug) } : {}),
      displayOrder: Math.max(0, Math.round(Number(data.displayOrder ?? (base.displayOrder ?? 0)))),
      createdAt: existing.exists() ? base.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, patch as Record<string, unknown>);
    await writeAdminLog('job.update', 'jobs', id, `Updated job "${data.title || id}"`);
    const snap = await getDoc(ref);
    return snap.data() as JobPosting;
  },
  async expireOverdue() {
    const today = nowIso().slice(0, 10);
    const items = await listCollection<JobPosting>('jobs');
    const overdue = items.filter((j) => j.status === 'published' && j.deadline && j.deadline < today);
    const batch = writeBatch(db);
    overdue.forEach((j) => batch.update(doc(db, 'jobs', j.id), { status: 'expired', updatedAt: serverTimestamp() }));
    if (overdue.length > 0) await batch.commit();
    await writeAdminLog('jobs.expire_overdue', 'jobs', '', `Marked ${overdue.length} overdue job(s) expired`);
    return { ok: true, expiredCount: overdue.length };
  },
  async deleteJob(id: string) {
    await deleteDoc(doc(db, 'jobs', id));
    await writeAdminLog('job.delete', 'jobs', id, 'Deleted job listing');
    return { ok: true };
  },
  async getJobApplications(jobId?: string) {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return [];
    const staffOrAdmin = await isCurrentUserStaffOrAdmin();
    const constraints: QueryConstraint[] = staffOrAdmin ? [] : [where('userId', '==', u.uid)];
    const items = await listCollection<JobApplication>('jobApplications', constraints);
    return (jobId ? items.filter((a) => a.jobId === jobId) : items).sort(
      (a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt)
    );
  },
  async applyToJob(data: {
    jobId: string;
    applicantName: string;
    email: string;
    phone: string;
    qualification: string;
    experience?: string;
    coverNote?: string;
    resumeUrl?: string;
    resumeName?: string;
  }) {
    const user = await ensureSubmitAuth();
    const job = await jobService.getJob(data.jobId);
    const id = makeId('japp');
    const item = stripUndefined({
      id,
      jobId: job.id,
      jobTitle: job.title,
      companyName: job.companyName,
      userId: user.uid,
      applicantName: data.applicantName.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),
      qualification: data.qualification.trim(),
      experience: data.experience || '',
      coverNote: data.coverNote || '',
      resumeUrl: data.resumeUrl || '',
      resumeName: data.resumeName || '',
      status: 'submitted' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'jobApplications', id), item as Record<string, unknown>);
    const snap = await getDoc(doc(db, 'jobApplications', id));
    return snap.data() as JobApplication;
  },
  async updateJobApplicationStatus(id: string, status: JobApplication['status']) {
    await updateDoc(doc(db, 'jobApplications', id), { status, updatedAt: serverTimestamp() });
    await writeAdminLog('job_application.update', 'jobApplications', id, `Updated job application status to ${status}`);
    const snap = await getDoc(doc(db, 'jobApplications', id));
    return snap.data() as JobApplication;
  },
};

// --- Updates ---
export const updatesService = {
  async getUpdates(all = false) {
    const allowAll = all && (await isCurrentUserAdmin());
    const constraints: QueryConstraint[] = allowAll ? [] : [where('status', '==', 'published')];
    const items = await listCollection<UpdateItem>('updates', constraints);
    return items.sort((a, b) => String(b.publishDate || '').localeCompare(String(a.publishDate || '')));
  },
  async createUpdate(data: Partial<UpdateItem>) {
    const id = data.id || makeId('upd');
    const item = stripUndefined({
      ...data,
      id,
      title: data.title || 'New Announcement',
      description: data.description || '',
      category: data.category || 'Announcement',
      publishDate: data.publishDate || nowIso().slice(0, 10),
      status: data.status || 'published',
      featured: Boolean(data.featured),
      showAsPopup: Boolean(data.showAsPopup),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'updates', id), item as Record<string, unknown>);
    await writeAdminLog('update.create', 'updates', id, `Created update "${data.title || id}"`);
    const snap = await getDoc(doc(db, 'updates', id));
    return snap.data() as UpdateItem;
  },
  async updateUpdate(id: string, data: Partial<UpdateItem>) {
    const ref = doc(db, 'updates', id);
    const existing = await getDoc(ref);
    const base = existing.exists() ? existing.data() : {};
    const patch = stripUndefined({
      ...base,
      ...data,
      id,
      createdAt: existing.exists() ? base.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, patch as Record<string, unknown>);
    await writeAdminLog('update.update', 'updates', id, `Updated announcement "${data.title || id}"`);
    const snap = await getDoc(ref);
    return snap.data() as UpdateItem;
  },
  async deleteUpdate(id: string) {
    await deleteDoc(doc(db, 'updates', id));
    await writeAdminLog('update.delete', 'updates', id, 'Deleted announcement');
    return { ok: true };
  },
};

// --- Service Applications & Notifications ---
export const applicationService = {
  async lookupStatus(phone: string, dob: string): Promise<PublicApplicationStatusItem[]> {
    const lookupHash = await hashLookupKey(phone, dob);
    if (!lookupHash) return [];
    const snap = await getDocs(collection(db, 'applicationStatus', lookupHash, 'items'));
    return snap.docs
      .map((d) => d.data() as PublicApplicationStatusItem)
      .sort((a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt));
  },
  async getApplications(status?: string) {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return [];
    const staffOrAdmin = await isCurrentUserStaffOrAdmin();
    const constraints: QueryConstraint[] = staffOrAdmin ? [] : [where('userId', '==', u.uid)];
    const items = await listCollection<ServiceApplication>('applications', constraints);
    return (status ? items.filter((a) => a.status === status) : items).sort(
      (a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt)
    );
  },
  async submitApplication(data: {
    serviceId: string;
    selectedOptionId?: string;
    selectedOption?: string;
    formData: Record<string, string | number | boolean>;
    documents: UploadedDocument[];
    paymentMethod?: string;
    paymentRef?: string;
  }) {
    const user = await ensureSubmitAuth();
    const srv = await catalogService.getService(data.serviceId);
    const opt = data.selectedOptionId
      ? srv.chatbotOptions?.find((o) => o.id === data.selectedOptionId)
      : undefined;
    const feeAmount = Math.max(0, (srv.fee || 0) + (opt?.feeDelta || 0));
    const id = makeId('app');
    const now = nowIso();
    const phone = String(data.formData.phone || '').trim();
    const dob = String(data.formData.dob || '').trim();
    const emailRaw = String(data.formData.email || user.email || '').trim();
    const customerEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : 'citizen@subionline.local';
    const paymentStatus: PaymentStatus = feeAmount === 0 && (srv.fee || 0) === 0 ? 'paid' : data.paymentRef ? 'pending' : 'unpaid';
    const statusLookupHash = await hashLookupKey(phone, dob);

    const safeDocs: UploadedDocument[] = (data.documents || []).map((d) => ({
      id: d.id,
      label: String(d.label || 'Document').slice(0, 120),
      fileName: sanitizeFileName(d.fileName),
      contentType: d.contentType,
      size: Math.max(1, Math.round(Number(d.size) || 1)),
      url: d.url,
      storagePath: d.storagePath || `firestore-inline/${d.id}`,
      uploadedAt: d.uploadedAt || now,
    }));

    const statusHistory: StatusHistoryEntry[] = [
      { status: 'submitted', note: 'Application submitted online', at: now },
    ];

    const appPayload = stripUndefined({
      id,
      userId: user.uid,
      customerName: String(data.formData.fullName || user.displayName || 'Customer').slice(0, 120),
      customerEmail,
      ...(phone ? { customerPhone: phone } : {}),
      serviceId: srv.id,
      serviceTitle: srv.title,
      categoryId: srv.categoryId,
      selectedOption: opt?.label || data.selectedOption || '',
      formData: data.formData,
      documents: safeDocs,
      feeAmount,
      paymentStatus,
      paymentMethod: feeAmount === 0 ? 'Free' : data.paymentMethod || 'UPI',
      paymentRef: data.paymentRef || '',
      status: 'submitted' as ApplicationStatus,
      statusHistory,
      adminNotes: '',
      ...(statusLookupHash ? { statusLookupHash } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const batch = writeBatch(db);
    batch.set(doc(db, 'applications', id), appPayload as Record<string, unknown>);

    if (statusLookupHash) {
      batch.set(doc(db, 'applicationStatus', statusLookupHash, 'items', id), {
        id,
        serviceTitle: srv.title,
        selectedOption: opt?.label || data.selectedOption || '',
        feeAmount,
        paymentStatus,
        status: 'submitted',
        statusHistory: toPublicStatusHistory(statusHistory),
        adminNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await pushNotification(user.uid, `Submitted: ${srv.title}`, `Ref ID: ${id}. Track status anytime.`, 'application', id);

    return {
      ...appPayload,
      createdAt: now,
      updatedAt: now,
    } as unknown as ServiceApplication;
  },
  async updateApplicationDocuments(id: string, documents: UploadedDocument[]) {
    const safeDocs = documents.map((d) => ({
      ...d,
      fileName: sanitizeFileName(d.fileName),
      size: Math.max(1, Math.round(Number(d.size) || 1)),
    }));
    await updateDoc(doc(db, 'applications', id), {
      documents: stripUndefined(safeDocs),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'applications', id));
    return snap.data() as ServiceApplication;
  },
  async updateApplication(
    id: string,
    data: {
      status?: ApplicationStatus;
      paymentStatus?: PaymentStatus;
      paymentRef?: string;
      paymentMethod?: string;
      adminNotes?: string;
    }
  ) {
    const ref = doc(db, 'applications', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Application not found.');
    const prev = snap.data() as ServiceApplication;
    const now = nowIso();
    const history: StatusHistoryEntry[] = [...(prev.statusHistory || [])];
    if (data.status && data.status !== prev.status) {
      history.push({
        status: data.status,
        note: data.adminNotes || `Status updated to ${data.status}`,
        updatedBy: actorInfo().email,
        at: now,
      });
    }
    const patch = stripUndefined({ ...data, statusHistory: history, updatedAt: serverTimestamp() });
    await updateDoc(ref, patch as Record<string, unknown>);

    if (prev.statusLookupHash) {
      try {
        const sRef = doc(db, 'applicationStatus', prev.statusLookupHash, 'items', id);
        const sSnap = await getDoc(sRef);
        if (sSnap.exists()) {
          await updateDoc(
            sRef,
            stripUndefined({
              ...(data.status ? { status: data.status } : {}),
              ...(data.paymentStatus ? { paymentStatus: data.paymentStatus } : {}),
              ...(data.adminNotes !== undefined ? { adminNotes: data.adminNotes } : {}),
              statusHistory: toPublicStatusHistory(history),
              updatedAt: serverTimestamp(),
            }) as Record<string, unknown>
          );
        }
      } catch {
        // Non-fatal mirror sync
      }
    }

    await writeAdminLog('application.update', 'applications', id, `Updated application ${id} (${data.status || prev.status})`);
    if (data.status && prev.userId) {
      await pushNotification(prev.userId, `Status Updated: ${prev.serviceTitle}`, `Now: ${data.status.replace(/_/g, ' ')}.`, 'application', id);
    }
    const updated = await getDoc(ref);
    return updated.data() as ServiceApplication;
  },
  async deleteApplication(id: string) {
    const ref = doc(db, 'applications', id);
    const snap = await getDoc(ref);
    const lookupHash = snap.exists() ? (snap.data() as ServiceApplication).statusLookupHash : undefined;
    await deleteDoc(ref);
    if (lookupHash) {
      await deleteDoc(doc(db, 'applicationStatus', lookupHash, 'items', id)).catch(() => {});
    }
    await writeAdminLog('application.delete', 'applications', id, `Deleted application ${id}`);
    return { ok: true };
  },
  async getNotifications() {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return [];
    const items = await listCollection<AppNotification>('notifications', [where('userId', '==', u.uid)]);
    return items.sort((a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt));
  },
  async markNotificationRead(id: string) {
    const ref = doc(db, 'notifications', id);
    await updateDoc(ref, { read: true, readAt: serverTimestamp() });
    const snap = await getDoc(ref);
    return snap.data() as AppNotification;
  },
  async markAllNotificationsRead() {
    const list = await applicationService.getNotifications();
    const unread = list.filter((n) => !n.read);
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true, readAt: serverTimestamp() }));
    if (unread.length > 0) await batch.commit();
    return { ok: true };
  },
};

// --- Spark-Friendly File Uploads (compressed data URLs — zero Storage billing required!) ---
export const uploadService = {
  async uploadPublicImage(file: File, folder: 'home' | 'services' | 'jobs' | 'updates' | 'branding' | 'ads'): Promise<StoredFileRecord> {
    const compressed = await compressImageToDataUrl(file, 960, 0.72);
    if (compressed.dataUrl.length > 900_000) {
      throw new Error('Image is still too large after compression. Choose a smaller image or paste an image URL.');
    }
    const id = makeId('img');
    const actor = actorInfo();
    const record: StoredFileRecord = {
      id,
      visibility: 'public',
      folder,
      originalName: sanitizeFileName(file.name),
      fileName: `${id}.jpg`,
      contentType: compressed.contentType,
      size: Math.max(1, Math.round(compressed.size)),
      url: compressed.dataUrl,
      ownerUid: actor.uid,
      ownerEmail: actor.email,
      createdAt: nowIso(),
    };
    if (auth.currentUser && !auth.currentUser.isAnonymous) {
      try {
        await setDoc(doc(db, 'files', id), {
          ...record,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Still return data URL for immediate form use even if file index write is skipped
      }
    }
    return record;
  },
  async uploadPrivateDocument(file: File, label: string): Promise<UploadedDocument> {
    let dataUrl: string;
    let contentType = file.type || 'application/octet-stream';
    let size = Math.max(1, Math.round(file.size));

    if (contentType.startsWith('image/')) {
      const compressed = await compressImageToDataUrl(file, 1080, 0.7);
      dataUrl = compressed.dataUrl;
      contentType = compressed.contentType;
      size = compressed.size;
    } else {
      if (file.size > 600 * 1024) {
        throw new Error('PDF/DOC exceeds 600 KB free-tier limit. Please compress the file or upload a clear JPG photo instead.');
      }
      dataUrl = await fileToDataUrl(file);
    }

    const id = makeId('doc');
    return {
      id,
      label: String(label || 'Document').slice(0, 120),
      fileName: sanitizeFileName(file.name),
      contentType,
      size,
      url: dataUrl,
      storagePath: `firestore-inline/${id}`,
      uploadedAt: nowIso(),
    };
  },
  async listAdminFiles() {
    const items = await listCollection<StoredFileRecord>('files');
    return items.sort((a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt));
  },
  async deleteAdminFile(id: string) {
    await deleteDoc(doc(db, 'files', id));
    await writeAdminLog('file.delete', 'files', id, 'Deleted file record');
    return { ok: true };
  },
};

// --- Admin Dashboard ---
export const adminService = {
  async getOverview(): Promise<AdminOverviewData> {
    const [services, categories, jobs, updates, apps, jobApps, users, files, logs] = await Promise.all([
      listCollection<ServiceItem>('services'),
      listCollection<ServiceCategory>('serviceCategories'),
      listCollection<JobPosting>('jobs'),
      listCollection<UpdateItem>('updates'),
      listCollection<ServiceApplication>('applications'),
      listCollection<JobApplication>('jobApplications'),
      listCollection<UserProfile>('users'),
      listCollection<StoredFileRecord>('files').catch(() => [] as StoredFileRecord[]),
      listCollection<AdminLog>('adminLogs').catch(() => [] as AdminLog[]),
    ]);

    const appsByStatus: Record<string, number> = {};
    let totalRevenue = 0;
    let pendingApplications = 0;
    for (const a of apps) {
      appsByStatus[a.status] = (appsByStatus[a.status] || 0) + 1;
      if (a.paymentStatus === 'paid') totalRevenue += Number(a.feeAmount) || 0;
      if (!['completed', 'rejected'].includes(a.status)) pendingApplications += 1;
    }

    const sortedApps = [...apps].sort((a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt));
    const sortedLogs = [...logs].sort((a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt));

    return {
      stats: {
        totalServices: services.length,
        publishedServices: services.filter((s) => s.enabled && s.status === 'published').length,
        totalCategories: categories.length,
        totalJobs: jobs.length,
        activeJobs: jobs.filter((j) => j.status === 'published').length,
        totalUpdates: updates.length,
        publishedUpdates: updates.filter((u) => u.status === 'published').length,
        totalApplications: apps.length,
        pendingApplications,
        totalJobApplications: jobApps.length,
        totalCustomers: users.filter((u) => u.role === 'customer').length,
        totalUsers: users.length,
        totalFiles: files.length,
        totalRevenue,
      },
      appsByStatus,
      recentApplications: sortedApps.slice(0, 8),
      recentLogs: sortedLogs.slice(0, 12),
    };
  },
  async getUsers(): Promise<AdminUserItem[]> {
    const [users, apps, jobApps] = await Promise.all([
      listCollection<UserProfile>('users'),
      listCollection<ServiceApplication>('applications'),
      listCollection<JobApplication>('jobApplications'),
    ]);
    return users.map((u) => ({
      ...u,
      applicationsCount: apps.filter((a) => a.userId === u.uid).length,
      jobApplicationsCount: jobApps.filter((a) => a.userId === u.uid).length,
    }));
  },
  async updateUserRole(uid: string, role: UserRole) {
    await updateDoc(doc(db, 'users', uid), { role, updatedAt: serverTimestamp() });
    await writeAdminLog('user.role_update', 'users', uid, `Updated role to ${role}`);
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.data() as UserProfile;
  },
  async getLogs(params?: { q?: string; entityType?: string }) {
    let logs = await listCollection<AdminLog>('adminLogs');
    if (params?.entityType) logs = logs.filter((l) => l.entityType === params.entityType);
    if (params?.q?.trim()) {
      const q = params.q.trim().toLowerCase();
      logs = logs.filter((l) => [l.action, l.summary, l.actorEmail, l.entityType].join(' ').toLowerCase().includes(q));
    }
    return logs.sort((a, b) => toSortableMs(b.createdAt) - toSortableMs(a.createdAt));
  },
  async seedCatalog() {
    const seed = (await import('../data/publicCatalogSeed.json')).default as {
      homeSections: HomeSection[];
      navigation: NavItem[];
      serviceCategories: ServiceCategory[];
      services: ServiceItem[];
      chatbotFlows: ChatbotFlowNode[];
      jobs: JobPosting[];
      updates: UpdateItem[];
      settings: SiteSettingsBundle;
    };

    const batch = writeBatch(db);
    let count = 0;

    for (const s of seed.homeSections || []) {
      const payload = stripUndefined({
        ...s,
        order: Math.max(0, Math.round(Number(s.order) || 0)),
        updatedBy: 'admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'homeSections', s.id), payload as Record<string, unknown>);
      count += 1;
    }

    for (const n of seed.navigation || []) {
      const payload = stripUndefined({
        ...n,
        order: Math.max(0, Math.round(Number(n.order) || 0)),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'navigation', n.id), payload as Record<string, unknown>);
      count += 1;
    }

    for (const c of seed.serviceCategories || []) {
      const payload = stripUndefined({
        ...c,
        order: Math.max(0, Math.round(Number(c.order) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'serviceCategories', c.id), payload as Record<string, unknown>);
      count += 1;
    }

    for (const srv of seed.services || []) {
      const payload = stripUndefined({
        ...srv,
        fee: Math.max(0, Number(srv.fee) || 0),
        order: Math.max(0, Math.round(Number(srv.order) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'services', srv.id), payload as Record<string, unknown>);
      count += 1;
    }

    for (const j of seed.jobs || []) {
      const payload = stripUndefined({
        ...j,
        displayOrder: Math.max(0, Math.round(Number(j.displayOrder) || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'jobs', j.id), payload as Record<string, unknown>);
      count += 1;
    }

    for (const u of seed.updates || []) {
      const payload = stripUndefined({
        ...u,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'updates', u.id), payload as Record<string, unknown>);
      count += 1;
    }

    for (const k of SETTING_KEYS) {
      const sectionData = seed.settings?.[k];
      if (!sectionData) continue;
      const payload = stripUndefined({
        ...(sectionData as object),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'settings', k), payload as Record<string, unknown>);
      count += 1;
    }

    const flows = Array.isArray(seed.chatbotFlows) ? stripUndefined(seed.chatbotFlows) : [];
    batch.set(doc(db, 'chatbotFlows', 'draft'), { items: flows, updatedAt: serverTimestamp() });
    batch.set(doc(db, 'chatbotFlows', 'main'), {
      items: filterEnabledFlowTree(flows),
      updatedAt: serverTimestamp(),
    });
    count += 2;

    await batch.commit();
    await writeAdminLog('catalog.seed', 'system', 'seed', `Seeded ${count} catalog document(s) into Firestore`);
    return { ok: true, count };
  },
};
