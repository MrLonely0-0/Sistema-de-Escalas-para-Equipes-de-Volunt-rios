import { DB, ID, ScheduleEvent, EventSlot, Volunteer } from './types';
import { canServe } from './store';
import { monthDays, monthKey, uid, weekdayOf, periodOf } from './utils';

export interface Candidate {
  volunteer: Volunteer;
  score: number;
  available: boolean;
  conflict: boolean;
  load: number;
  reasons: string[];
  recommended: boolean;
}

export interface GenerationStats {
  created: number;
  filled: number;
  open: number;
  conflictsAvoided: number;
  volunteersUsed: number;
  events: { id: ID; title: string; date: string; filled: number; total: number }[];
}

const monthEvents = (db: DB, month: string) => db.events.filter((e) => e.date.startsWith(month));

/** Carga (nº de escalas) de cada voluntário no mês */
export const loadOf = (db: DB, month: string) => {
  const counts: Record<ID, number> = {};
  monthEvents(db, month).forEach((evt) => {
    if (evt.status === 'cancelled') return;
    evt.slots.forEach((s) => {
      if (s.volunteerId) counts[s.volunteerId] = (counts[s.volunteerId] || 0) + 1;
    });
  });
  return counts;
};

/**
 * Ranqueia voluntários para uma vaga considerando:
 * aptidão técnica · disponibilidade declarada · conflito de horário ·
 * equilíbrio de carga · coesão de time fechado.
 */
export function rankCandidates(db: DB, event: ScheduleEvent, slot: EventSlot): Candidate[] {
  const load = loadOf(db, monthKey(event.date));
  const team = db.teams.find((t) => t.memberIds.some((id) => id === slot.volunteerId));
  const teammatesOnDate = new Set(
    event.slots.filter((s) => s.volunteerId).map((s) => s.volunteerId as ID),
  );

  return db.volunteers
    .filter((v) => v.status === 'active')
    .map((v) => {
      const skill = v.roles.find((r) => r.roleId === slot.roleId);
      const reasons: string[] = [];
      if (skill) reasons.push(`Apto: ${['', 'básico', 'em treino', 'apto', 'experiente', 'referência'][skill.level]}`);
      else reasons.push('Sem aptidão cadastrada para a função');

      const available = canServe(db, v.id, event.date, event.startTime);
      if (!available) reasons.push('Indisponível nesta data');

      const conflict = db.events.some(
        (e) =>
          e.id !== event.id &&
          e.date === event.date &&
          e.status !== 'cancelled' &&
          e.slots.some((s) => s.volunteerId === v.id),
      );
      if (conflict) reasons.push('Já escalado em outro ministério neste horário');

      const vLoad = load[v.id] || 0;
      if (vLoad >= 5) reasons.push('Carga alta no mês');

      const sameTeam = team ? team.memberIds.includes(v.id) : false;
      if (sameTeam && !teammatesOnDate.has(v.id)) reasons.push('Time fechado');

      const score =
        (skill?.level || 0) * 14 +
        (available ? 18 : -70) +
        (conflict ? -90 : 8) +
        (sameTeam ? 10 : 0) +
        Math.max(0, 8 - vLoad) * 2.4 +
        v.points / 900;

      return {
        volunteer: v,
        score: Math.round(score),
        available,
        conflict,
        load: vLoad,
        reasons,
        recommended: Boolean(skill) && available && !conflict,
      };
    })
    .sort((a, b) => b.score - a.score);
}

