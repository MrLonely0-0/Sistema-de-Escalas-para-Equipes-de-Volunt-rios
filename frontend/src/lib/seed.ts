import {
  DB,
  Department,
  EventSlot,
  FunctionRole,
  ScheduleEvent,
  Song,
  Tag,
  TeamGroup,
  Volunteer,
  Availability,
  EventTemplate,
  SwapRequest,
} from './types';
import {
  addDays,
  monthDays,
  monthKey,
  todayISO,
  weekdayOf,
  toISO,
  minutesToTime,
  timeToMinutes,
  periodOf,
} from './utils';

/* ---------- gerador determinístico ---------- */
const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const AVATAR = ['#0A4E50', '#349194', '#51181E', '#2F6E68', '#7A6634', '#1F5F4E', '#6C2027', '#4F8C88', '#183D33', '#6B4A3A', '#2A6F74', '#8A7550', '#3D5C5A', '#5A3040'];

const PEOPLE: [string, string, string, string][] = [
  ['Ana Clara Ribeiro', 'ana.ribeiro', 'Louvor', '1996-03-14'],
  ['Marcos Vinícius Lima', 'marcos.lima', 'Louvor', '1989-07-02'],
  ['Juliana Alves Correia', 'juliana.alves', 'Louvor', '1994-11-21'],
  ['Pedro Henrique Souza', 'pedro.souza', 'Louvor', '1998-01-09'],
  ['Rebeca Menezes', 'rebeca.menezes', 'Louvor', '2000-05-30'],
  ['Samuel Barbosa', 'samuel.barbosa', 'Louvor', '1991-09-17'],
  ['Letícia Cavalcanti', 'leticia.cavalcanti', 'Louvor', '1997-12-05'],
  ['Gabriel Nunes', 'gabriel.nunes', 'Mídia', '1993-02-11'],
  ['Débora Freitas', 'debora.freitas', 'Mídia', '1995-08-23'],
  ['Rafael Monteiro', 'rafael.monteiro', 'Mídia', '1987-04-06'],
  ['Sofia Andrade', 'sofia.andrade', 'Mídia', '2001-10-12'],
  ['Lucas Bezerra', 'lucas.bezerra', 'Mídia', '1999-06-28'],
  ['Mariana Prado', 'mariana.prado', 'Recepção', '1992-03-03'],
  ['João Victor Sales', 'joao.sales', 'Recepção', '1990-12-19'],
  ['Isabela Ramos', 'isabela.ramos', 'Recepção', '1998-07-27'],
  ['Thiago Cardoso', 'thiago.cardoso', 'Recepção', '1986-05-15'],
  ['Camila Duarte', 'camila.duarte', 'Recepção', '2002-02-08'],
  ['Daniel Ferreira', 'daniel.ferreira', 'Sonoplastia', '1984-09-01'],
  ['Priscila Gomes', 'priscila.gomes', 'Infantil', '1993-11-11'],
  ['Vitor Hugo Alencar', 'vitor.alencar', 'Infantil', '1997-04-24'],
  ['Natália Siqueira', 'natalia.siqueira', 'Infantil', '1995-01-18'],
  ['Bruno Tavares', 'bruno.tavares', 'Intercessão', '1988-08-14'],
  ['Ester Nascimento', 'ester.nascimento', 'Intercessão', '1999-03-26'],
  ['Felipe Arruda', 'felipe.arruda', 'Louvor', '1992-10-07'],
  ['Luana Xavier', 'luana.xavier', 'Mídia', '2000-12-02'],
  ['André Peixoto', 'andre.peixoto', 'Recepção', '1979-06-09'],
];

const COLORS: Record<string, string> = {
  Louvor: '#349194',
  Mídia: '#0A4E50',
  Recepção: '#4F8C88',
  Sonoplastia: '#51181E',
  Infantil: '#A98F5F',
  Intercessão: '#042120',
};

