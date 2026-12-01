export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: true;
  requestId?: string;
  data: T;
  meta?: ApiMeta;
}

export interface SeoMetadata {
  id?: string;
  title: string | null;
  description: string | null;
  canonicalUrl?: string | null;
  focusKeyword?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  noIndex?: boolean;
  ogImage?: MediaAsset | null;
}

export interface MediaAsset {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  mimeType: string;
  size: number;
  width?: number | null;
  height?: number | null;
  alt?: string | null;
  createdAt?: string;
}

export interface Service {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  summary: string;
  description: string;
  icon?: string | null;
  benefits: string[];
  capabilities: string[];
  deliverables: string[];
  order: number;
  featured: boolean;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  featuredImage?: MediaAsset | null;
  seo?: SeoMetadata | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectCategory {
  id: string;
  slug: string;
  name: string;
  order?: number;
  _count?: { projects: number };
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  client?: string | null;
  summary: string;
  description?: string | null;
  challenge?: string | null;
  solution?: string | null;
  outcomes: string[];
  technologies: string[];
  year?: number | null;
  featured: boolean;
  order: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  category?: ProjectCategory | null;
  categoryId?: string | null;
  coverImage?: MediaAsset | null;
  gallery?: { id: string; caption?: string | null; media: MediaAsset }[];
  services?: { service: Pick<Service, 'id' | 'name' | 'slug'> }[];
  seo?: SeoMetadata | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Career {
  id: string;
  slug: string;
  title: string;
  department: string;
  location: string;
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'TEMPORARY';
  workMode: 'ONSITE' | 'HYBRID' | 'REMOTE';
  description: string;
  responsibilities: string[];
  requirements: string[];
  niceToHave: string[];
  salaryRange?: string | null;
  positions: number;
  deadline?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
  postedAt?: string | null;
  seo?: SeoMetadata | null;
  _count?: { applications: number };
  createdAt?: string;
}

export interface PageSection {
  id: string;
  key: string;
  type: string;
  heading?: string | null;
  body?: string | null;
  items?: unknown;
  order: number;
  isVisible: boolean;
}

export interface Page {
  id: string;
  slug: string;
  title: string;
  eyebrow?: string | null;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  body?: string | null;
  sections?: PageSection[];
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt?: string | null;
  seo?: SeoMetadata | null;
  updatedAt?: string;
}

export interface JobApplication {
  id: string;
  reference: string;
  careerId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  location?: string | null;
  portfolioUrl?: string | null;
  linkedinUrl?: string | null;
  coverLetter?: string | null;
  cvMediaId?: string | null;
  cvMedia?: Pick<MediaAsset, 'id' | 'originalName' | 'size' | 'mimeType'> | null;
  status: 'NEW' | 'SCREENING' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED' | 'WITHDRAWN';
  notes?: string | null;
  source?: string | null;
  career?: Pick<Career, 'id' | 'title' | 'slug' | 'department' | 'location'> | null;
  createdAt: string;
}

export interface EnquiryNote {
  id: string;
  body: string;
  author?: { id: string; firstName: string; lastName: string } | null;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  reference: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  serviceLabel?: string | null;
  service?: Pick<Service, 'id' | 'name' | 'slug'> | null;
  timeline?: string | null;
  message: string;
  consent: boolean;
  status: 'NEW' | 'IN_PROGRESS' | 'RESPONDED' | 'CLOSED' | 'SPAM';
  category?: string | null;
  notes?: EnquiryNote[];
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'INVITED';
  roleId: string;
  role?: { id: string; name: string } | null;
  roleName?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  permissions?: string[];
}

export interface Permission {
  id: string;
  key: string;
  group: string;
  description?: string | null;
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  permissions: Permission[];
  userCount?: number;
}

export interface Redirect {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: number;
  isActive: boolean;
  createdAt?: string;
}

export interface AuditLog {
  id: string;
  actorEmail?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  method?: string | null;
  path?: string | null;
  statusCode?: number | null;
  ipHash?: string | null;
  createdAt: string;
}

export interface DashboardData {
  content: { pages: number; services: number; projects: number; careers: number; media: number };
  inbox: {
    enquiriesNew: number;
    enquiriesTotal: number;
    applicationsNew: number;
    applicationsTotal: number;
  };
  audience: { subscribers: number; users: number };
  recentEnquiries: Enquiry[];
  recentApplications: JobApplication[];
  topPages: { path: string; views: number }[];
  trend: { date: string; enquiries: number; applications: number }[];
  services: Record<string, string>;
}

export interface AnalyticsData {
  rangeDays: number;
  totalViews: number;
  topPages: { path: string; views: number }[];
  referrers: { host: string; views: number }[];
  devices: { device: string; views: number }[];
  trend: { date: string; views: number }[];
}

export type SettingsMap = Record<string, unknown>;

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roleName: string;
  permissions: string[];
}

export const EMPLOYMENT_LABELS: Record<Career['employmentType'], string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  TEMPORARY: 'Temporary',
};

export const WORK_MODE_LABELS: Record<Career['workMode'], string> = {
  ONSITE: 'On-site',
  HYBRID: 'Hybrid',
  REMOTE: 'Remote',
};
