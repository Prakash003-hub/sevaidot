export type UserRole = 'customer' | 'staff' | 'admin';

export interface TimestampLike {
  toDate?: () => Date;
  seconds?: number;
  nanoseconds?: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  address?: string;
  photoURL?: string;
  role: UserRole;
  notificationPrefs?: {
    emailUpdates?: boolean;
    statusAlerts?: boolean;
  };
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'application' | 'job' | 'update' | 'system';
  referenceId?: string;
  read: boolean;
  readAt?: TimestampLike | null;
  createdAt?: TimestampLike | null;
}

export interface NavItem {
  id: string;
  label: string;
  labelTa?: string;
  path: string;
  order: number;
  enabled: boolean;
  openInNewTab?: boolean;
  location: 'header' | 'footer' | 'both';
  updatedAt?: TimestampLike | null;
}

export type HomeSectionType =
  | 'hero'
  | 'promo_banner'
  | 'services_grid'
  | 'about'
  | 'why_choose_us'
  | 'stats'
  | 'jobs_preview'
  | 'updates_preview'
  | 'contact'
  | 'custom_cta';

export interface SectionButton {
  label: string;
  href: string;
  variant?: 'primary' | 'secondary' | 'outline';
  openInNewTab?: boolean;
}

export interface SectionHighlightItem {
  id: string;
  title: string;
  description: string;
  icon?: string;
  metric?: string;
}

