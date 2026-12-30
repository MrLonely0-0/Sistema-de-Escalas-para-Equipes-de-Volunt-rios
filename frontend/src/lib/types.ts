/* =========================================================
   Modelo de domínio — MEPB · Voluntários.
   ========================================================= */

export type ID = string;
export type Period = 'morning' | 'afternoon' | 'evening';
export type MemberStatus = 'active' | 'pending' | 'inactive';

export interface Department {
  id: ID;
  name: string;
  color: string;
  icon: string;
  description: string;
  leaderId: ID;
  leaderIds: ID[];
  active: boolean;
  createdAt: string;
}

export interface FunctionRole {
  id: ID;
  departmentId: ID;
  name: string;
  parentId?: ID | null;
  /** Descritivo da função: o que a pessoa precisa saber antes de servir */
  description: string;
  requirements: string[];
  color: string;
  active: boolean;
}

export interface Tag {
  id: ID;
  name: string;
  color: string;
  group: 'disponibilidade' | 'perfil' | 'logistica' | 'cuidado';
}

export interface TeamGroup {
  id: ID;
  name: string;
  departmentId: ID;
  memberIds: ID[];
  note: string;
}

export interface RoleSkill {
  roleId: ID;
  level: 1 | 2 | 3 | 4 | 5;
}

export interface MoodEntry {
  id: ID;
  date: string;
  score: 1 | 2 | 3 | 4 | 5;
  note?: string;
}

export interface Volunteer {
  id: ID;
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  city: string;
  avatarColor: string;
  photo?: string;
  status: MemberStatus;
  departmentIds: ID[];
  roles: RoleSkill[];
  tagIds: ID[];
  teamIds: ID[];
  /** Respostas do formulário de cadastro */
  baptized: boolean;
  memberSince: string;
  cellGroup: string;
  instruments: string[];
  notes: string;
  joinedAt: string;
  lgpdAcceptedAt?: string;
  termAcceptedAt?: string;
  availabilitySubmittedAt?: string;
  points: number;
  medals: string[];
  moodHistory: MoodEntry[];
  checkIns: number;
  absences: number;
  swapsCovered: number;
}

export interface Availability {
  id: ID;
  volunteerId: ID;
  month: string; // YYYY-MM
  /** Datas em que NÃO pode servir */
  blockedDates: string[];
  periods: Period[];
  submittedAt: string;
  note?: string;
}

export type EventStatus = 'draft' | 'published' | 'done' | 'cancelled';

export interface RunSheetItem {
  id: ID;
  time: string;
  title: string;
  minutes: number;
  owner?: string;
  departmentId?: ID;
}

export interface Song {
  id: ID;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  spotify?: string;
  deezer?: string;
  cifra?: string;
  lyrics?: string;
  duration?: string;
}

export interface EventTemplate {
  id: ID;
  name: string;
  departmentIds: ID[];
  slots: { roleId: ID; quantity: number }[];
  startTime: string;
  endTime: string;
  /** Dia da semana do template (0=domingo). null = evento especial */
  weekday?: number | null;
  recurrence?: string;
  notes: string;
}

export type SlotStatus = 'open' | 'assigned' | 'confirmed' | 'checked_in' | 'absent';

export interface EventSlot {
  id: ID;
  roleId: ID;
  departmentId: ID;
  volunteerId?: ID;
  status: SlotStatus;
  confirmedAt?: string;
  checkedInAt?: string;
}

export interface ScheduleEvent {
  id: ID;
  title: string;
  templateId?: ID;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  location: string;
  status: EventStatus;
  departmentIds: ID[];
  slots: EventSlot[];
  runSheet: RunSheetItem[];
  setlist: Song[];
  notes: string;
  isSpecial: boolean;
}

export interface SwapRequest {
  id: ID;
  eventId: ID;
  slotId: ID;
  requesterId: ID;
  roleId: ID;
  reason: string;
  status: 'open' | 'accepted' | 'approved' | 'declined' | 'expired';
  createdAt: string;
  candidates: ID[];
  acceptedBy?: ID;
  resolvedAt?: string;
}

