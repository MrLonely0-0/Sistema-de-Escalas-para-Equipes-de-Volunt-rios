import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessRequest,
  Availability,
  ChurchSettings,
  DB,
  EventSlot,
  FormField,
  FunctionRole,
  ID,
  Role,
  ScheduleEvent,
  SessionUser,
  SignupForm,
  SwapRequest,
  TeamGroup,
  TermDocument,
  UserAccount,
  Volunteer,
} from './types';
import { buildSeed } from './seed';
import { monthKey, monthDays, todayISO, uid, weekdayOf, periodOf, toISO, timeToMinutes } from './utils';

const DB_KEY = 'mepb.db.v4';
const SESSION_KEY = 'mepb.session.v1';
/** Chaves antigas — migradas automaticamente no primeiro acesso. */
const LEGACY_DB_KEYS = ['voluntar.db.v3'];
const LEGACY_SESSION_KEYS = ['voluntar.session.v1'];

export interface Toast {
  id: string;
  message: string;
  tone?: 'default' | 'success' | 'danger';
}

interface AppContextValue {
  db: DB;
  session: SessionUser | null;
  me: Volunteer | null;
  role: Role | null;
  toasts: Toast[];
  notify: (message: string, tone?: Toast['tone']) => void;
  login: (role: Role) => void;
  loginWithPassword: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
  /* acessos / conta */
  requestAccess: (
    payload: Omit<AccessRequest, 'id' | 'status' | 'createdAt' | 'decidedAt' | 'decidedBy'>,
  ) => { ok: boolean; error?: string };
  requestPasswordReset: (email: string) => { ok: boolean; error?: string; token?: string };
  decideAccessRequest: (id: ID, action: 'approve' | 'reject', role?: Role) => void;
  resolvePasswordReset: (id: ID) => void;
  changePassword: (current: string, next: string) => { ok: boolean; error?: string };
  update: (recipe: (db: DB) => void) => void;
  resetDemo: () => void;
  /* eventos */
  assign: (eventId: ID, slotId: ID, volunteerId: ID) => void;
  clearSlot: (eventId: ID, slotId: ID) => void;
  setSlotStatus: (eventId: ID, slotId: ID, status: EventSlot['status']) => void;
  publishEvent: (eventId: ID) => void;
  updateEvent: (eventId: ID, patch: Partial<ScheduleEvent>) => void;
  addEvent: (event: Omit<ScheduleEvent, 'id' | 'slots'> & { slots?: EventSlot[] }) => ID;
  duplicateEvent: (eventId: ID) => void;
  deleteEvent: (eventId: ID) => void;
  /* voluntários */
  approveVolunteer: (volunteerId: ID, departmentIds: ID[], roleIds: ID[]) => void;
  /** Cadastra uma pessoa e já cria a conta de acesso; devolve a senha temporária. */
  createVolunteer: (
    volunteer: Omit<Volunteer, 'id'>,
    role?: Role,
  ) => { id: ID; email: string; tempPassword: string };
  rejectVolunteer: (volunteerId: ID) => void;
  updateVolunteer: (volunteerId: ID, patch: Partial<Volunteer>) => void;
  toggleTag: (volunteerId: ID, tagId: ID) => void;
  setAvailability: (volunteerId: ID, month: string, blockedDates: string[], periods: Availability['periods'], note?: string) => void;
  addMood: (volunteerId: ID, score: 1 | 2 | 3 | 4 | 5, note?: string) => void;
  /* trocas */
  requestSwap: (eventId: ID, slotId: ID, reason: string) => void;
  resolveSwap: (swapId: ID, action: 'accept' | 'approve' | 'decline', by?: ID) => void;
  /* estrutura */
  saveDepartment: (dep: DB['departments'][number]) => void;
  deleteDepartment: (id: ID) => void;
  saveRole: (role: FunctionRole) => void;
  deleteRole: (id: ID) => void;
  saveTeam: (team: TeamGroup) => void;
  deleteTeam: (id: ID) => void;
  saveTemplate: (tpl: DB['templates'][number]) => void;
  deleteTemplate: (id: ID) => void;
  saveTag: (tag: DB['tags'][number]) => void;
  deleteTag: (id: ID) => void;
  saveForm: (form: SignupForm) => void;
  saveTerm: (term: TermDocument) => void;
  saveSettings: (settings: ChurchSettings) => void;
  submitPublicForm: (answers: Record<string, string>) => ID;
  addFormField: (field: FormField) => void;
  updateFormField: (fieldId: ID, patch: Partial<FormField>) => void;
  removeFormField: (fieldId: ID) => void;
  markNotificationsRead: () => void;
  setSetlist: (eventId: ID, songIds: ID[]) => void;
  setRunSheet: (eventId: ID, runSheet: ScheduleEvent['runSheet']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

/** Garante que um DB vindo de versões antigas tenha todas as coleções novas. */
const completeDB = (parsed: DB): DB => {
  const seed = buildSeed();
  return {
    ...parsed,
    version: 4,
    users: parsed.users || seed.users,
    accessRequests: parsed.accessRequests || [],
    passwordResets: parsed.passwordResets || [],
    settings: {
      ...seed.settings,
      ...parsed.settings,
      whatsappNumber: parsed.settings?.whatsappNumber ?? '',
      whatsappSignature: parsed.settings?.whatsappSignature ?? seed.settings.whatsappSignature,
      whatsappMode: parsed.settings?.whatsappMode ?? 'link',
    },
  };
};

const loadDB = (): DB => {
  try {
    const raw = localStorage.getItem(DB_KEY) || LEGACY_DB_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed && Array.isArray(parsed.volunteers)) return completeDB(parsed);
    }
  } catch {
    /* ignora */
  }
  const seeded = buildSeed();
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(seeded));
  } catch {
    /* ignora */
  }
  return seeded;
};

