import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  Volunteer,
} from './types';
import { buildSeed } from './seed';
import { monthKey, monthDays, todayISO, uid, weekdayOf, periodOf, toISO, timeToMinutes } from './utils';

const DB_KEY = 'voluntar.db.v3';
const SESSION_KEY = 'voluntar.session.v1';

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
  logout: () => void;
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

const loadDB = (): DB => {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed && parsed.version === 3 && Array.isArray(parsed.volunteers)) return parsed;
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
    const raw = localStorage.getItem(SESSION_KEY);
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

  const logout = useCallback(() => setSession(null), []);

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
  const approveVolunteer: AppContextValue['approveVolunteer'] = (volunteerId, departmentIds, roleIds) => {
    update((draft) => {
      const vol = draft.volunteers.find((v) => v.id === volunteerId);
      if (!vol) return;
      vol.status = 'active';
      vol.departmentIds = departmentIds;
      vol.roles = roleIds.map((roleId) => ({ roleId, level: 3 }));
      vol.joinedAt = todayISO();
      if (!vol.termAcceptedAt) vol.termAcceptedAt = new Date().toISOString();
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
    logout,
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