export interface AppNotification {
  id: ID;
  title: string;
  body: string;
  at: string;
  read: boolean;
  kind: 'schedule' | 'swap' | 'approval' | 'care' | 'system';
}

export type FieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'select'
  | 'textarea'
  | 'checkbox'
  | 'date'
  | 'number';

export interface FormField {
  id: ID;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  help?: string;
}

export interface FormSubmission {
  id: ID;
  volunteerId: ID;
  submittedAt: string;
  answers: Record<string, string>;
}

export interface SignupForm {
  id: ID;
  title: string;
  subtitle: string;
  description: string;
  welcomeMessage: string;
  published: boolean;
  accent: string;
  fields: FormField[];
  submissions: FormSubmission[];
}

export interface TermDocument {
  id: ID;
  title: string;
  version: string;
  updatedAt: string;
  body: string;
  acceptedCount: number;
}

export interface ChurchSettings {
  name: string;
  city: string;
  timezone: string;
  /** Número oficial (com DDI+DDD) usado nos links e no envio pelo WhatsApp. */
  whatsappNumber: string;
  /** Assinatura adicionada ao final das mensagens. */
  whatsappSignature: string;
  /** link = wa.me (grátis, abre no app); cloud = WhatsApp Cloud API (envio automático). */
  whatsappMode: 'link' | 'cloud';
  whatsappEnabled: boolean;
  pushEnabled: boolean;
  reminderHours: number;
  availabilityWindowDays: number;
  autoScheduleBalance: number;
  requireApproval: boolean;
  checkinRadius: number;
  /** Envio automático pelo WhatsApp Web (QR Code) */
  autoRemind: boolean;
  /** Manda também no dia do culto, além do dia anterior */
  remindOnEventDay: boolean;
  /** Horário do envio automático (HH:MM, fuso da igreja) */
  remindTime: string;
}

/** Modelo de mensagem criado pela liderança na aba WhatsApp. */
export interface WhatsAppTemplate {
  id: ID;
  name: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface DB {
  version: number;
  users: UserAccount[];
  accessRequests: AccessRequest[];
  passwordResets: PasswordResetRequest[];
  departments: Department[];
  roles: FunctionRole[];
  tags: Tag[];
  teams: TeamGroup[];
  volunteers: Volunteer[];
  availability: Availability[];
  templates: EventTemplate[];
  events: ScheduleEvent[];
  swaps: SwapRequest[];
  notifications: AppNotification[];
  form: SignupForm;
  term: TermDocument;
  settings: ChurchSettings;
  songs: Song[];
  /** mensagens personalizadas da igreja (aba WhatsApp → Meus modelos) */
  whatsAppTemplates: WhatsAppTemplate[];
}

export type Role = 'admin' | 'leader' | 'volunteer';

export interface SessionUser {
  volunteerId: ID;
  role: Role;
  /** ADM Master: mesmos poderes do ADM, com acesso a papéis (master no banco) */
  isMaster?: boolean;
}

/* ---------------- Autenticação e acessos ---------------- */

/** Conta com acesso ao app (vinculada a um voluntário). */
export interface UserAccount {
  id: ID;
  volunteerId: ID;
  email: string;
  /** Senha em texto apenas para fins de demonstração local. */
  password: string;
  role: Role;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

/** Pedido de acesso enviado pela tela de login/cadastro. */
export interface AccessRequest {
  id: ID;
  name: string;
  email: string;
  phone: string;
  departmentId?: ID;
  message: string;
  status: AccessRequestStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: ID;
  /** Senha temporária gerada na aprovação. */
  tempPassword?: string;
}

/** Pedido de redefinição de senha ("esqueci minha senha"). */
export interface PasswordResetRequest {
  id: ID;
  email: string;
  token: string;
  status: 'pending' | 'done';
  requestedAt: string;
  resolvedAt?: string;
  tempPassword?: string;
}
