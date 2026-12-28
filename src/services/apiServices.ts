import { api } from '../lib/api';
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
  createdAt: string;
}

// --- Workspace Profile (no sign-in / login required) ---
export const authService = {
  async me() {
    const res = await api.get<{ user: UserProfile }>('/api/auth/me');
    return res.user;
  },
  async updateProfile(data: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'address' | 'notificationPrefs'>>) {
    const res = await api.patch<{ user: UserProfile }>('/api/auth/profile', data);
    return res.user;
  },
};

// --- Settings & Navigation ---
export const cmsService = {
  async getSettings() {
    const res = await api.get<{ settings: SiteSettingsBundle }>('/api/settings');
    return res.settings;
  },
  async updateSettings<K extends keyof SiteSettingsBundle>(key: K, data: Partial<SiteSettingsBundle[K]>) {
    return api.put<{ key: K; data: SiteSettingsBundle[K] }>(`/api/settings/${key}`, data);
  },
  async getNavigation(all = false) {
    const res = await api.get<{ items: NavItem[] }>(`/api/navigation${all ? '?all=true' : ''}`);
    return res.items;
  },
  async createNavItem(data: Omit<NavItem, 'id' | 'updatedAt'>) {
    const res = await api.post<{ item: NavItem }>('/api/navigation', data);
    return res.item;
  },
  async updateNavItem(id: string, data: Partial<NavItem>) {
    const res = await api.put<{ item: NavItem }>(`/api/navigation/${id}`, data);
    return res.item;
  },
  async deleteNavItem(id: string) {
    return api.delete<{ ok: boolean }>(`/api/navigation/${id}`);
  },
  async getHomeSections(all = false) {
    const res = await api.get<{ items: HomeSection[] }>(`/api/home-sections${all ? '?all=true' : ''}`);
    return res.items;
  },
  async createHomeSection(data: Partial<HomeSection>) {
    const res = await api.post<{ item: HomeSection }>('/api/home-sections', data);
    return res.item;
  },
  async updateHomeSection(id: string, data: Partial<HomeSection>) {
    const res = await api.put<{ item: HomeSection }>(`/api/home-sections/${id}`, data);
    return res.item;
  },
  async reorderHomeSections(orderedIds: string[]) {
    const res = await api.post<{ items: HomeSection[] }>('/api/home-sections/reorder', { orderedIds });
    return res.items;
  },
  async publishAllHomeDrafts() {
    return api.post<{ ok: boolean; publishedCount: number }>('/api/home-sections/publish-all');
  },
  async deleteHomeSection(id: string) {
    return api.delete<{ ok: boolean }>(`/api/home-sections/${id}`);
  },
};

// --- Services & Categories ---
export const catalogService = {
  async getCategories(all = false) {
    const res = await api.get<{ items: ServiceCategory[] }>(`/api/service-categories${all ? '?all=true' : ''}`);
    return res.items;
  },
  async createCategory(data: Partial<ServiceCategory>) {
    const res = await api.post<{ item: ServiceCategory }>('/api/service-categories', data);
    return res.item;
  },
  async updateCategory(id: string, data: Partial<ServiceCategory>) {
    const res = await api.put<{ item: ServiceCategory }>(`/api/service-categories/${id}`, data);
    return res.item;
  },
  async deleteCategory(id: string) {
    return api.delete<{ ok: boolean }>(`/api/service-categories/${id}`);
  },
  async getServices(params?: { all?: boolean; categoryId?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params?.all) qs.set('all', 'true');
    if (params?.categoryId) qs.set('categoryId', params.categoryId);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await api.get<{ items: ServiceItem[] }>(`/api/services${suffix}`);
    return res.items;
  },
  async getService(slugOrId: string) {
    const res = await api.get<{ item: ServiceItem }>(`/api/services/${encodeURIComponent(slugOrId)}`);
    return res.item;
  },
  async createService(data: Partial<ServiceItem>) {
    const res = await api.post<{ item: ServiceItem }>('/api/services', data);
    return res.item;
  },
  async updateService(id: string, data: Partial<ServiceItem>) {
    const res = await api.put<{ item: ServiceItem }>(`/api/services/${id}`, data);
    return res.item;
  },
  async deleteService(id: string) {
    return api.delete<{ ok: boolean }>(`/api/services/${id}`);
  },
  async getChatbotCatalog() {
    return api.get<{
      settings: ChatbotSettings;
      categories: ServiceCategory[];
      services: ServiceItem[];
      flows: ChatbotFlowNode[];
      ads: AdsSettings['items'];
    }>('/api/chatbot/catalog');
  },
};

// --- Hierarchical Chatbot Flows (linked with Service Application Forms) ---
export const chatbotFlowService = {
  async getFlows(all = false) {
    return api.get<{ items: ChatbotFlowNode[]; updatedAt?: string }>(
      `/api/chatbot-flows${all ? '?all=true' : ''}`
    );
  },
  async saveFlows(items: ChatbotFlowNode[]) {
    return api.put<{ items: ChatbotFlowNode[]; updatedAt: string }>(
      '/api/chatbot-flows',
      { items }
    );
  },
  async syncFromCatalog(mode: 'merge' | 'reset' = 'merge') {
    return api.post<{ items: ChatbotFlowNode[]; addedCount: number; updatedAt: string }>(
      '/api/chatbot-flows/sync-catalog',
      { mode }
    );
  },
};