export interface HomeBannerSlide {
  id: string;
  imageUrl: string;
  mobileImageUrl?: string;
  badge?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export interface HomeSection {
  id: string;
  type: HomeSectionType;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  slides?: HomeBannerSlide[];
  buttons?: SectionButton[];
  featuredServiceIds?: string[];
  items?: SectionHighlightItem[];
  backgroundStyle?: 'light' | 'navy' | 'teal' | 'subtle';
  order: number;
  enabled: boolean;
  status: 'draft' | 'published';
  updatedBy?: string;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface ServiceCategory {
  id: string;
  name: string;
  nameTa?: string;
  description?: string;
  icon?: string;
  color?: string;
  order: number;
  enabled: boolean;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export type DynamicFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'email'
  | 'phone'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'file';

export interface FormFieldConfig {
  id: string;
  name: string;
  label: string;
  labelTa?: string;
  type: DynamicFieldType;
  placeholder?: string;
  required: boolean;
  options?: string[];
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  helpText?: string;
}

export interface RequiredDocConfig {
  id: string;
  label: string;
  labelTa?: string;
  required: boolean;
  maxSizeMb: number;
  acceptedTypes?: string;
}

export interface ServiceOption {
  id: string;
  label: string;
  description?: string;
  feeDelta?: number;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  title: string;
  titleTa?: string;
  slug: string;
  description: string;
  imageUrl?: string;
  ogImageUrl?: string;
  fee: number;
  processingTime?: string;
  eligibility?: string[];
  requiredDocs: RequiredDocConfig[];
  instructions?: string[];
  standardFields: string[];
  customFields: FormFieldConfig[];
  chatbotOptions?: ServiceOption[];
  chatbotKeywords?: string[];
  comingSoon: boolean;
  featured?: boolean;
  enabled: boolean;
  status: 'draft' | 'published';
  order: number;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export type JobStatus = 'draft' | 'published' | 'expired';

export interface JobPosting {
  id: string;
  title: string;
  slug: string;
  companyName: string;
  companyLogoUrl?: string;
  bannerUrl?: string;
  category: string;
  location: string;
  qualifications: string;
  experience?: string;
  salary?: string;
  description: string;
  richDetails?: string;
  applyUrl?: string;
  actionLabel?: string;
  contactEmail?: string;
  contactPhone?: string;
  startDate?: string;
  deadline?: string;
  status: JobStatus;
  comingSoon?: boolean;
  featured?: boolean;
  displayOrder: number;
  whatsappShareText?: string;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  userId: string;
  applicantName: string;
  email: string;
  phone: string;
  qualification: string;
  experience?: string;
  coverNote?: string;
  resumeUrl?: string;
  resumeName?: string;
  status: 'submitted' | 'reviewed' | 'shortlisted' | 'rejected';
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface UpdateItem {
  id: string;
  title: string;
  description: string;
  category: string;
  imageUrl?: string;
  publishDate: string;
  expiryDate?: string;
  status: 'draft' | 'published';
  featured: boolean;
  showAsPopup?: boolean;
  actionLabel?: string;
  actionUrl?: string;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'documents_required'
  | 'processing'
  | 'approved'
  | 'completed'
  | 'rejected';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded';

export interface UploadedDocument {
  id: string;
  label: string;
  fileName: string;
  contentType: string;
  size: number;
  url: string;
  storagePath: string;
  uploadedAt: string;
}

export interface StatusHistoryEntry {
  status: ApplicationStatus;
  note?: string;
  updatedBy?: string;
  at: string;
}

export interface ServiceApplication {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  serviceId: string;
  serviceTitle: string;
  categoryId: string;
  selectedOption?: string;
  formData: Record<string, string | number | boolean>;
  documents: UploadedDocument[];
  feeAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  paymentRef?: string;
  status: ApplicationStatus;
  statusHistory: StatusHistoryEntry[];
  adminNotes?: string;
  statusLookupHash?: string;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface ShareTemplateSettings {
  jobHeader?: string;
  infoHeader?: string;
  serviceHeader?: string;
  generalHeader?: string;
  footerText?: string;
}

export interface GeneralSettings {
  siteName: string;
  siteNameTa?: string;
  tagline: string;
  logoUrl?: string;
  supportWhatsApp?: string;
  primaryColor?: string;
  accentColor?: string;
  paymentUpiId?: string;
  paymentInstructions?: string;
  shareTemplates?: ShareTemplateSettings;
  updatedAt?: TimestampLike | null;
}

export interface ContactSettings {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  workingHours: string;
  mapEmbedUrl?: string;
  updatedAt?: TimestampLike | null;
}

export interface FooterSettings {
  description: string;
  copyrightText: string;
  socialLinks: { label: string; url: string }[];
  quickLinksTitle?: string;
  disclaimer?: string;
  updatedAt?: TimestampLike | null;
}

export interface ChatbotSettings {
  enabled: boolean;
  botName: string;
  subtitle: string;
  welcomeMessage: string;
  welcomeMessageTa?: string;
  welcomeBannerUrl?: string;
  fallbackMessage: string;
  launcherLabel: string;
  updatedAt?: TimestampLike | null;
}

export type ChatbotFlowActionType = 'open_form' | 'url' | 'whatsapp_msg' | 'whatsapp_share';

export interface ChatbotFlowAction {
  id: string;
  type: ChatbotFlowActionType;
  buttonText: string;
  url?: string;
  message?: string;
  shareContent?: string;
  serviceId?: string;
}

export interface ChatbotFlowResponse {
  title: string;
  description: string;
  actions: ChatbotFlowAction[];
}

export interface ChatbotFlowNode {
  id: string;
  parentId: string | null;
  title: string;
  titleTa?: string;
  buttonText: string;
  description?: string;
  status: 'published' | 'disabled';
  sortOrder: number;
  linkedServiceId?: string;
  response?: ChatbotFlowResponse;
  children?: ChatbotFlowNode[];
  updatedAt?: string;
}

export interface MaintenanceSettings {
  enabled: boolean;
  notice: string;
  updatedAt?: TimestampLike | null;
}

export interface AdBannerItem {
  id: string;
  title: string;
  placement: 'home_strip' | 'job_popup' | 'job_inline' | 'chatbot_card' | 'footer_square';
  imageUrl: string;
  targetUrl: string;
  delaySeconds?: number;
  autoCloseSeconds?: number;
  enabled: boolean;
}

export interface AdsSettings {
  items: AdBannerItem[];
  updatedAt?: TimestampLike | null;
}

export interface AdminLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt?: TimestampLike | null;
}

export const STANDARD_FORM_FIELD_CATALOG: FormFieldConfig[] = [
  { id: 'std_fullName', name: 'fullName', label: 'Full Name (English)', labelTa: 'பெயர் (ஆங்கிலம்)', type: 'text', required: true, placeholder: 'Enter full name as per Aadhaar' },
  { id: 'std_fullNameTa', name: 'fullNameTa', label: 'Full Name (Tamil)', labelTa: 'பெயர் (தமிழ்)', type: 'text', required: false, placeholder: 'தமிழில் பெயர்' },
  { id: 'std_dob', name: 'dob', label: 'Date of Birth', labelTa: 'பிறந்த தேதி', type: 'date', required: true },
  { id: 'std_gender', name: 'gender', label: 'Gender', labelTa: 'பாலினம்', type: 'select', required: true, options: ['Male', 'Female', 'Transgender'] },
  { id: 'std_phone', name: 'phone', label: 'Mobile Number', labelTa: 'கைபேசி எண்', type: 'phone', required: true, placeholder: '10-digit mobile number' },
  { id: 'std_aadhaar', name: 'aadhaarNumber', label: 'Aadhaar Number', labelTa: 'ஆதார் எண்', type: 'text', required: false, placeholder: '12-digit Aadhaar number', pattern: '^[0-9]{12}$' },
  { id: 'std_fatherName', name: 'fatherName', label: "Father's / Husband's Name", labelTa: 'தந்தை / கணவர் பெயர்', type: 'text', required: false },
  { id: 'std_motherName', name: 'motherName', label: "Mother's Name", labelTa: 'தாயார் பெயர்', type: 'text', required: false },
  { id: 'std_community', name: 'community', label: 'Community', labelTa: 'சமூகம்', type: 'select', required: false, options: ['OC', 'BC', 'BCM', 'MBC/DNC', 'SC', 'SCA', 'ST'] },
  { id: 'std_religion', name: 'religion', label: 'Religion', labelTa: 'மதம்', type: 'select', required: false, options: ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Jain', 'Buddhist', 'Other'] },
  { id: 'std_doorNo', name: 'doorNo', label: 'Door No / Flat No', labelTa: 'வீட்டு எண்', type: 'text', required: false },
  { id: 'std_street', name: 'street', label: 'Street Name', labelTa: 'தெரு பெயர்', type: 'text', required: false },
  { id: 'std_village', name: 'village', label: 'Revenue Village / Area', labelTa: 'வருவாய் கிராமம்', type: 'text', required: false },
  { id: 'std_taluk', name: 'taluk', label: 'Taluk', labelTa: 'வட்டம்', type: 'text', required: false },
  { id: 'std_district', name: 'district', label: 'District', labelTa: 'மாவட்டம்', type: 'text', required: false },
  { id: 'std_state', name: 'state', label: 'State', labelTa: 'மாநிலம்', type: 'text', required: false, placeholder: 'Tamil Nadu' },
  { id: 'std_pincode', name: 'pincode', label: 'PIN Code', labelTa: 'அஞ்சல் குறியீடு', type: 'text', required: false, pattern: '^[0-9]{6}$' },
  { id: 'std_address', name: 'address', label: 'Full Address', labelTa: 'முழு முகவரி', type: 'textarea', required: false },
];

export const COMMON_DOCUMENT_PRESETS: RequiredDocConfig[] = [
  { id: 'doc_photo', label: 'Passport Size Photo', labelTa: 'புகைப்படம்', required: true, maxSizeMb: 5, acceptedTypes: 'image/*' },
  { id: 'doc_aadhaar', label: 'Aadhaar Card', labelTa: 'ஆதார் அட்டை', required: true, maxSizeMb: 5, acceptedTypes: 'image/*,.pdf' },
  { id: 'doc_smart_card', label: 'Smart / Ration Card', labelTa: 'ஸ்மார்ட் / ரேஷன் அட்டை', required: false, maxSizeMb: 5, acceptedTypes: 'image/*,.pdf' },
  { id: 'doc_voter_id', label: 'Voter ID Card', labelTa: 'வாக்காளர் அட்டை', required: false, maxSizeMb: 5, acceptedTypes: 'image/*,.pdf' },
  { id: 'doc_signature', label: 'Applicant Signature', labelTa: 'கையொப்பம்', required: false, maxSizeMb: 2, acceptedTypes: 'image/*' },
  { id: 'doc_income_proof', label: 'Income / Salary Proof', labelTa: 'வருமானச் சான்று', required: false, maxSizeMb: 5, acceptedTypes: 'image/*,.pdf' },
];
