import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleLibraryRequest} from '../lib/biblioteca-api.mjs';
import {activitySummary} from '../lib/class-progress.mjs';
const date = value => new Date(value).toISOString();
const day = 86400000;
function attempt(studentCode,id,at,extra={}) {
  return {id,studentCode,completedAt:date(at),mode:'practice',score:1,total:1,items:[{correct:true,cardId:'F01',selectedText:'private-reply'}],...extra};
}
test('class summary limits time and projects only allowed learning data',()=>{
  const now=Date.parse('2026-12-07T21:00:00Z'),code='801234567',cutoff=now-day*3;
  const exam=attempt(code,'exam-001',now-day,{blockId:'A1-01',reflection:'private-reflection'});
  const profile={code,name:'private-name',lessons:{F01:{studiedAt:date(now-day)},F02:{openedAt:date(now-day)},F03:{studiedAt:date(cutoff-day)}},
    attempts:[exam],practice:[exam,attempt(code,'audio-001',now-day,{mode:'audio'}),attempt(code,'verbs-001',now-day,{items:[{id:'verb-present',correct:true}]}),attempt(code,'normal-001',now-day),attempt(code,'old-01',cutoff-1)],
    learningEvents:[{kind:'review',createdAt:date(now-day),payload:{type:'answer',domain:'vocabulary',deckId:'v-rutina',reply:'private-vocab'}},
      {kind:'scenario',createdAt:date(now-day),payload:{source:'conjugador-aleatorio',correct:false,response:'private-verb'}},
      {kind:'work',id:'design-1',createdAt:date(now-day),payload:{key:'design-1',status:'ready',note:'private-work'}},{kind:'work',id:'design-revision',createdAt:date(now-day+1),payload:{key:'design-1',status:'submitted'}},
      {kind:'review',createdAt:date(now-day),payload:{type:'answer',domain:'vocabulary',deckId:'v-private-label'}},{kind:'work',createdAt:date(now-day),payload:{status:'draft',note:'private-draft'}}],
    examDraft:{token:'private-draft'}};
  const r=activitySummary(profile,cutoff,now);
  assert.deepEqual(r.counts,{studied:1,practice:1,conjugation:2,listening:1,vocabulary:2,tests:1,designs:1});
  assert.equal(r.latestDay,'2026-12-06');assert.deepEqual(r.topics,['F01']);assert.deepEqual(r.decks,['v-rutina']);assert.deepEqual(r.passed,['A1-01']);
  assert.deepEqual(r.tests,[{date:'2026-12-06',block:'A1-01',score:1,total:1}]);
  assert.doesNotMatch(JSON.stringify(r),/private|801234567|selectedText|reflection/);
});
test('group progress is off by default, then isolated, prospective, and revocable after enrolment',async()=>{
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_loud_landau.sql',import.meta.url),'utf8'));
  const DB={prepare(sql){const stmt=sqlite.prepare(sql);let args;const q={bind(...values){args=values;return q;},async first(){return stmt.get(...args)||null;},async all(){return {results:stmt.all(...args)};},async run(){return stmt.run(...args);}};return q;}};
  const files=new Map(),reads=[];
  const BUCKET={async put(k,v){files.set(k,v);},async get(k){reads.push(k);return files.has(k)?{text:async()=>files.get(k)}:null;}};
  const env={DB,BUCKET,BIBLIO_SECRET:'fake-class-progress-secret',BIBLIO_FRONTEND_ORIGIN:'https://test-frontend.example',BIBLIO_OWNER_ID:'fake-owner'};
  const now=Date.now, current=now();
  Date.now=()=>current;
  async function call(path, body, token, identity, origin=env.BIBLIO_FRONTEND_ORIGIN){
    const r=await handleLibraryRequest(new Request('https://test-backend.example/api'+path,{method:body?'POST':'GET',
      headers:{Origin:origin,...token?{Authorization:'Bearer '+token}:{},'Content-Type':'application/json'},
      ...(body?{body:JSON.stringify(body)}:{})}),env,identity);
    assert.equal(r.headers.get('Cache-Control'),'no-store');
    return {status:r.status,data:await r.json()};
  }
  async function learner(code){const r=await call('/learner/register',{studentCode:code,password:'synthetic-learner-password'});assert.equal(r.status,200);return r.data.token;}
  try {
    assert.deepEqual((await call('/progress/available')).data,{enabled:false});
    assert.equal((await call('/progress/teacher',{action:'create'})).status,503);
    const owner={userId:'fake-owner'}, siteOrigin='https://test-backend.example';
    const oldPassword='synthetic-former-teacher-password', password='synthetic-teacher-password';
    assert.equal((await call('/teacher/setup',{password:oldPassword},undefined,owner)).status,200);
    env.BIBLIO_PANEL_CREDENTIAL=sqlite.prepare('SELECT value FROM settings WHERE key=?').get('teacher-password').value;
    const former=(await call('/teacher/session',{password:oldPassword})).data.token;
    assert.ok(former);
    env.BIBLIO_GROUP_PROGRESS_PILOT_APPROVED='true';
    assert.deepEqual((await call('/progress/available')).data,{enabled:false});
    assert.equal((await call('/teacher/setup',{password},undefined,owner)).status,403);
    assert.equal((await call('/teacher/setup',{password},former,{userId:'another-user'},siteOrigin)).status,403);
    assert.equal((await call('/teacher/setup',{password},undefined,owner,siteOrigin)).status,200);
    assert.deepEqual((await call('/progress/available')).data,{enabled:true});
    assert.equal((await call('/teacher/session',null,former)).status,401);
    assert.equal((await call('/teacher/session',{password:oldPassword})).status,401);
    const t=(await call('/teacher/session',{password})).data.token;
    const a=await learner('809981001'),b=await learner('809981002'),c=await learner('809981003');
    const create={action:'create',days:30,label:'Grupo A',confirmed:true};
    assert.equal((await call('/progress/teacher',create)).status,401);
    assert.equal((await call('/progress/teacher',{...create,confirmed:false},t)).status,400);
    const ga=(await call('/progress/teacher',create,t)).data,gb=(await call('/progress/teacher',{...create,label:'Grupo B'},t)).data;
    const request={action:'list',id:ga.group.id,accessKey:ga.accessKey};
    assert.equal((await call('/progress/teacher',request,a)).status,403);
    assert.equal((await call('/progress/teacher',{...request,accessKey:gb.accessKey},t)).status,404);
    assert.equal((await call('/progress/learner',{action:'join',invitation:ga.invitation},a)).status,400);
    assert.equal((await call('/progress/learner',{action:'join',invitation:ga.invitation,informed:true},a)).status,201);
    assert.equal((await call('/progress/learner',{action:'join',invitation:gb.invitation,informed:true},b)).status,201);
    assert.equal((await call('/progress/learner',{action:'join',invitation:gb.invitation,informed:true},a)).status,409);
    assert.equal((await call('/progress/learner',{action:'status'},a)).data.group.id,ga.group.id);
    assert.equal((await call('/progress/learner',{action:'status'},c)).data.group,null);
    const reset={studentCode:'809981003',password:'synthetic-new-account-password'};
    assert.equal((await call('/learner/reset',reset,t)).status,403);
    assert.equal((await call('/learner/reset',reset,t,owner)).status,403);
    assert.equal((await call('/learner/reset',reset,undefined,{userId:'another-user'},siteOrigin)).status,403);
    assert.equal((await call('/learner/reset',{studentCode:'801000444',password:'synthetic-new-account-password'},undefined,owner,siteOrigin)).status,404);
    assert.equal((await call('/progress/teacher',request,t)).data.members[0].synced,false);
    Date.now=()=>current+10;
    for(const [code,token] of [['809981001',a],['809981002',b],['809981003',c]]){
      const profile={id:'fontys-'+code,code,name:'private-name',updatedAt:date(current+10),
        lessons:{F01:{studiedAt:date(current+1)},F02:{studiedAt:date(current-1)}},
        attempts:[attempt(code,'recent-test',current+2,{blockId:'A1-01',reflection:'private-reflection'}),attempt(code,'prejoin-test',current-1,{blockId:'B2-01'})],practice:[]};
      assert.equal((await call('/learner/profile',{profile},token)).status,200);
    }
    reads.length=0;
    const list=await call('/progress/teacher',request,t);assert.equal(list.status,200);
    assert.deepEqual(list.data.members.map(x=>x.studentCode),['809981001']);
    assert.equal(reads.length,1);
    assert.equal(list.data.members[0].counts.tests,1);
    assert.doesNotMatch(JSON.stringify(list.data),/prejoin|private|B2-01|F02|809981002|809981003|accessHash|invitation/);
    await call('/progress/learner',{action:'leave'},a);
    assert.deepEqual((await call('/progress/teacher',request,t)).data.members,[]);
    assert.equal((await call('/learner/profile',null,a)).data.profile.attempts.length,2);
    assert.equal((await call('/learner/reset',reset,undefined,owner,siteOrigin)).status,200);
    assert.equal((await call('/learner/profile',null,c)).status,401);
    const newLearner=(await call('/learner/session',reset)).data.token;
    assert.equal((await call('/learner/profile',null,newLearner)).data.profile.attempts.length,2);
    Date.now=()=>current+31*day;
    assert.equal((await call('/progress/teacher',request,t)).status,403); // Teacher session also timed out.
    const renewed=(await call('/teacher/session',{password:'synthetic-teacher-password'})).data.token;
    assert.equal((await call('/progress/teacher',request,renewed)).status,404);
    assert.equal((await call('/progress/teacher',{...request,action:'close'},renewed)).status,200);
  } finally {Date.now=now;sqlite.close();}
});