// --- Jobs ---
export const jobService = {
  async getJobs(params?: { all?: boolean; category?: string; location?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params?.all) qs.set('all', 'true');
    if (params?.category) qs.set('category', params.category);
    if (params?.location) qs.set('location', params.location);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await api.get<{ items: JobPosting[] }>(`/api/jobs${suffix}`);
    return res.items;
  },
  async getJob(slugOrId: string) {
    const res = await api.get<{ item: JobPosting }>(`/api/jobs/${encodeURIComponent(slugOrId)}`);
    return res.item;
  },
  async createJob(data: Partial<JobPosting>) {
    const res = await api.post<{ item: JobPosting }>('/api/jobs', data);
    return res.item;
  },
  async updateJob(id: string, data: Partial<JobPosting>) {
    const res = await api.put<{ item: JobPosting }>(`/api/jobs/${id}`, data);
    return res.item;
  },
  async expireOverdue() {
    return api.post<{ ok: boolean; expiredCount: number }>('/api/jobs/expire-overdue');
  },
  async deleteJob(id: string) {
    return api.delete<{ ok: boolean }>(`/api/jobs/${id}`);
  },
  async getJobApplications(jobId?: string) {
    const res = await api.get<{ items: JobApplication[] }>(`/api/job-applications${jobId ? `?jobId=${encodeURIComponent(jobId)}` : ''}`);
    return res.items;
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
    const res = await api.post<{ item: JobApplication }>('/api/job-applications', data);
    return res.item;
  },
  async updateJobApplicationStatus(id: string, status: JobApplication['status']) {
    const res = await api.patch<{ item: JobApplication }>(`/api/job-applications/${id}`, { status });
    return res.item;
  },
};

// --- Updates ---
export const updatesService = {
  async getUpdates(all = false) {
    const res = await api.get<{ items: UpdateItem[] }>(`/api/updates${all ? '?all=true' : ''}`);
    return res.items;
  },
  async createUpdate(data: Partial<UpdateItem>) {
    const res = await api.post<{ item: UpdateItem }>('/api/updates', data);
    return res.item;
  },
  async updateUpdate(id: string, data: Partial<UpdateItem>) {
    const res = await api.put<{ item: UpdateItem }>(`/api/updates/${id}`, data);
    return res.item;
  },
  async deleteUpdate(id: string) {
    return api.delete<{ ok: boolean }>(`/api/updates/${id}`);
  },
};

export interface PublicApplicationStatusItem {
  id: string;
  serviceTitle: string;
  selectedOption?: string;
  feeAmount: number;
  paymentStatus: PaymentStatus;
  status: ApplicationStatus;
  statusHistory: { status: ApplicationStatus; note?: string; at: string }[];
  adminNotes?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

// --- Service Applications & Notifications ---
export const applicationService = {
  async lookupStatus(phone: string, dob: string) {
    const qs = new URLSearchParams({ phone, dob });
    const res = await api.get<{ items: PublicApplicationStatusItem[] }>(`/api/applications/lookup?${qs.toString()}`);
    return res.items;
  },
  async getApplications(status?: string) {
    const res = await api.get<{ items: ServiceApplication[] }>(
      `/api/applications${status ? `?status=${encodeURIComponent(status)}` : ''}`
    );
    return res.items;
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
    const res = await api.post<{ item: ServiceApplication }>('/api/applications', data);
    return res.item;
  },
  async updateApplicationDocuments(id: string, documents: UploadedDocument[]) {
    const res = await api.patch<{ item: ServiceApplication }>(`/api/applications/${id}/documents`, { documents });
    return res.item;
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
    const res = await api.patch<{ item: ServiceApplication }>(`/api/applications/${id}`, data);
    return res.item;
  },
  async deleteApplication(id: string) {
    return api.delete<{ ok: boolean }>(`/api/applications/${id}`);
  },
  async getNotifications() {
    const res = await api.get<{ items: AppNotification[] }>('/api/notifications');
    return res.items;
  },
  async markNotificationRead(id: string) {
    return api.patch<{ item: AppNotification }>(`/api/notifications/${id}/read`);
  },
  async markAllNotificationsRead() {
    return api.post<{ ok: boolean }>('/api/notifications/read-all');
  },
};

// --- File Uploads ---
export const uploadService = {
  async uploadPublicImage(file: File, folder: 'home' | 'services' | 'jobs' | 'updates' | 'branding' | 'ads') {
    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('file', file);
    const res = await api.upload<{ file: StoredFileRecord }>('/api/uploads/public', formData);
    return res.file;
  },
  async uploadPrivateDocument(file: File, label: string): Promise<UploadedDocument> {
    const formData = new FormData();
    formData.append('label', label);
    formData.append('file', file);
    const res = await api.upload<{ file: StoredFileRecord }>('/api/uploads/private', formData);
    return {
      id: res.file.id,
      label,
      fileName: res.file.originalName,
      contentType: res.file.contentType,
      size: res.file.size,
      url: res.file.url,
      storagePath: res.file.fileName,
      uploadedAt: res.file.createdAt,
    };
  },
  async listAdminFiles() {
    const res = await api.get<{ items: StoredFileRecord[] }>('/api/admin/files');
    return res.items;
  },
  async deleteAdminFile(id: string) {
    return api.delete<{ ok: boolean }>(`/api/admin/files/${id}`);
  },
};

// --- Admin ---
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

export const adminService = {
  async getOverview() {
    return api.get<AdminOverviewData>('/api/admin/overview');
  },
  async getUsers() {
    const res = await api.get<{ items: AdminUserItem[] }>('/api/admin/users');
    return res.items;
  },
  async updateUserRole(uid: string, role: UserRole) {
    const res = await api.patch<{ user: UserProfile }>(`/api/admin/users/${uid}/role`, { role });
    return res.user;
  },
  async getLogs(params?: { q?: string; entityType?: string }) {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.entityType) qs.set('entityType', params.entityType);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await api.get<{ items: AdminLog[] }>(`/api/admin/logs${suffix}`);
    return res.items;
  },
};