export function buildSeed(): DB {
  const rnd = mulberry(202612);
  const today = todayISO();
  const thisMonth = monthKey(today);
  const nextMonth = monthKey(addDays(today, 32));
  const now = new Date();

  /* ================= Departamentos ================= */
  const depSpecs: [string, string, string, string][] = [
    ['Louvor', 'music', 'Equipe de música e adoração dos cultos e eventos.', 'Ministério de Louvor'],
    ['Mídia', 'monitor-play', 'Projeção, transmissão, fotografia e redes sociais.', 'Mídia & Projeção'],
    ['Recepção', 'hand-heart', 'Acolhimento, orientação e estacionamento.', 'Recepção & Acolhimento'],
    ['Sonoplastia', 'audio-lines', 'Operação de áudio, microfones e monitoração.', 'Sonoplastia'],
    ['Infantil', 'baby', 'Cuidado e ensino das crianças durante os cultos.', 'Ministério Infantil'],
    ['Intercessão', 'flame', 'Oração e intercessão antes e durante os encontros.', 'Intercessão'],
  ];

  const departments: Department[] = depSpecs.map(([name, icon, description, _label], i) => ({
    id: `dep_${name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`,
    name,
    color: COLORS[name],
    icon,
    description,
    leaderId: '',
    leaderIds: [],
    active: true,
    createdAt: toISO(new Date(now.getFullYear() - 2, i, 10)),
  }));

  /* ================= Funções ================= */
  type RoleSpec = [string, string, string, string, string[]?, string?];
  const roleSpecs: Record<string, RoleSpec[]> = {
    Louvor: [
      ['Ministro de Louvor', 'Conduz o louvor, define repertório e direciona a banda.', 'music', '#349194', ['Chegar 45 min antes', 'Definir tom e ordem das músicas', 'Vestimenta: social casual'],],
      ['Backing Vocal', 'Apoia o vocal principal com harmonias e segunda voz.', 'mic', '#4F8C88', ['Ensaio na quinta-feira', 'Saber harmonizar', 'Código de vestimenta do culto']],
      ['Guitarrista', 'Executa guitarra base e solos conforme repertório.', 'guitar', '#6C2027', ['Ter pedalboard própria', 'Chegar 40 min antes para passagem de som']],
      ['Baixista', 'Sustenta a harmonia e o groove da banda.', 'guitar', '#2A6F74', ['Levar contrabaixo e cabo', 'Conhecer cifras em todos os tons']],
      ['Baterista', 'Conduz o ritmo e a dinâmica do louvor.', 'drum', '#51181E', ['Chegar 1h antes para montar', 'Levar baquetas e fones']],
      ['Tecladista', 'Camadas de teclado, piano e pads.', 'piano', '#3D5C5A', ['Chegar 40 min antes', 'Levar fone de referência']],
      ['Violonista', 'Violão base para cultos menores e salas.', 'guitar', '#2F6E68', ['Afinador próprio']],
    ],
    Mídia: [
      ['Coordenador de Mídia', 'Organiza escalas, equipamentos e a equipe do culto.', 'layout-grid', '#0A4E50', ['Chegar 1h antes', 'Conferir checklist de equipamentos']],
      ['Operador de Projeção', 'Projeta letras, avisos e versículos no telão.', 'monitor', '#349194', ['Chegar 40 min antes', 'Conferir playlist do Holyrics']],
      ['Operador de Câmera', 'Captação de imagem para transmissão e registro.', 'video', '#2A6F74', ['Chegar 40 min antes', 'Levar cartão de memória']],
      ['Fotógrafo', 'Cobertura fotográfica dos cultos e eventos.', 'camera', '#4F8C88', ['Sem flash durante a palavra', 'Entregar fotos em 48h']],
      ['Operador de Live', 'Configura transmissão e chat das redes.', 'radio', '#1F5F4E', ['Testar internet 30 min antes']],
    ],
    Recepção: [
      ['Líder de Recepção', 'Coordena a equipe do turno e a ocupação do templo.', 'users', '#2F6E68', ['Chegar 50 min antes', 'Briefing com a equipe']],
      ['Recepcionista', 'Recebe, orienta e acolhe os visitantes.', 'hand-heart', '#4F8C88', ['Chegar 40 min antes', 'Uniforme: camiseta da igreja']],
      ['Estacionamento', 'Organiza o fluxo de veículos e a segurança.', 'car', '#2F7D5B', ['Chegar 50 min antes', 'Colete refletivo']],
    ],
    Sonoplastia: [
      ['Técnico de Som', 'Opera mesa, microfones e monitoração do culto.', 'audio-lines', '#51181E', ['Chegar 1h antes', 'Checklist de canais']],
      ['Microfonista', 'Apoia a passagem de som e troca de microfones.', 'mic-vocal', '#6B4A3A', ['Chegar 1h antes']],
    ],
    Infantil: [
      ['Coordenador Infantil', 'Cuida da segurança e do planejamento do ministério.', 'baby', '#A98F5F', ['Chegar 40 min antes', 'Checklist de presença']],
      ['Professor Kids', 'Ministra a aula conforme a faixa etária.', 'book-open', '#8A7550', ['Estudar a lição da semana', 'Chegar 30 min antes']],
      ['Auxiliar Kids', 'Apoia o professor com as crianças.', 'sparkles', '#6D5A2F', ['Chegar 30 min antes']],
    ],
    Intercessão: [
      ['Líder de Intercessão', 'Conduz os momentos de oração da igreja.', 'flame', '#0A4E50', ['Chegar 1h antes', 'Trazer pedidos da semana']],
      ['Intercessor', 'Intercede pelos cultos e pelas famílias.', 'heart-handshake', '#2A6F74', ['Chegar 50 min antes']],
    ],
  };

  const roles: FunctionRole[] = [];
  departments.forEach((dep) => {
    const specs = roleSpecs[dep.name] || [];
    specs.forEach(([name, description, _icon, color, requirements], idx) => {
      roles.push({
        id: `role_${dep.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}_${idx}`,
        departmentId: dep.id,
        name,
        parentId: null,
        description,
        requirements: requirements || [],
        color,
        active: true,
      });
    });
  });

  const roleBy = (name: string) => roles.find((r) => r.name === name)!;
  const depBy = (name: string) => departments.find((d) => d.name === name)!;

  /* ================= Tags ================= */
  const tagSpecs: [string, string, Tag['group']][] = [
    ['Somente manhã', '#349194', 'disponibilidade'],
    ['Somente noite', '#0A4E50', 'disponibilidade'],
    ['Líder de turno', '#2F7D5B', 'perfil'],
    ['Em treinamento', '#A98F5F', 'perfil'],
    ['Toca de ouvido', '#6C2027', 'perfil'],
    ['Família / casal', '#51181E', 'logistica'],
    ['Tem carro', '#2A6F74', 'logistica'],
    ['Precisa de carona', '#6B8482', 'logistica'],
    ['Novo na equipe', '#4F8C88', 'perfil'],
    ['Cuidado pastoral', '#8C2F34', 'cuidado'],
    ['Destaque do mês', '#6D5A2F', 'cuidado'],
  ];
  const tags: Tag[] = tagSpecs.map(([name, color, group], i) => ({
    id: `tag_${i}`,
    name,
    color,
    group,
  }));

  /* ================= Voluntários ================= */
  const volunteers: Volunteer[] = PEOPLE.map(([name, handle, depName, birth], i) => {
    const dep = depBy(depName);
    const depRoles = roles.filter((r) => r.departmentId === dep.id);
    const primary = depRoles[i % depRoles.length];
    const secondary = depRoles[(i + 2) % depRoles.length];
    const deps = [dep.id];
    if (i % 7 === 0) deps.push(depBy('Louvor').id === dep.id ? depBy('Mídia').id : depBy('Louvor').id);

    const chosen = primary.id === secondary.id ? [primary] : [primary, secondary];
    const tagIds: string[] = [];
    if (i % 4 === 0) tagIds.push(tags[0].id);
    if (i % 5 === 0) tagIds.push(tags[1].id);
    if (i % 6 === 0) tagIds.push(tags[2].id);
    if (i % 9 === 0) tagIds.push(tags[3].id);
    if (i % 8 === 0) tagIds.push(tags[5].id);
    if (i % 11 === 0) tagIds.push(tags[8].id);

    const moods = Array.from({ length: 4 }, (_, k) => {
      const score = (i % 9 === 4 ? [2, 3, 2, 2][k] : [4, 5, 4, 5][(i + k) % 4]) as 1 | 2 | 3 | 4 | 5;
      return {
        id: `mood_${i}_${k}`,
        date: toISO(new Date(now.getFullYear(), now.getMonth() - (3 - k), Math.min(20, 6 + i))),
        score,
        note: score <= 2 && k === 3 ? 'Semana pesada no trabalho, cansado.' : undefined,
      };
    });

    // aniversariantes: um faz aniversário hoje, dois neste mês
    let birthDate = birth;
    if (i === 2) birthDate = `${new Date().getFullYear() - 30}-${today.slice(5)}`;
    else if (i === 7) birthDate = `1993-${today.slice(5)}`;
    else if (i === 14) birthDate = `1996-${today.slice(5)}`;

    return {
      id: `vol_${i + 1}`,
      name,
      email: `${handle}@email.com`,
      phone: `819${String(80000000 + i * 314159).slice(0, 8)}`,
      birthDate,
      city: 'Recife',
      avatarColor: AVATAR[i % AVATAR.length],
      status: 'active',
      departmentIds: deps,
      roles: chosen.map((r, k) => ({ roleId: r.id, level: (k === 0 ? 4 + (i % 2) : 3) as 1 | 2 | 3 | 4 | 5 })),
      tagIds,
      teamIds: [],
      baptized: i % 5 !== 3,
      memberSince: `${2012 + (i % 12)}-0${(i % 9) + 1}-15`,
      cellGroup: i % 3 === 0 ? 'Célula Boa Vista' : i % 3 === 1 ? 'Célula Casa Forte' : 'Célula Pina',
      instruments:
        depName === 'Louvor'
          ? primary.name.includes('Bater') ? ['Bateria', 'Cajón'] : primary.name.includes('Baix') ? ['Baixo'] : primary.name.includes('Guitar') ? ['Guitarra', 'Violão'] : primary.name.includes('Tecl') ? ['Teclado', 'Piano'] : ['Voz']
          : [],
      notes: '',
      joinedAt: `${2023 + (i % 2)}-0${(i % 8) + 1}-12`,
      lgpdAcceptedAt: new Date(now.getTime() - (i + 3) * 86400000).toISOString(),
      termAcceptedAt: new Date(now.getTime() - (i + 3) * 86400000).toISOString(),
      availabilitySubmittedAt: i % 7 === 3 ? undefined : new Date(now.getTime() - (i % 20) * 3600000).toISOString(),
      points: 120 + ((i * 137) % 900),
      medals: i % 12 === 0 ? ['Pontualidade', 'Cobertura de troca', '3 meses seguidos'] : i % 4 === 0 ? ['Pontualidade'] : i % 5 === 0 ? ['Cobertura de troca'] : [],
      moodHistory: moods,
      checkIns: 18 + ((i * 7) % 40),
      absences: i % 8 === 0 ? 2 : i % 5 === 0 ? 1 : 0,
      swapsCovered: (i * 3) % 7,
    };
  });

  // lideranças
  const setLeader = (depName: string, volIdx: number[]) => {
    const dep = depBy(depName);
    dep.leaderId = volunteers[volIdx[0]].id;
    dep.leaderIds = volIdx.map((i) => volunteers[i].id);
  };
  setLeader('Louvor', [0, 1]);
  setLeader('Mídia', [7, 8]);
  setLeader('Recepção', [12, 13]);
  setLeader('Sonoplastia', [17]);
  setLeader('Infantil', [18, 19]);
  setLeader('Intercessão', [21]);

  /* ================= Times fechados ================= */
  const teamSpecs: [string, string, number[], string][] = [
    ['Banda A', 'Louvor', [0, 2, 3, 5, 24], 'Escala fixa dos domingos à noite.'],
    ['Banda B', 'Louvor', [1, 4, 6, 3, 2], 'Escala dos domingos pela manhã.'],
    ['Recepção 1', 'Recepção', [12, 13, 15, 25], 'Equipe do culto das 19h.'],
    ['Recepção 2', 'Recepção', [14, 16, 25], 'Equipe do culto das 10h.'],
    ['Mídia Sábado', 'Mídia', [7, 9, 11, 24], 'Cobertura de eventos e transmissão.'],
  ];
  const teams: TeamGroup[] = teamSpecs.map(([name, depName, idxs, note], i) => ({
    id: `team_${i + 1}`,
    name,
    departmentId: depBy(depName).id,
    memberIds: idxs.map((ix) => volunteers[ix].id),
    note,
  }));
  volunteers.forEach((v) => {
    v.teamIds = teams.filter((t) => t.memberIds.includes(v.id)).map((t) => t.id);
  });

  /* ================= Disponibilidade ================= */
  const blockedPool = (key: string) => monthDays(key).filter((d) => [0, 3, 6].includes(weekdayOf(d)));
  const availability: Availability[] = [];
  volunteers.forEach((v, i) => {
    if (!v.availabilitySubmittedAt) return;
    const pool = [...blockedPool(thisMonth), ...blockedPool(nextMonth)];
    const blocked = pool.filter(() => rnd() < 0.18 + (i % 4) * 0.06);
    availability.push({
      id: `av_${i}_${thisMonth}`,
      volunteerId: v.id,
      month: thisMonth,
      blockedDates: blocked.filter((d) => d.startsWith(thisMonth)).slice(0, 5),
      periods: i % 6 === 0 ? ['morning'] : i % 6 === 1 ? ['evening'] : ['morning', 'afternoon', 'evening'],
      submittedAt: v.availabilitySubmittedAt!,
    });
    if (i % 3 !== 0) {
      availability.push({
        id: `av_${i}_${nextMonth}`,
        volunteerId: v.id,
        month: nextMonth,
        blockedDates: blocked.filter((d) => d.startsWith(nextMonth)).slice(0, 4),
        periods: i % 5 === 0 ? ['evening'] : ['morning', 'afternoon', 'evening'],
        submittedAt: new Date(now.getTime() - (i % 10) * 3600000).toISOString(),
      });
    }
  });

  /* ================= Templates ================= */
  const slotSpec = (names: [string, number][]) =>
    names.map(([n, q]) => ({ roleId: roleBy(n).id, quantity: q }));

  const templates: EventTemplate[] = [
    {
      id: 'tpl_domingo_noite',
      name: 'Culto de Domingo — Noite',
      departmentIds: departments.map((d) => d.id),
      slots: slotSpec([
        ['Ministro de Louvor', 1],
        ['Backing Vocal', 2],
        ['Guitarrista', 1],
        ['Baixista', 1],
        ['Baterista', 1],
        ['Tecladista', 1],
        ['Operador de Projeção', 1],
        ['Técnico de Som', 1],
        ['Líder de Recepção', 1],
        ['Recepcionista', 3],
        ['Estacionamento', 1],
        ['Professor Kids', 2],
        ['Auxiliar Kids', 1],
        ['Fotógrafo', 1],
      ]),
      startTime: '19:00',
      endTime: '21:00',
      weekday: 0,
      recurrence: 'Domingos · 19h',
      notes: 'Culto principal da semana. Chegada da equipe 1h antes.',
    },
    {
      id: 'tpl_domingo_manha',
      name: 'Culto de Domingo — Manhã',
      departmentIds: departments.map((d) => d.id),
      slots: slotSpec([
        ['Ministro de Louvor', 1],
        ['Backing Vocal', 1],
        ['Violonista', 1],
        ['Tecladista', 1],
        ['Operador de Projeção', 1],
        ['Técnico de Som', 1],
        ['Recepcionista', 2],
        ['Professor Kids', 1],
        ['Auxiliar Kids', 1],
      ]),
      startTime: '10:00',
      endTime: '12:00',
      weekday: 0,
      recurrence: 'Domingos · 10h',
      notes: 'Formato mais intimista, banda reduzida.',
    },
    {
      id: 'tpl_quarta',
      name: 'Culto de Quarta — Oração',
      departmentIds: departments.map((d) => d.id),
      slots: slotSpec([
        ['Ministro de Louvor', 1],
        ['Violonista', 1],
        ['Tecladista', 1],
        ['Operador de Projeção', 1],
        ['Técnico de Som', 1],
        ['Recepcionista', 1],
        ['Líder de Intercessão', 1],
        ['Intercessor', 2],
      ]),
      startTime: '19:30',
      endTime: '21:00',
      weekday: 3,
      recurrence: 'Quartas · 19h30',
      notes: 'Culto de oração e intercessão.',
    },
    {
      id: 'tpl_conferencia',
      name: 'Conferência / Evento Especial',
      departmentIds: departments.map((d) => d.id),
      slots: slotSpec([
        ['Ministro de Louvor', 1],
        ['Backing Vocal', 3],
        ['Guitarrista', 1],
        ['Baixista', 1],
        ['Baterista', 1],
        ['Tecladista', 1],
        ['Coordenador de Mídia', 1],
        ['Operador de Projeção', 2],
        ['Operador de Câmera', 2],
        ['Operador de Live', 1],
        ['Fotógrafo', 2],
        ['Técnico de Som', 2],
        ['Líder de Recepção', 1],
        ['Recepcionista', 4],
        ['Estacionamento', 2],
        ['Coordenador Infantil', 1],
        ['Professor Kids', 2],
      ]),
      startTime: '18:30',
      endTime: '22:00',
      weekday: null,
      notes: 'Estrutura completa, precisa de briefing prévio.',
    },
  ];

  /* ================= Repertório ================= */
  const songs: Song[] = [
    {
      id: 'song_1',
      title: 'Ousado Amor',
      artist: 'Isaias Saad',
      key: 'D',
      bpm: 72,
      spotify: 'https://open.spotify.com/search/Ousado%20Amor%20Isaias%20Saad',
      deezer: 'https://www.deezer.com/search/Ousado%20Amor',
      cifra: 'https://www.cifraclub.com.br/isaias-saad/ousado-amor/',
      duration: '6:12',
      lyrics:
        'Se eu me perder no mar, e tudo ao meu redor\nDesaparecer, ainda assim vou Te louvar\nTu és o Rei que me resgatou\nOusado amor, que não desiste de mim',
    },
    {
      id: 'song_2',
      title: 'Grande é o Senhor',
      artist: 'Adhemar de Campos',
      key: 'G',
      bpm: 84,
      spotify: 'https://open.spotify.com/search/Grande%20%C3%A9%20o%20Senhor',
      cifra: 'https://www.cifraclub.com.br/adhemar-de-campos/grande-e-o-senhor/',
      duration: '5:04',
      lyrics: 'Grande é o Senhor e mui digno de louvor\nNa cidade do nosso Deus, Seu santo monte',
    },
    {
      id: 'song_3',
      title: 'Bondade de Deus',
      artist: 'Isaias Saad',
      key: 'A',
      bpm: 70,
      spotify: 'https://open.spotify.com/search/Bondade%20de%20Deus',
      cifra: 'https://www.cifraclub.com.br/isaias-saad/bondade-de-deus/',
      duration: '6:45',
      lyrics: 'Eu amo a Tua presença, mais que qualquer coisa\nEu amo a Tua voz, mais que o som de muitas águas',
    },
    {
      id: 'song_4',
      title: 'Nada Além do Sangue',
      artist: 'Fernandinho',
      key: 'E',
      bpm: 76,
      spotify: 'https://open.spotify.com/search/Nada%20Al%C3%A9m%20do%20Sangue',
      cifra: 'https://www.cifraclub.com.br/fernandinho/nada-alem-do-sangue/',
      duration: '5:28',
    },
    {
      id: 'song_5',
      title: 'Teu Reino',
      artist: 'Christ For The Nations',
      key: 'C',
      bpm: 78,
      spotify: 'https://open.spotify.com/search/Teu%20Reino',
      cifra: 'https://www.cifraclub.com.br/christ-for-the-nations/teu-reino/',
      duration: '7:10',
    },
    {
      id: 'song_6',
      title: 'Ele Vem',
      artist: 'Diante do Trono',
      key: 'F',
      bpm: 68,
      spotify: 'https://open.spotify.com/search/Ele%20Vem%20Diante%20do%20Trono',
      cifra: 'https://www.cifraclub.com.br/diante-do-trono/ele-vem/',
      duration: '6:00',
    },
    {
      id: 'song_7',
      title: 'Santo é o Teu Nome',
      artist: 'Ministério Zoe',
      key: 'Bb',
      bpm: 74,
      spotify: 'https://open.spotify.com/search/Santo%20%C3%A9%20o%20Teu%20Nome',
      cifra: 'https://www.cifraclub.com.br/ministerio-zoe/santo-e-o-teu-nome/',
      duration: '5:42',
    },
  ];

  /* ================= Eventos ================= */
  const events: ScheduleEvent[] = [];

  const assign = (
    roleId: string,
    date: string,
    used: Set<string>,
    status: EventSlot['status'],
  ): EventSlot => {
    const dep = roles.find((r) => r.id === roleId)!.departmentId;
    const eligible = volunteers.filter((v) => v.roles.some((r) => r.roleId === roleId));
    const ranked = eligible
      .map((v) => {
        const av = availability.find((a) => a.volunteerId === v.id && a.month === monthKey(date));
        const blocked = av?.blockedDates.includes(date) ?? false;
        const period = 'evening';
        const periodOk = !av || av.periods.includes(period);
        let score = (v.roles.find((r) => r.roleId === roleId)?.level || 3) * 10 + rnd() * 8;
        if (used.has(v.id)) score -= 1000;
        if (blocked) score -= 500;
        if (!periodOk) score -= 300;
        return { v, score };
      })
      .sort((a, b) => b.score - a.score);

    const chosen = ranked[0]?.v;
    const base: EventSlot = {
      id: `slot_${events.length}_${roleId}_${Math.random().toString(36).slice(2, 6)}`,
      roleId,
      departmentId: dep,
      volunteerId: chosen?.id,
      status: chosen ? status : 'open',
    };
    if (chosen) {
      used.add(chosen.id);
      if (status === 'confirmed' || status === 'checked_in') {
        base.confirmedAt = new Date().toISOString();
      }
      if (status === 'checked_in') base.checkedInAt = new Date().toISOString();
    }
    return base;
  };

  const buildEvent = (
    title: string,
    tpl: EventTemplate,
    date: string,
    status: ScheduleEvent['status'],
    opts?: { special?: boolean; location?: string },
  ) => {
    const used = new Set<string>();
    const past = date < today;
    const slots: EventSlot[] = [];
    tpl.slots.forEach(({ roleId, quantity }) => {
      for (let q = 0; q < quantity; q++) {
        const slotStatus: EventSlot['status'] = past
          ? rnd() < 0.08
            ? 'absent'
            : 'checked_in'
          : status === 'published'
            ? 'confirmed'
            : 'assigned';
        const slot = assign(roleId, date, used, slotStatus);
        if (past && slot.status === 'open') slot.status = 'absent';
        slots.push(slot);
      }
    });

    const runSheet = [
      { id: `rs_${date}_1`, time: tpl.startTime, title: 'Abertura e oração', minutes: 5, owner: 'Ministro de Louvor' },
      { id: `rs_${date}_2`, time: minutesToTime(timeToMinutes(tpl.startTime) + 5), title: 'Louvor — bloco 1', minutes: 20, owner: 'Ministro de Louvor' },
      { id: `rs_${date}_3`, time: minutesToTime(timeToMinutes(tpl.startTime) + 25), title: 'Avisos e comunicação', minutes: 8, owner: 'Recepção' },
      { id: `rs_${date}_4`, time: minutesToTime(timeToMinutes(tpl.startTime) + 33), title: 'Louvor — bloco 2', minutes: 15, owner: 'Ministro de Louvor' },
      { id: `rs_${date}_5`, time: minutesToTime(timeToMinutes(tpl.startTime) + 48), title: 'Palavra', minutes: 45, owner: 'Pastoral' },
      { id: `rs_${date}_6`, time: minutesToTime(timeToMinutes(tpl.startTime) + 93), title: 'Oração final e despedida', minutes: 10, owner: 'Pastoral' },
    ];

    const setlist = tpl.startTime === '10:00' ? [songs[2], songs[6], songs[1]] : [songs[0], songs[3], songs[5], songs[1]];

    events.push({
      id: `evt_${date.replace(/-/g, '')}_${tpl.id}`,
      title,
      templateId: tpl.id,
      date,
      startTime: tpl.startTime,
      endTime: tpl.endTime,
      location: opts?.location || 'Templo principal',
      status,
      departmentIds: tpl.departmentIds,
      slots,
      runSheet,
      setlist,
      notes: '',
      isSpecial: Boolean(opts?.special),
    });
  };

  const dates = (month: string, weekday: number) =>
    monthDays(month).filter((d) => weekdayOf(d) === weekday);

  const currentSundayDates = dates(thisMonth, 0);
  const nextSundayDates = dates(nextMonth, 0);
  const currentWedDates = dates(thisMonth, 3);
  const nextWedDates = dates(nextMonth, 3);

  currentSundayDates.forEach((date, idx) => {
    const isPast = date < today;
    buildEvent('Culto de Domingo — Noite', templates[0], date, isPast ? 'done' : 'published');
    if (idx % 2 === 0) buildEvent('Culto de Domingo — Manhã', templates[1], date, isPast ? 'done' : 'published');
  });
  nextSundayDates.forEach((date) => {
    buildEvent('Culto de Domingo — Noite', templates[0], date, 'published');
    buildEvent('Culto de Domingo — Manhã', templates[1], date, 'draft');
  });
  currentWedDates.forEach((date) => {
    buildEvent('Culto de Quarta — Oração', templates[2], date, date < today ? 'done' : 'published');
  });
  nextWedDates.forEach((date) => buildEvent('Culto de Quarta — Oração', templates[2], date, 'draft'));

  // evento especial futuro
  const confDate = nextSundayDates[1] ? addDays(nextSundayDates[1], -1) : addDays(today, 10);
  buildEvent(
    'Conferência de Verão 2027',
    templates[3],
    confDate,
    'published',
    { special: true, location: 'Auditório principal' },
  );

  // eventos passados com presença registrada (histórico do mês anterior)
  const prevMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 15));
  dates(prevMonth, 0).forEach((date) => {
    buildEvent('Culto de Domingo — Noite', templates[0], date, 'done');
  });
  dates(prevMonth, 3).forEach((date) => {
    buildEvent('Culto de Quarta — Oração', templates[2], date, 'done');
  });

  /* ================= Trocas ================= */
  const swaps: SwapRequest[] = [];
  const futureEvents = events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  futureEvents.slice(0, 6).forEach((evt, i) => {
    const slot = evt.slots.find((s) => s.volunteerId && s.status !== 'open');
    if (!slot) return;
    const candidates = volunteers
      .filter((v) => v.id !== slot.volunteerId && v.roles.some((r) => r.roleId === slot.roleId))
      .slice(0, 3)
      .map((v) => v.id);
    if (i < 2) {
      swaps.push({
        id: `swap_${i + 1}`,
        eventId: evt.id,
        slotId: slot.id,
        requesterId: slot.volunteerId!,
        roleId: slot.roleId,
        reason: i === 0 ? 'Imprevisto no trabalho, preciso viajar.' : 'Estou com sintomas de gripe.',
        status: 'open',
        createdAt: new Date(now.getTime() - (i + 1) * 5400000).toISOString(),
        candidates,
      });
    } else if (i === 2) {
      swaps.push({
        id: 'swap_3',
        eventId: evt.id,
        slotId: slot.id,
        requesterId: slot.volunteerId!,
        roleId: slot.roleId,
        reason: 'Casamento de um familiar.',
        status: 'accepted',
        acceptedBy: candidates[0],
        candidates,
        createdAt: new Date(now.getTime() - 36 * 3600000).toISOString(),
      });
    }
  });

  /* ================= Formulário ================= */
  const form = {
    id: 'form_default',
    title: 'Quero servir na MEPB',
    subtitle: 'Leva 2 minutinhos e o líder do seu ministério entra em contato.',
    description:
      'Que bom ter você por aqui! Preencha os dados abaixo para conhecermos você melhor e encontrarmos o lugar certo para servir.',
    welcomeMessage: 'Recebemos seu cadastro! Em até 3 dias o líder do ministério vai falar com você pelo WhatsApp.',
    published: true,
    accent: '#0A4E50',
    fields: [
      { id: 'f_name', label: 'Nome completo', type: 'text' as const, required: true },
      { id: 'f_phone', label: 'WhatsApp', type: 'phone' as const, required: true },
      { id: 'f_email', label: 'E-mail', type: 'email' as const, required: true },
      { id: 'f_birth', label: 'Data de nascimento', type: 'date' as const, required: true },
      {
        id: 'f_dep',
        label: 'Em qual ministério você gostaria de servir?',
        type: 'select' as const,
        required: true,
        options: ['Louvor', 'Mídia', 'Recepção', 'Sonoplastia', 'Infantil', 'Intercessão'],
      },
      {
        id: 'f_baptized',
        label: 'Você é membro batizado?',
        type: 'select' as const,
        required: true,
        options: ['Sim, sou membro', 'Ainda não, estou em processo', 'Não'],
      },
      {
        id: 'f_time',
        label: 'Há quanto tempo frequenta a igreja?',
        type: 'select' as const,
        required: false,
        options: ['Menos de 6 meses', 'Entre 6 meses e 2 anos', 'Mais de 2 anos'],
      },
      { id: 'f_cell', label: 'Participa de célula? Qual?', type: 'text' as const, required: false },
      { id: 'f_skill', label: 'Conte um pouco da sua experiência', type: 'textarea' as const, required: false, help: 'Ex.: toco guitarra há 5 anos, já servi em projeção.' },
      {
        id: 'f_consent',
        label: 'Autorizo o uso dos meus dados para contato e gestão do voluntariado (LGPD)',
        type: 'checkbox' as const,
        required: true,
      },
    ],
    submissions: [] as DB['form']['submissions'],
  };

  // 4 cadastros aguardando triagem
  const pendingVols: Volunteer[] = [
    {
      ...volunteers[0],
      id: 'vol_p1',
      name: 'Heloísa Brandão',
      email: 'heloisa.brandao@email.com',
      phone: '81991234567',
      birthDate: '2001-04-18',
      status: 'pending',
      departmentIds: [depBy('Mídia').id],
      roles: [{ roleId: roleBy('Operador de Projeção').id, level: 3 }],
      tagIds: [tags[8].id],
      points: 0,
      medals: [],
      moodHistory: [],
      checkIns: 0,
      absences: 0,
      swapsCovered: 0,
      availabilitySubmittedAt: undefined,
      lgpdAcceptedAt: new Date(now.getTime() - 4 * 3600000).toISOString(),
      termAcceptedAt: undefined,
      avatarColor: '#3D5C5A',
    },
    {
      ...volunteers[1],
      id: 'vol_p2',
      name: 'Ícaro Mendonça',
      email: 'icaro.mendonca@email.com',
      phone: '81998877665',
      birthDate: '1995-09-12',
      status: 'pending',
      departmentIds: [depBy('Louvor').id],
      roles: [{ roleId: roleBy('Baixista').id, level: 4 }],
      tagIds: [tags[4].id],
      points: 0,
      medals: [],
      moodHistory: [],
      checkIns: 0,
      absences: 0,
      swapsCovered: 0,
      availabilitySubmittedAt: undefined,
      lgpdAcceptedAt: new Date(now.getTime() - 26 * 3600000).toISOString(),
      termAcceptedAt: undefined,
      avatarColor: '#4F8C88',
    },
    {
      ...volunteers[2],
      id: 'vol_p3',
      name: 'Cláudia Rezende',
      email: 'claudia.rezende@email.com',
      phone: '81987776655',
      birthDate: '1988-02-27',
      status: 'pending',
      departmentIds: [depBy('Recepção').id],
      roles: [{ roleId: roleBy('Recepcionista').id, level: 3 }],
      tagIds: [],
      points: 0,
      medals: [],
      moodHistory: [],
      checkIns: 0,
      absences: 0,
      swapsCovered: 0,
      availabilitySubmittedAt: undefined,
      lgpdAcceptedAt: new Date(now.getTime() - 50 * 3600000).toISOString(),
      termAcceptedAt: undefined,
      avatarColor: '#8A7550',
    },
    {
      ...volunteers[3],
      id: 'vol_p4',
      name: 'Enzo Martins',
      email: 'enzo.martins@email.com',
      phone: '81986665544',
      birthDate: '2003-07-08',
      status: 'pending',
      departmentIds: [depBy('Infantil').id],
      roles: [{ roleId: roleBy('Auxiliar Kids').id, level: 3 }],
      tagIds: [tags[8].id],
      points: 0,
      medals: [],
      moodHistory: [],
      checkIns: 0,
      absences: 0,
      swapsCovered: 0,
      availabilitySubmittedAt: undefined,
      lgpdAcceptedAt: new Date(now.getTime() - 72 * 3600000).toISOString(),
      termAcceptedAt: undefined,
      avatarColor: '#6B4A3A',
    },
  ];
  pendingVols.forEach((v, i) => {
    form.submissions.push({
      id: `sub_${i + 1}`,
      volunteerId: v.id,
      submittedAt: v.lgpdAcceptedAt!,
      answers: {
        f_name: v.name,
        f_phone: v.phone,
        f_email: v.email,
        f_birth: v.birthDate,
        f_dep: departments.find((d) => d.id === v.departmentIds[0])?.name || '',
        f_baptized: i % 3 === 0 ? 'Sim, sou membro' : 'Ainda não, estou em processo',
        f_time: i % 2 === 0 ? 'Mais de 2 anos' : 'Entre 6 meses e 2 anos',
        f_cell: i % 2 === 0 ? 'Célula Casa Forte' : '',
        f_skill:
          i === 0
            ? 'Trabalho com projeção na igreja onde servia antes, conheço o Holyrics.'
            : i === 1
              ? 'Toco baixo há 8 anos, já toquei em banda de louvor.'
              : i === 2
                ? 'Gosto muito de receber pessoas, sirvo há 4 anos em recepção de eventos.'
                : 'Tenho experiência com crianças de 4 a 8 anos.',
        f_consent: 'on',
      },
    });
  });
  volunteers.push(...pendingVols);

  const termDocs: DB['term'] = {
    id: 'term_default',
    title: 'Termo de Adesão ao Serviço Voluntário',
    version: '2.1',
    updatedAt: '2026-01-12',
    acceptedCount: volunteers.filter((v) => v.termAcceptedAt).length,
    body: `TERMO DE ADESÃO AO SERVIÇO VOLUNTÁRIO

Pelo presente termo, o(a) voluntário(a) declara que adere, de forma livre, espontânea e não remunerada, às atividades desenvolvidas pela MISSÃO EVANGÉLICA PENTECOSTAL DO BRASIL — MEPB, nos termos da Lei nº 9.608/1998 (Lei do Voluntariado).

1. DA NATUREZA DO SERVIÇO
O serviço voluntário é prestado sem vínculo empregatício, sem subordinação jurídica e sem contraprestação pecuniária, não gerando qualquer obrigação de natureza trabalhista, previdenciária ou afim.

2. DAS ATRIBUIÇÕES
O(a) voluntário(a) compromete-se a cumprir o descritivo da função para a qual foi aprovado(a), incluindo horários de chegada, conduta, vestimenta e responsabilidades técnicas.

3. DA DISPONIBILIDADE
O(a) voluntário(a) informará suas datas de disponibilidade até o dia 25 de cada mês, comprometendo-se a comunicar imprevistos com antecedência mínima de 24 horas, utilizando o sistema de trocas.

4. DO CUIDADO E DO RESPEITO
A instituição compromete-se a zelar pela saúde física, emocional e espiritual do(a) voluntário(a), respeitando seus limites e oferecendo acompanhamento pastoral.

5. DA LGPD
Os dados pessoais informados são tratados conforme a Lei nº 13.709/2018 (LGPD), exclusivamente para fins de gestão do voluntariado, comunicação interna e segurança. O(a) titular poderá solicitar acesso, correção ou exclusão dos seus dados a qualquer momento pelo canal de privacidade informado pela secretaria da igreja.

6. DO ENCERRAMENTO
Qualquer das partes poderá encerrar a adesão a qualquer momento, mediante comunicação, sem qualquer ônus.

Declaro que li e compreendi integralmente o presente termo e concordo com seus termos.`,
  };

  return {
    version: 4,
    users: [
      {
        id: 'usr_1',
        volunteerId: 'vol_1',
        email: 'ana.clara@mepb.org.br',
        password: 'mepb2027',
        role: 'admin' as const,
        active: true,
        createdAt: new Date(now.getTime() - 400 * 86400000).toISOString(),
        lastLoginAt: new Date(now.getTime() - 3 * 3600000).toISOString(),
      },
      {
        id: 'usr_2',
        volunteerId: 'vol_13',
        email: 'mariana.prado@mepb.org.br',
        password: 'mepb2027',
        role: 'leader' as const,
        active: true,
        createdAt: new Date(now.getTime() - 220 * 86400000).toISOString(),
        lastLoginAt: new Date(now.getTime() - 30 * 3600000).toISOString(),
      },
      {
        id: 'usr_3',
        volunteerId: 'vol_5',
        email: 'rebeca.menezes@mepb.org.br',
        password: 'mepb2027',
        role: 'volunteer' as const,
        active: true,
        createdAt: new Date(now.getTime() - 150 * 86400000).toISOString(),
      },
    ],
    accessRequests: [
      {
        id: 'acc_1',
        name: 'Samuel Bezerra',
        email: 'samuel.bezerra@gmail.com',
        phone: '(81) 99841-2233',
        departmentId: 'dep_louvor',
        message: 'Toco guitarra há 6 anos e quero servir no louvor do culto da noite.',
        status: 'pending' as const,
        createdAt: new Date(now.getTime() - 26 * 3600000).toISOString(),
      },
      {
        id: 'acc_2',
        name: 'Débora Farias',
        email: 'debora.farias@outlook.com',
        phone: '(81) 99612-8890',
        departmentId: 'dep_midia',
        message: 'Já operei projeção em outra igreja e gostaria de ajudar na mídia.',
        status: 'pending' as const,
        createdAt: new Date(now.getTime() - 52 * 3600000).toISOString(),
      },
    ],
    passwordResets: [
      {
        id: 'rst_1',
        email: 'rebeca.menezes@mepb.org.br',
        token: 'RST-4821',
        status: 'pending' as const,
        requestedAt: new Date(now.getTime() - 5 * 3600000).toISOString(),
      },
    ],
    departments,
    roles,
    tags,
    teams,
    volunteers,
    availability,
    templates,
    events,
    swaps,
    notifications: [
      {
        id: 'ntf_1',
        title: 'Disponibilidade de janeiro aberta',
        body: '14 voluntários já preencheram. Faltam 9 pessoas para fechar o ciclo.',
        at: new Date(now.getTime() - 25 * 60000).toISOString(),
        read: false,
        kind: 'system',
      },
      {
        id: 'ntf_2',
        title: 'Pedido de troca aguardando',
        body: 'Ana Clara pediu troca no culto de domingo, 19h — Backing Vocal.',
        at: new Date(now.getTime() - 90 * 60000).toISOString(),
        read: false,
        kind: 'swap',
      },
      {
        id: 'ntf_3',
        title: '2 cadastros aguardando triagem',
        body: 'Heloísa Brandão e Ícaro Mendonça querem servir na igreja.',
        at: new Date(now.getTime() - 4 * 3600000).toISOString(),
        read: false,
        kind: 'approval',
      },
      {
        id: 'ntf_4',
        title: 'Sinal de cuidado',
        body: 'Letícia Cavalcanti registrou cansaço no felicitômetro duas semanas seguidas.',
        at: new Date(now.getTime() - 26 * 3600000).toISOString(),
        read: true,
        kind: 'care',
      },
    ],
    form,
    term: termDocs,
    settings: {
      name: 'Igreja MEPB',
      city: 'Recife · PE',
      timezone: 'America/Recife',
      whatsappNumber: '',
      whatsappSignature: 'Equipe MEPB · Voluntários',
      whatsappMode: 'link' as const,
      whatsappEnabled: true,
      pushEnabled: true,
      reminderHours: 24,
      availabilityWindowDays: 7,
      autoScheduleBalance: 70,
      requireApproval: true,
      checkinRadius: 150,
      autoRemind: true,
      remindOnEventDay: true,
      remindTime: '09:00',
    },
    songs,
    whatsAppTemplates: [],
  };
}

/**
 * Estado inicial de produção: mesma estrutura de configurações, formulário e
 * termo, mas sem pessoas, eventos ou escalas de demonstração.
 */
export const emptySeed = (): DB => {
  const base = buildSeed();
  return {
    ...base,
    users: [],
    accessRequests: [],
    passwordResets: [],
    departments: [],
    roles: [],
    tags: [],
    teams: [],
    volunteers: [],
    availability: [],
    templates: [],
    events: [],
    swaps: [],
    notifications: [],
    songs: [],
    whatsAppTemplates: [],
  };
};
