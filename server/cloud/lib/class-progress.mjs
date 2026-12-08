const DAY = 86400000;
const DAYS = 30;
const PAGE = 10;
const MAX_GROUP_DAYS = 90;
const fields = ['studied', 'practice', 'conjugation', 'listening', 'vocabulary', 'tests', 'designs'];
const time = value => typeof value === 'string' ? Date.parse(value) : NaN;
const day = value => new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(value));
const format = value => new Date(value).toISOString();
const blockId = value => /^(A1|A2|B1|B2)-[0-9]{2}$/.test(value || '') ? value : null;
const cardId = value => /^[ABFN][0-9]{2,3}$/.test(value || '') ? value : null;
// Only catalog identifiers may leave the personal profile; private deck labels never do.
const publicDecks = new Set(('rutina aula ciudad planes opiniones experiencias argumentacion docencia hogar salud transporte empleo naturaleza medios compras relaciones comida-fuera tiempo-atmosferico aprendizaje debate-critico medioambiente-b2 empleo-avanzado-b2 informacion-digital-b2 investigacion-b2').split(' ').map(x=>'v-'+x));
const deckId = value => publicDecks.has(value) ? value : null;
function hex(size) {
  return [...crypto.getRandomValues(new Uint8Array(size))].map(x => x.toString(16).padStart(2, '0')).join('');
}
export function activitySummary(profile, sharedFrom, now = Date.now()) {
  const cutoff = Math.max(sharedFrom, now - DAYS * DAY);
  const recent = at => time(at) >= cutoff && time(at) <= now;
  const counts = Object.fromEntries(fields.map(k => [k, 0]));
  const days = new Map(), topics = new Set(), decks = new Set(), passed = new Set(), designs = new Map(), exams = [];
  function record(type, at, n = 1) {
    const date = day(at);
    if (!days.has(date)) days.set(date, {date, ...Object.fromEntries(fields.map(k => [k, 0]))});
    days.get(date)[type] += n;
    counts[type] += n;
  }
  for (const [id, l] of Object.entries(profile?.lessons || {})) {
    if (!cardId(id) || !recent(l?.studiedAt)) continue;
    record('studied', l.studiedAt);
    topics.add(id);
  }
  const done = new Set();
  for (const a of [...(profile?.attempts || []), ...(profile?.practice || [])]) {
    if (!a?.id || done.has(a.id) || !recent(a.completedAt)) continue;
    done.add(a.id); // A block test is also archived as a general attempt.
    const block = blockId(a.blockId);
    if (block || a.mode === 'exam') {
      record('tests', a.completedAt);
      if (Number.isSafeInteger(a.score) && Number.isSafeInteger(a.total) &&
          a.score >= 0 && a.total >= 1 && a.total <= 200 && a.score <= a.total) {
        exams.push({date: day(a.completedAt), block, score: a.score, total: a.total, at: time(a.completedAt)});
        if (block && a.score / a.total >= 0.8) passed.add(block);
      }
    } else {
      const mode = a.mode === 'audio' || a.items?.some(x => x?.audioId) ? 'listening' :
        a.items?.some(x => x?.verb || x?.tense || /^(verb|rv|conj)[-:]/i.test(x?.id || '')) ? 'conjugation' : 'practice';
      record(mode, a.completedAt);
    }
    for (const i of a.items || []) if (cardId(i?.cardId)) topics.add(i.cardId);
  }
  for (const event of profile?.learningEvents || []) {
    if (!event || !recent(event.createdAt)) continue;
    if (event.kind === 'review' && event.payload?.type === 'answer' && event.payload.domain === 'vocabulary') {
      record('vocabulary', event.createdAt);
      if (deckId(event.payload.deckId)) decks.add(event.payload.deckId);
    }
    if (event.kind === 'scenario' && ['conjugador','conjugador-aleatorio'].includes(event.payload?.source) &&
        typeof event.payload.correct === 'boolean') record('conjugation', event.createdAt);
    if (event.kind === 'work' && ['ready','submitted'].includes(event.payload?.status)) {
      const key = event.payload.key || event.id;
      const previous = designs.get(key);
      if (!previous || time(event.createdAt) > time(previous)) designs.set(key,event.createdAt);
    }
  }
  for (const at of designs.values()) record('designs',at);
  const timeline = [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
  return {counts, timeline, topics: [...topics].sort(), decks: [...decks].sort(),
    latestDay: timeline[0]?.date || null, passed: [...passed].sort(),
    tests: exams.sort((a, b) => b.at - a.at).slice(0, 25).map(({at, ...exam}) => exam)};
}
const publicGroup = ({id, label, expiresAt}) => ({id, label, expiresAt: format(expiresAt)});
export async function classProgressRequest(path, request, env, C) {
  if (!['/progress/available', '/progress/teacher', '/progress/learner'].includes(path)) return null;
  const {db, setting, auth, limit, body, pinHash, equal, error, json} = C;
  const enabled = env.BIBLIO_GROUP_PROGRESS_ENABLED === 'true';
  if (path === '/progress/available' && request.method === 'GET') return json(200, {enabled});
  if (!enabled) throw error('El seguimiento con cuentas reales aún no está activado / Voortgang delen met echte accounts is nog niet ingeschakeld', 503);
  if (request.method !== 'POST') throw error('Método no permitido / Methode niet toegestaan', 405);
  const teacher = path.endsWith('/teacher'), claims = await auth(teacher ? 'teacher' : 'learner');
  await limit();
  const b = await body(request, 3000), now = Date.now();
  const groupKey = id => 'class-progress-group:' + id;
  const memberKey = code => 'class-progress-member:' + code;
  const lower = 'class-progress-member:', upper = lower + '~';
  const read = async key => JSON.parse((await setting(key))?.value || 'null');
  const getGroup = async id => /^[0-9a-f]{24}$/.test(id || '') ? await read(groupKey(id)) : null;
  const putNew = (key, value) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING RETURNING key').bind(key, JSON.stringify(value)).first();
  const remove = key => db.prepare('DELETE FROM settings WHERE key=?').bind(key).run();
  const expired = () => error('Grupo cerrado, caducado o no disponible / Groep gesloten, verlopen of niet beschikbaar', 404);
  const memberFilter = "key>=? AND key<? AND json_extract(value,'$.groupId')=?";
  if (teacher) {
    if (b.action === 'create') {
      const label = typeof b.label === 'string' ? b.label.trim() : '';
      const duration = Number(b.days);
      if (!label || label.length > 60 || /[\u0000-\u001f]/u.test(label) || !Number.isInteger(duration) || duration < 1 || duration > MAX_GROUP_DAYS || b.confirmed !== true)
        throw error('Indica el grupo, la duración y confirma los acuerdos de acceso / Geef de groep en de duur op en bevestig de toegangsafspraken');
      const id = hex(12), invitation = id + '.' + hex(16), accessKey = hex(24);
      const group = {id, label, expiresAt: now + duration * DAY, closed: false,
        invitationHash: await pinHash('progress-invite:' + invitation), accessHash: await pinHash('progress-teacher:' + id + ':' + accessKey)};
      if (!await putNew(groupKey(id), group)) throw error('Inténtalo de nuevo / Probeer opnieuw', 409);
      return json(201, {group: publicGroup(group), invitation, accessKey});
    }
    if (!['list', 'close'].includes(b.action)) throw error('Acción no válida / Ongeldige actie');
    const group = await getGroup(b.id);
    // A general panel session cannot read other groups. There is no global directory.
    if (!group || !/^[0-9a-f]{48}$/.test(b.accessKey || '') ||
        !equal(await pinHash('progress-teacher:' + b.id + ':' + b.accessKey), group.accessHash)) throw expired();
    if (b.action === 'close') {
      await remove(groupKey(group.id));
      await db.prepare('DELETE FROM settings WHERE ' + memberFilter).bind(lower, upper, group.id).run();
      return json(200, {closed: true});
    }
    if (group.expiresAt <= now) throw expired();
    const after = typeof b.after === 'string' && /^[0-9]{3,20}$/.test(b.after) ? memberKey(b.after) : lower;
    const rows = (await db.prepare('SELECT key,value FROM settings WHERE ' + memberFilter + ' AND key>? ORDER BY key LIMIT ?')
      .bind(lower, upper, group.id, after, PAGE + 1).all()).results;
    const members = [];
    // Read one permitted profile at a time: its raw data never goes to the teacher.
    for (const row of rows.slice(0, PAGE)) {
      const studentCode = row.key.slice(lower.length), membership = JSON.parse(row.value);
      const head = await read('learner-head:' + studentCode);
      let profile = null, available = true;
      if (head) {
        try {
          const object = await env.BUCKET.get(head.objectKey);
          if (!object) throw Error();
          profile = JSON.parse(await object.text());
          if (profile?.code !== studentCode) throw Error();
        } catch { available = false; profile = null; }
      }
      const current = await read(row.key);
      if (current?.id !== membership.id) continue; // Revoked or changed while loading.
      members.push({studentCode, synced: !!profile, available, ...activitySummary(profile, membership.joinedAt, now)});
    }
    if (!await getGroup(group.id)) throw expired();
    return json(200, {group: publicGroup(group), members, next: rows.length > PAGE ? rows[PAGE - 1].key.slice(lower.length) : null});
  }
  const key = memberKey(claims.studentCode), member = await read(key);
  if (b.action === 'leave') {
    await remove(key);
    return json(200, {group: null});
  }
  if (b.action === 'status') {
    const group = member ? await getGroup(member.groupId) : null;
    return json(200, {group: group?.expiresAt > now ? publicGroup(group) : null,
      from: group?.expiresAt > now ? format(member.joinedAt) : null});
  }
  if (b.action !== 'join' || b.informed !== true) throw error('Confirma qué se comparte / Bevestig welke gegevens worden gedeeld');
  const invitation = typeof b.invitation === 'string' ? b.invitation.trim() : '';
  if (!/^[0-9a-f]{24}\.[0-9a-f]{32}$/.test(invitation)) throw expired();
  const [id] = invitation.split('.'), group = await getGroup(id);
  if (!group || group.expiresAt <= now || !equal(await pinHash('progress-invite:' + invitation), group.invitationHash)) throw expired();
  if (member) {
    const former = await getGroup(member.groupId);
    if (former?.expiresAt > now && member.groupId !== id) throw error('Sal del grupo anterior antes de entrar en otro / Verlaat eerst je vorige groep', 409);
    if (member.groupId === id) return json(200, {group: publicGroup(group), from: format(member.joinedAt)});
    await db.prepare('DELETE FROM settings WHERE key=? AND value=?').bind(key, JSON.stringify(member)).run();
  }
  const joined = {id: hex(16), groupId: id, joinedAt: now};
  if (!await putNew(key, joined)) throw error('Comprueba tu grupo actual antes de volver a intentarlo / Controleer eerst je huidige groep', 409);
  return json(201, {group: publicGroup(group), from: format(joined.joinedAt)});
}