/** Motor de escala automática: preenche as vagas de um mês inteiro. */
export function generateSchedule(
  draft: DB,
  month: string,
  templateIds: ID[],
  options?: { fillExisting?: boolean },
): GenerationStats {
  const stats: GenerationStats = {
    created: 0,
    filled: 0,
    open: 0,
    conflictsAvoided: 0,
    volunteersUsed: 0,
    events: [],
  };
  const usedVolunteers = new Set<ID>();
  const balance = Math.max(0.2, Math.min(1, draft.settings.autoScheduleBalance / 100));

  const templates = draft.templates.filter(
    (t) => templateIds.includes(t.id) && typeof t.weekday === 'number',
  );

  if (!templates.length) return stats;

  templates.forEach((tpl) => {
    monthDays(month)
      .filter((d) => weekdayOf(d) === tpl.weekday)
      .forEach((date) => {
        let event = draft.events.find((e) => e.date === date && e.templateId === tpl.id);
        if (!event) {
          const dep = draft.departments[0];
          if (!dep) return;
          event = {
            id: uid('evt'),
            title: tpl.name,
            templateId: tpl.id,
            date,
            startTime: tpl.startTime,
            endTime: tpl.endTime,
            location: 'Templo principal',
            status: 'draft',
            departmentIds: tpl.departmentIds.length ? tpl.departmentIds : draft.departments.map((d) => d.id),
            slots: tpl.slots.flatMap(({ roleId, quantity }) => {
              const role = draft.roles.find((r) => r.id === roleId);
              return Array.from({ length: quantity }, () => ({
                id: uid('slot'),
                roleId,
                departmentId: role?.departmentId || dep.id,
                status: 'open' as EventSlot['status'],
              }));
            }),
            runSheet: [],
            setlist: [],
            notes: tpl.notes,
            isSpecial: false,
          };
          draft.events.push(event);
          stats.created += 1;
        }

        const dayAssignments = new Set<ID>();

        // ordena vagas por departamento e prioridade de função
        const slots = [...event.slots].sort((a, b) => {
          const depA = draft.departments.findIndex((d) => d.id === a.departmentId);
          const depB = draft.departments.findIndex((d) => d.id === b.departmentId);
          return depA - depB;
        });

        slots.forEach((slot) => {
          if (slot.volunteerId) {
            dayAssignments.add(slot.volunteerId);
            usedVolunteers.add(slot.volunteerId);
            return;
          }
          const candidates = rankCandidates(draft, event!, slot).filter((c) => c.recommended);
          if (!candidates.length) {
            stats.open += 1;
            return;
          }
          const scored = candidates
            .map((c) => {
              const conflictToday = dayAssignments.has(c.volunteer.id);
              const capped = c.load >= 5;
              if (conflictToday || capped) stats.conflictsAvoided += 1;
              return {
                ...c,
                finalScore:
                  c.score - (conflictToday ? 500 : 0) - (capped ? 260 : 0) - c.load * 6 * balance +
                  (dayAssignments.size > 0 ? 0 : 2),
              };
            })
            .sort((a, b) => b.finalScore - a.finalScore);

          const winner = scored[0];
          if (!winner) {
            stats.open += 1;
            return;
          }
          slot.volunteerId = winner.volunteer.id;
          slot.status = 'assigned';
          dayAssignments.add(winner.volunteer.id);
          usedVolunteers.add(winner.volunteer.id);
          stats.filled += 1;
        });

        const filled = event.slots.filter((s) => s.volunteerId).length;
        stats.events.push({
          id: event.id,
          title: event.title,
          date: event.date,
          filled,
          total: event.slots.length,
        });

      });
  });

  stats.open = stats.events.reduce((acc, e) => acc + (e.total - e.filled), 0);
  stats.volunteersUsed = usedVolunteers.size;
  void options;
  return stats;
}

/** Health check da escala de um mês */
export function scheduleHealth(db: DB, month: string) {
  const events = db.events.filter((e) => e.date.startsWith(month) && e.status !== 'cancelled');
  const slots = events.flatMap((e) => e.slots);
  const filled = slots.filter((s) => s.volunteerId).length;
  const covered = slots.filter((s) => s.status === 'confirmed' || s.status === 'checked_in').length;
  const load = loadOf(db, month);
  const loads = Object.entries(load).map(([id, n]) => ({ id, n }));
  const max = loads.sort((a, b) => b.n - a.n)[0];
  const overloaded = loads.filter((l) => l.n >= 5);
  const notUsed = db.volunteers.filter((v) => v.status === 'active' && !load[v.id]).length;
  return {
    events: events.length,
    slots: slots.length,
    filled,
    open: slots.length - filled,
    coverage: slots.length ? Math.round((filled / slots.length) * 100) : 0,
    confirmedCoverage: slots.length ? Math.round((covered / slots.length) * 100) : 0,
    maxLoad: max?.n || 0,
    maxLoadId: max?.id,
    overloaded,
    notUsed,
  };
}

export function suggestedSlotsFor(db: DB, event: ScheduleEvent) {
  return event.slots.filter((s) => !s.volunteerId).map((slot) => ({
    slot,
    candidates: rankCandidates(db, event, slot).filter((c) => c.recommended).slice(0, 3),
  }));
}

export const periodLabel = (time: string) => {
  const p = periodOf(time);
  return p === 'morning' ? 'Manhã' : p === 'afternoon' ? 'Tarde' : 'Noite';
};