const loadSession = (): SessionUser | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || LEGACY_SESSION_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    if (raw) return JSON.parse(raw) as SessionUser;
  } catch {
    /* ignora */
  }
  return null;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<DB>(() => loadDB());
  const [session, setSession] = useState<SessionUser | null>(() => loadSession());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const dbRef = useRef(db);
  dbRef.current = db;

  /** Grava imediatamente ao sair/ocultar a página (evita perder alterações). */
  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(dbRef.current));
      } catch {
        /* quota */
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(db));
      } catch {
        /* quota */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [db]);

  useEffect(() => {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }, [session]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_KEY && e.newValue) {
        try {
          setDb(JSON.parse(e.newValue));
        } catch {
          /* ignora */
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const notify = useCallback((message: string, tone: Toast['tone'] = 'default') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    timers.current[id] = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      delete timers.current[id];
    }, 3200);
  }, []);

  const update = useCallback((recipe: (draft: DB) => void) => {
    setDb((prev) => {
      const draft: DB = JSON.parse(JSON.stringify(prev));
      recipe(draft);
      return draft;
    });
  }, []);

  const login = useCallback((role: Role) => {
    const map: Record<Role, ID> = {
      admin: 'vol_1',
      leader: 'vol_13',
      volunteer: 'vol_5',
    };
    setSession({ role, volunteerId: map[role] });
    notify(
      role === 'admin'
        ? 'Bem-vinda de volta, Ana!'
        : role === 'leader'
          ? 'Entrando como líder de Recepção'
          : 'Entrando como voluntária',
      'success',
    );
  }, [notify]);

  const loginWithPassword = useCallback<AppContextValue['loginWithPassword']>(
    (email, password) => {
      const clean = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email.toLowerCase() === clean && u.password === password && u.active);
      if (!user) {
        const exists = db.users.some((u) => u.email.toLowerCase() === clean);
        return {
          ok: false,
          error: exists ? 'Senha incorreta. Tente novamente ou redefina sua senha.' : 'E-mail não cadastrado. Peça acesso à liderança.',
        };
      }
      setSession({ role: user.role, volunteerId: user.volunteerId });
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, lastLoginAt: new Date().toISOString() } : u)),
      }));
      const person = db.volunteers.find((v) => v.id === user.volunteerId);
      notify(`Bem-vindo(a), ${person?.name.split(' ')[0] || 'voluntário(a)'}!`, 'success');
      return { ok: true };
    },
    [db.users, db.volunteers, notify],
  );

  const logout = useCallback(() => setSession(null), []);

  const requestAccess = useCallback<AppContextValue['requestAccess']>(
    (payload) => {
      const email = payload.email.trim().toLowerCase();
      if (!payload.name.trim() || !email || !payload.phone.trim()) {
        return { ok: false, error: 'Preencha nome, e-mail e WhatsApp.' };
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'E-mail inválido.' };
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, error: 'Já existe uma conta com este e-mail. Use "Esqueci minha senha".' };
      }
      if (db.accessRequests.some((r) => r.email.toLowerCase() === email && r.status === 'pending')) {
        return { ok: false, error: 'Você já tem uma solicitação em análise.' };
      }
      update((draft) => {
        draft.accessRequests.unshift({
          ...payload,
          email,
          id: uid('acc'),
          status: 'pending',
          createdAt: new Date().toISOString(),
        });
        draft.notifications.unshift({
          id: uid('ntf'),
          title: 'Nova solicitação de acesso',
          body: `${payload.name} pediu acesso ao app (${payload.phone}).`,
          at: new Date().toISOString(),
          read: false,
          kind: 'approval',
        });
      });
      return { ok: true };
    },
    [db.users, db.accessRequests, update],
  );

  const requestPasswordReset = useCallback<AppContextValue['requestPasswordReset']>(
    (email) => {
      const clean = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email.toLowerCase() === clean);
      if (!user) return { ok: false, error: 'Não encontramos uma conta com este e-mail.' };
      if (db.passwordResets.some((r) => r.email.toLowerCase() === clean && r.status === 'pending')) {
        return { ok: false, error: 'Já existe um pedido de redefinição em aberto. Fale com a liderança.' };
      }
      const token = `RST-${Math.floor(1000 + Math.random() * 9000)}`;
      update((draft) => {
        draft.passwordResets.unshift({
          id: uid('rst'),
          email: clean,
          token,
          status: 'pending',
          requestedAt: new Date().toISOString(),
        });
        draft.notifications.unshift({
          id: uid('ntf'),
          title: 'Pedido de redefinição de senha',
          body: `${clean} solicitou redefinição de senha (protocolo ${token}).`,
          at: new Date().toISOString(),
          read: false,
          kind: 'system',
        });
      });
      return { ok: true, token };
    },
    [db.users, db.passwordResets, update],
  );

  const decideAccessRequest = useCallback<AppContextValue['decideAccessRequest']>(
    (id, action, role = 'volunteer') => {
      let created = '';
      update((draft) => {
        const req = draft.accessRequests.find((r) => r.id === id);
        if (!req || req.status !== 'pending') return;
        req.status = action === 'approve' ? 'approved' : 'rejected';
        req.decidedAt = new Date().toISOString();
        req.decidedBy = session?.volunteerId;
        if (action === 'approve') {
          const tempPassword = req.tempPassword || `mepb${Math.floor(1000 + Math.random() * 9000)}`;
          req.tempPassword = tempPassword;
          const volunteerId = uid('vol');
          const colors = ['#349194', '#0A4E50', '#4F8C88', '#6C2027', '#8A7550', '#2F7D5B'];
          draft.volunteers.unshift({
            id: volunteerId,
            name: req.name,
            email: req.email,
            phone: req.phone,
            birthDate: '',
            city: draft.settings.city || '',
            avatarColor: colors[draft.volunteers.length % colors.length],
            status: 'active',
            departmentIds: req.departmentId ? [req.departmentId] : [],
            roles: [],
            tagIds: [],
            teamIds: [],
            baptized: false,
            memberSince: '',
            cellGroup: '',
            instruments: [],
            notes: req.message,
            joinedAt: new Date().toISOString(),
            points: 0,
            medals: [],
            moodHistory: [],
            checkIns: 0,
            absences: 0,
            swapsCovered: 0,
          } as Volunteer);
          draft.users.unshift({
            id: uid('usr'),
            volunteerId,
            email: req.email,
            password: tempPassword,
            role,
            active: true,
            createdAt: new Date().toISOString(),
          } as UserAccount);
          created = tempPassword;
        }
      });
      notify(
        action === 'approve' ? `Acesso liberado. Senha temporária: ${created}` : 'Solicitação recusada',
        action === 'approve' ? 'success' : 'default',
      );
    },
    [update, notify, session],
  );

  const resolvePasswordReset = useCallback<AppContextValue['resolvePasswordReset']>(
    (id) => {
      let temp = '';
      update((draft) => {
        const req = draft.passwordResets.find((r) => r.id === id);
        if (!req || req.status === 'done') return;
        const user = draft.users.find((u) => u.email.toLowerCase() === req.email.toLowerCase());
        temp = `mepb${Math.floor(1000 + Math.random() * 9000)}`;
        if (user) user.password = temp;
        req.status = 'done';
        req.resolvedAt = new Date().toISOString();
        req.tempPassword = temp;
      });
      notify(temp ? `Senha redefinida. Temporária: ${temp}` : 'Pedido já resolvido', 'success');
    },
    [update, notify],
  );

  const changePassword = useCallback<AppContextValue['changePassword']>(
    (current, next) => {
      if (!session) return { ok: false, error: 'Sessão expirada.' };
      const user = db.users.find((u) => u.volunteerId === session.volunteerId);
      if (!user) return { ok: false, error: 'Conta não encontrada.' };
      if (user.password !== current) return { ok: false, error: 'Senha atual incorreta.' };
      if (next.length < 6) return { ok: false, error: 'A nova senha precisa de pelo menos 6 caracteres.' };
      update((draft) => {
        const target = draft.users.find((u) => u.id === user.id);
        if (target) target.password = next;
      });
      notify('Senha alterada com sucesso', 'success');
      return { ok: true };
    },
    [session, db.users, update, notify],
  );

  const resetDemo = useCallback(() => {
    localStorage.removeItem(DB_KEY);
    const seeded = buildSeed();
    setDb(seeded);
    notify('Dados de demonstração restaurados', 'success');
  }, [notify]);

  const me = useMemo(
    () => (session ? db.volunteers.find((v) => v.id === session.volunteerId) || null : null),
    [db.volunteers, session],
  );

  const pushNotification = (draft: DB, n: { title: string; body: string; kind: DB['notifications'][number]['kind'] }) => {
    draft.notifications.unshift({
      id: uid('ntf'),
      title: n.title,
      body: n.body,
      at: new Date().toISOString(),
      read: false,
      kind: n.kind,
    });
  };

  /* ---------- eventos ---------- */
  const findSlot = (draft: DB, eventId: ID, slotId: ID) => {
    const evt = draft.events.find((e) => e.id === eventId);
    return { evt, slot: evt?.slots.find((s) => s.id === slotId) };
  };

  const assign: AppContextValue['assign'] = (eventId, slotId, volunteerId) => {
    update((draft) => {
      const { evt, slot } = findSlot(draft, eventId, slotId);
      if (!evt || !slot) return;
      // remove qualquer outra vaga da mesma pessoa nesse evento (conflito de horário)
      evt.slots.forEach((s) => {
        if (s.id !== slotId && s.volunteerId === volunteerId) {
          s.volunteerId = undefined;
          s.status = 'open';
          s.confirmedAt = undefined;
          s.checkedInAt = undefined;
        }
      });
      slot.volunteerId = volunteerId;
      slot.status = evt.status === 'published' ? 'assigned' : 'assigned';
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      pushNotification(draft, {
        title: 'Nova escala publicada para você',
        body: `${vol?.name} entrou na escala de ${evt.title} (${evt.date.split('-').reverse().join('/')}).`,
        kind: 'schedule',
      });
    });
    notify('Voluntário escalado', 'success');
  };

  const clearSlot: AppContextValue['clearSlot'] = (eventId, slotId) => {
    update((draft) => {
      const { slot } = findSlot(draft, eventId, slotId);
      if (!slot) return;
      slot.volunteerId = undefined;
      slot.status = 'open';
      slot.confirmedAt = undefined;
      slot.checkedInAt = undefined;
    });
    notify('Vaga liberada');
  };

  const setSlotStatus: AppContextValue['setSlotStatus'] = (eventId, slotId, status) => {
    update((draft) => {
      const { slot } = findSlot(draft, eventId, slotId);
      if (!slot) return;
      slot.status = status;
      if (status === 'confirmed') slot.confirmedAt = new Date().toISOString();
      if (status === 'checked_in') {
        slot.checkedInAt = new Date().toISOString();
        const vol = draft.volunteers.find((v) => v.id === slot.volunteerId);
        if (vol) {
          vol.checkIns += 1;
          vol.points += 10;
        }
      }
    });
    if (status === 'checked_in') notify('Check-in confirmado! +10 pontos', 'success');
    else notify('Status atualizado', 'success');
  };

  const publishEvent: AppContextValue['publishEvent'] = (eventId) => {
    update((draft) => {
      const evt = draft.events.find((e) => e.id === eventId);
      if (!evt) return;
      evt.status = 'published';
      evt.slots.forEach((s) => {
        if (s.volunteerId) s.status = s.status === 'open' ? 'assigned' : s.status;
      });
      pushNotification(draft, {
        title: 'Escala publicada',
        body: `${evt.title} foi publicada. Todos os escalados receberam no WhatsApp e no app.`,
        kind: 'schedule',
      });
    });
    notify('Escala publicada e notificada no WhatsApp', 'success');
  };

  const updateEvent: AppContextValue['updateEvent'] = (eventId, patch) => {
    update((draft) => {
      const evt = draft.events.find((e) => e.id === eventId);
      if (evt) Object.assign(evt, patch);
    });
  };

  const addEvent: AppContextValue['addEvent'] = (event) => {
    const id = uid('evt');
    update((draft) => {
      draft.events.push({
        id,
        slots: [],
        runSheet: [],
        setlist: [],
        departmentIds: [],
        notes: '',
        isSpecial: false,
        ...event,
      } as ScheduleEvent);
    });
    notify('Evento criado', 'success');
    return id;
  };

  const duplicateEvent: AppContextValue['duplicateEvent'] = (eventId) => {
    update((draft) => {
      const evt = draft.events.find((e) => e.id === eventId);
      if (!evt) return;
      const copy: ScheduleEvent = JSON.parse(JSON.stringify(evt));
      copy.id = uid('evt');
      copy.title = `${evt.title} (cópia)`;
      copy.status = 'draft';
      copy.slots = evt.slots.map((s) => ({ ...s, id: uid('slot'), checkedInAt: undefined, confirmedAt: undefined }));
      copy.date = toISO(new Date(new Date(evt.date).getTime() + 7 * 86400000));
      draft.events.push(copy);
    });
    notify('Evento duplicado', 'success');
  };

  const deleteEvent: AppContextValue['deleteEvent'] = (eventId) => {
    update((draft) => {
      draft.events = draft.events.filter((e) => e.id !== eventId);
    });
    notify('Evento removido');
  };

  /* ---------- voluntários ---------- */
  /** Cria a conta de login de um voluntário caso ainda não exista. */
  const ensureAccount = (draft: DB, vol: Volunteer, role: Role = 'volunteer'): string | null => {
    if (!vol.email) return null;
    if (draft.users.some((u) => u.volunteerId === vol.id || u.email.toLowerCase() === vol.email.toLowerCase())) return null;
    const tempPassword = `mepb${Math.floor(1000 + Math.random() * 9000)}`;
    draft.users.push({
      id: uid('usr'),
      volunteerId: vol.id,
      email: vol.email,
      password: tempPassword,
      role,
      active: true,
      createdAt: new Date().toISOString(),
    });
    return tempPassword;
  };

  const createVolunteer: AppContextValue['createVolunteer'] = (volunteer, role = 'volunteer') => {
    const id = uid('vol');
    const tempPassword = `mepb${Math.floor(1000 + Math.random() * 9000)}`;
    const person: Volunteer = { ...volunteer, id };
    update((draft) => {
      draft.volunteers.push(person);
      ensureAccount(draft, person, role);
      const created = draft.users.find((u) => u.volunteerId === id);
      if (created) created.password = tempPassword;
      pushNotification(draft, {
        title: 'Novo voluntário cadastrado',
        body: `${person.name} foi cadastrado pela liderança e já pode acessar o app.`,
        kind: 'approval',
      });
    });
    return { id, email: person.email, tempPassword };
  };

  const approveVolunteer: AppContextValue['approveVolunteer'] = (volunteerId, departmentIds, roleIds) => {
    update((draft) => {
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (!vol) return;
      vol.status = 'active';
      vol.departmentIds = departmentIds;
      vol.roles = roleIds.map((roleId) => ({ roleId, level: 3 }));
      vol.joinedAt = todayISO();
      if (!vol.termAcceptedAt) vol.termAcceptedAt = new Date().toISOString();
      ensureAccount(draft, vol);
      pushNotification(draft, {
        title: 'Novo voluntário aprovado',
        body: `${vol.name} agora faz parte da equipe.`,
        kind: 'approval',
      });
    });
    notify('Voluntário aprovado e liberado para as funções', 'success');
  };

  const rejectVolunteer: AppContextValue['rejectVolunteer'] = (volunteerId) => {
    update((draft) => {
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (vol) vol.status = 'inactive';
    });
    notify('Cadastro arquivado');
  };

  const updateVolunteer: AppContextValue['updateVolunteer'] = (volunteerId, patch) => {
    update((draft) => {
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (vol) Object.assign(vol, patch);
    });
    notify('Dados atualizados', 'success');
  };

  const toggleTag: AppContextValue['toggleTag'] = (volunteerId, tagId) => {
    update((draft) => {
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (!vol) return;
      vol.tagIds = vol.tagIds.includes(tagId) ? vol.tagIds.filter((t) => t !== tagId) : [...vol.tagIds, tagId];
    });
  };

  const setAvailability: AppContextValue['setAvailability'] = (volunteerId, month, blockedDates, periods, note) => {
    update((draft) => {
      const existing = draft.availability.find((a) => a.volunteerId === volunteerId && a.month === month);
      if (existing) {
        existing.blockedDates = blockedDates;
        existing.periods = periods;
        existing.submittedAt = new Date().toISOString();
        existing.note = note;
      } else {
        draft.availability.push({
          id: uid('av'),
          volunteerId,
          month,
          blockedDates,
          periods,
          submittedAt: new Date().toISOString(),
          note,
        });
      }
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (vol) {
        vol.availabilitySubmittedAt = new Date().toISOString();
        vol.points += 15;
      }
    });
    notify('Disponibilidade enviada. +15 pontos!', 'success');
  };

  const addMood: AppContextValue['addMood'] = (volunteerId, score, note) => {
    update((draft) => {
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (!vol) return;
      vol.moodHistory.push({ id: uid('mood'), date: todayISO(), score, note });
      if (score <= 2) {
        pushNotification(draft, {
          title: 'Alerta de cuidado pastoral',
          body: `${vol.name} registrou como se sente: ${score}/5. Vale um contato esta semana.`,
          kind: 'care',
        });
      }
    });
    notify('Obrigado por compartilhar como você está 💜', 'success');
  };

  /* ---------- trocas ---------- */
  const requestSwap: AppContextValue['requestSwap'] = (eventId, slotId, reason) => {
    update((draft) => {
      const { evt, slot } = findSlot(draft, eventId, slotId);
      if (!evt || !slot || !slot.volunteerId) return;
      const candidates = draft.volunteers
        .filter(
          (v) =>
            v.status === 'active' &&
            v.id !== slot.volunteerId &&
            v.roles.some((r) => r.roleId === slot.roleId) &&
            !evt.slots.some((s) => s.volunteerId === v.id) &&
            !(draft.availability.find((a) => a.volunteerId === v.id && a.month === monthKey(evt.date))?.blockedDates.includes(evt.date)),
        )
        .map((v) => v.id);
      draft.swaps.unshift({
        id: uid('swap'),
        eventId,
        slotId,
        requesterId: slot.volunteerId,
        roleId: slot.roleId,
        reason,
        status: 'open',
        createdAt: new Date().toISOString(),
        candidates,
      });
      pushNotification(draft, {
        title: 'Nova solicitação de troca',
        body: `${draft.volunteers.find((v) => v.id === slot.volunteerId)?.name} solicitou troca em ${evt.title}.`,
        kind: 'swap',
      });
    });
    notify('Pedido de troca enviado aos voluntários compatíveis', 'success');
  };

  const resolveSwap: AppContextValue['resolveSwap'] = (swapId, action, by) => {
    update((draft) => {
      const swap = draft.swaps.find((s) => s.id === swapId);
      if (!swap) return;
      const evt = draft.events.find((e) => e.id === swap.eventId);
      const slot = evt?.slots.find((s) => s.id === swap.slotId);
      if (action === 'accept') {
        swap.status = 'accepted';
        swap.acceptedBy = by || swap.candidates[0];
        swap.resolvedAt = new Date().toISOString();
      }
      if (action === 'decline') {
        swap.status = 'declined';
        swap.resolvedAt = new Date().toISOString();
      }
      if (action === 'approve') {
        swap.status = 'approved';
        swap.resolvedAt = new Date().toISOString();
        if (slot && swap.acceptedBy) {
          slot.volunteerId = swap.acceptedBy;
          slot.status = 'assigned';
          slot.checkedInAt = undefined;
          slot.confirmedAt = undefined;
          const cover = draft.volunteers.find((v) => v.id === swap.acceptedBy);
          if (cover) {
            cover.swapsCovered += 1;
            cover.points += 40;
          }
          pushNotification(draft, {
            title: 'Troca confirmada',
            body: `${cover?.name} assumiu a vaga e o líder foi avisado.`,
            kind: 'swap',
          });
        }
      }
    });
    notify(
      action === 'accept' ? 'Você aceitou cobrir a vaga' : action === 'approve' ? 'Troca aprovada e escala atualizada' : 'Troca recusada',
      'success',
    );
  };

  /* ---------- estrutura ---------- */
  const saveDepartment: AppContextValue['saveDepartment'] = (dep) => {
    update((draft) => {
      const idx = draft.departments.findIndex((d) => d.id === dep.id);
      if (idx >= 0) draft.departments[idx] = dep;
      else draft.departments.push(dep);
    });
    notify('Departamento salvo', 'success');
  };
  const deleteDepartment: AppContextValue['deleteDepartment'] = (id) => {
    update((draft) => {
      draft.departments = draft.departments.filter((d) => d.id !== id);
      draft.roles = draft.roles.filter((r) => r.departmentId !== id);
      draft.volunteers.forEach((v) => {
        v.departmentIds = v.departmentIds.filter((d) => d !== id);
      });
    });
    notify('Departamento removido');
  };
  const saveRole: AppContextValue['saveRole'] = (role) => {
    update((draft) => {
      const idx = draft.roles.findIndex((r) => r.id === role.id);
      if (idx >= 0) draft.roles[idx] = role;
      else draft.roles.push(role);
    });
    notify('Função salva', 'success');
  };
  const deleteRole: AppContextValue['deleteRole'] = (id) => {
    update((draft) => {
      draft.roles = draft.roles.filter((r) => r.id !== id);
      draft.volunteers.forEach((v) => {
        v.roles = v.roles.filter((r) => r.roleId !== id);
      });
    });
    notify('Função removida');
  };
  const saveTeam: AppContextValue['saveTeam'] = (team) => {
    update((draft) => {
      const idx = draft.teams.findIndex((t) => t.id === team.id);
      if (idx >= 0) draft.teams[idx] = team;
      else draft.teams.push(team);
      draft.volunteers.forEach((v) => {
        const inTeam = team.memberIds.includes(v.id);
        if (inTeam && !v.teamIds.includes(team.id)) v.teamIds.push(team.id);
        if (!inTeam) v.teamIds = v.teamIds.filter((t) => t !== team.id);
      });
    });
    notify('Time salvo', 'success');
  };
  const deleteTeam: AppContextValue['deleteTeam'] = (id) => {
    update((draft) => {
      draft.teams = draft.teams.filter((t) => t.id !== id);
      draft.volunteers.forEach((v) => {
        v.teamIds = v.teamIds.filter((t) => t !== id);
      });
    });
    notify('Time removido');
  };
  const saveTemplate: AppContextValue['saveTemplate'] = (tpl) => {
    update((draft) => {
      const idx = draft.templates.findIndex((t) => t.id === tpl.id);
      if (idx >= 0) draft.templates[idx] = tpl;
      else draft.templates.push(tpl);
    });
    notify('Template salvo', 'success');
  };
  const deleteTemplate: AppContextValue['deleteTemplate'] = (id) => {
    update((draft) => {
      draft.templates = draft.templates.filter((t) => t.id !== id);
    });
    notify('Template removido');
  };
  const saveTag: AppContextValue['saveTag'] = (tag) => {
    update((draft) => {
      const idx = draft.tags.findIndex((t) => t.id === tag.id);
      if (idx >= 0) draft.tags[idx] = tag;
      else draft.tags.push(tag);
    });
    notify('Tag salva', 'success');
  };
  const deleteTag: AppContextValue['deleteTag'] = (id) => {
    update((draft) => {
      draft.tags = draft.tags.filter((t) => t.id !== id);
      draft.volunteers.forEach((v) => {
        v.tagIds = v.tagIds.filter((t) => t !== id);
      });
    });
    notify('Tag removida');
  };
  const saveForm: AppContextValue['saveForm'] = (form) => {
    update((draft) => {
      draft.form = form;
    });
    notify('Formulário atualizado', 'success');
  };
  const saveTerm: AppContextValue['saveTerm'] = (term) => {
    update((draft) => {
      draft.term = term;
    });
    notify('Termo atualizado', 'success');
  };
  const saveSettings: AppContextValue['saveSettings'] = (settings) => {
    update((draft) => {
      draft.settings = settings;
    });
    notify('Configurações salvas', 'success');
  };
  const addFormField: AppContextValue['addFormField'] = (field) => {
    update((draft) => {
      draft.form.fields.push(field);
    });
    notify('Campo adicionado', 'success');
  };
  const updateFormField: AppContextValue['updateFormField'] = (fieldId, patch) => {
    update((draft) => {
      const f = draft.form.fields.find((x) => x.id === fieldId);
      if (f) Object.assign(f, patch);
    });
  };
  const removeFormField: AppContextValue['removeFormField'] = (fieldId) => {
    update((draft) => {
      draft.form.fields = draft.form.fields.filter((f) => f.id !== fieldId);
    });
    notify('Campo removido');
  };

  const submitPublicForm: AppContextValue['submitPublicForm'] = (answers) => {
    const id = uid('vol');
    const depName = answers.f_dep;
    const departmentId = db.departments.find((d) => d.name === depName)?.id || db.departments[0].id;
    const firstRole = db.roles.find((r) => r.departmentId === departmentId)?.id;
    update((draft) => {
      const vol: Volunteer = {
        id,
        name: answers.f_name || 'Novo voluntário',
        email: answers.f_email || '',
        phone: answers.f_phone || '',
        birthDate: answers.f_birth || '',
        city: 'Recife',
        avatarColor: '#0A4E50',
        status: 'pending',
        departmentIds: [departmentId],
        roles: firstRole ? [{ roleId: firstRole, level: 3 }] : [],
        tagIds: [],
        teamIds: [],
        baptized: (answers.f_baptized || '').startsWith('Sim'),
        memberSince: '',
        cellGroup: answers.f_cell || '',
        instruments: [],
        notes: answers.f_skill || '',
        joinedAt: todayISO(),
        points: 0,
        medals: [],
        moodHistory: [],
        checkIns: 0,
        absences: 0,
        swapsCovered: 0,
        lgpdAcceptedAt: answers.f_consent ? new Date().toISOString() : undefined,
      };
      draft.volunteers.unshift(vol);
      draft.form.submissions.unshift({
        id: uid('sub'),
        volunteerId: id,
        submittedAt: new Date().toISOString(),
        answers,
      });
      pushNotification(draft, {
        title: 'Novo cadastro recebido',
        body: `${vol.name} preencheu o formulário e aguarda triagem.`,
        kind: 'approval',
      });
    });
    return id;
  };

  const markNotificationsRead = () => {
    update((draft) => {
      draft.notifications.forEach((n) => {
        n.read = true;
      });
    });
  };

  const setSetlist: AppContextValue['setSetlist'] = (eventId, songIds) => {
    update((draft) => {
      const evt = draft.events.find((e) => e.id === eventId);
      if (!evt) return;
      evt.setlist = songIds
        .map((id) => draft.songs.find((s) => s.id === id))
        .filter(Boolean) as ScheduleEvent['setlist'];
    });
    notify('Repertório atualizado', 'success');
  };

  const setRunSheet: AppContextValue['setRunSheet'] = (eventId, runSheet) => {
    update((draft) => {
      const evt = draft.events.find((e) => e.id === eventId);
      if (evt) evt.runSheet = runSheet;
    });
  };

  const value: AppContextValue = {
    db,
    session,
    me,
    role: session?.role ?? null,
    toasts,
    notify,
    login,
    loginWithPassword,
    logout,
    requestAccess,
    requestPasswordReset,
    decideAccessRequest,
    resolvePasswordReset,
    changePassword,
    update,
    resetDemo,
    assign,
    clearSlot,
    setSlotStatus,
    publishEvent,
    updateEvent,
    addEvent,
    duplicateEvent,
    deleteEvent,
    approveVolunteer,
    createVolunteer,
    rejectVolunteer,
    updateVolunteer,
    toggleTag,
    setAvailability,
    addMood,
    requestSwap,
    resolveSwap,
    saveDepartment,
    deleteDepartment,
    saveRole,
    deleteRole,
    saveTeam,
    deleteTeam,
    saveTemplate,
    deleteTemplate,
    saveTag,
    deleteTag,
    saveForm,
    saveTerm,
    saveSettings,
    submitPublicForm,
    addFormField,
    updateFormField,
    removeFormField,
    markNotificationsRead,
    setSetlist,
    setRunSheet,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
};

/* ---------- seletores utilitários ---------- */
export const useLookups = () => {
  const { db } = useApp();
  return useMemo(
    () => ({
      dep: (id?: ID) => db.departments.find((d) => d.id === id),
      role: (id?: ID) => db.roles.find((r) => r.id === id),
      vol: (id?: ID) => db.volunteers.find((v) => v.id === id),
      tag: (id: ID) => db.tags.find((t) => t.id === id),
      rolesOf: (depId: ID) => db.roles.filter((r) => r.departmentId === depId),
      volunteersOf: (depId: ID) => db.volunteers.filter((v) => v.departmentIds.includes(depId) && v.status === 'active'),
      depColor: (id?: ID) => db.departments.find((d) => d.id === id)?.color || '#0A4E50',
    }),
    [db],
  );
};

/** Disponibilidade: retorna se o voluntário pode servir na data/horário */
export const canServe = (db: DB, volunteerId: ID, date: string, time: string) => {
  const av = db.availability.find((a) => a.volunteerId === volunteerId && a.month === monthKey(date));
  if (!av) return true;
  if (av.blockedDates.includes(date)) return false;
  return av.periods.includes(periodOf(time));
};

export { timeToMinutes, weekdayOf, monthDays };
