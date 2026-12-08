(function(root) {
'use strict';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fields = [
  ['studied','Temas estudiados','Bestudeerde onderwerpen'], ['practice','Intentos de práctica','Oefenpogingen'],
  ['conjugation','Respuestas o intentos de conjugación','Vervoegingsantwoorden of -pogingen'], ['listening','Intentos de escucha','Luisterpogingen'],
  ['vocabulary','Respuestas de vocabulario','Woordenschatantwoorden'], ['tests','Pruebas formativas','Formatieve toetsen'],
  ['designs','Propuestas didácticas preparadas','Voorbereide lesvoorstellen']
];
const translate = lang => (es,nl) => lang === 'nl' ? nl : es;
const date = value => !value || !Number.isFinite(Date.parse(value)) ? '—' :
  new Intl.DateTimeFormat('nl-NL',{dateStyle:'medium',timeZone:'Europe/Amsterdam'}).format(new Date(value));
function table(headers, rows, caption) {
  return '<div class="table-scroll"><table><caption>'+esc(caption)+'</caption><thead><tr>'+
    headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map(value=>'<td>'+esc(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const count = x => Number.isSafeInteger(x) && x >= 0 ? x : 0;
function detail(member, lang) {
  const tr = translate(lang);
  if (!member.available) return '<p>'+tr('No se pudo leer el progreso sincronizado. Vuelve a cargar el grupo.','Gesynchroniseerde voortgang kon niet worden gelezen. Laad de groep opnieuw.')+'</p>';
  if (!member.synced) return '<p>'+tr('La cuenta aún no ha sincronizado ningún perfil.','Dit account heeft nog geen profiel gesynchroniseerd.')+'</p>';
  if (!member.latestDay) return '<p>'+tr('No hay actividad compartida en este periodo.','Geen gedeelde activiteit in deze periode.')+'</p>';
  const labels=fields.map(([,es,nl])=>tr(es,nl));
  const types = member.timeline.flatMap(row=>fields.filter(([k])=>count(row[k])).map(([k,es,nl])=>[date(row.date),tr(es,nl),count(row[k])]));
  const activity = table([tr('Fecha','Datum'),tr('Actividad','Activiteit'),tr('Cantidad','Aantal')],types,tr('Actividad por día','Activiteit per dag'));
  const tests = member.tests.length ? table([tr('Fecha','Datum'),tr('Bloque','Blok'),tr('Resultado','Resultaat')],member.tests.map(t=>[date(t.date),t.block||'—',count(t.score)+' / '+count(t.total)]),tr('Resultados de las últimas 25 pruebas','Resultaten van de laatste 25 toetsen')) : '';
  const c = root.GRAMMAR?.cards || [], decks = root.BIBLIO_VOCABULARY?.decks || [];
  const title = (rows,id)=>rows.find(x=>x.id===id)?.title?.[lang] || rows.find(x=>x.id===id)?.title?.es || id;
  return '<dl class="group-totals">'+fields.map(([k],i)=>'<div><dt>'+esc(labels[i])+'</dt><dd>'+count(member.counts[k])+'</dd></div>').join('')+'</dl>'+
    (member.topics.length?'<p><strong>'+tr('Temas trabajados','Geoefende onderwerpen')+':</strong> '+esc(member.topics.map(x=>title(c,x)).join(' · '))+'</p>':'')+
    (member.decks.length?'<p><strong>'+tr('Mazos de vocabulario','Woordenschatsets')+':</strong> '+esc(member.decks.map(x=>title(decks,x)).join(' · '))+'</p>':'')+
    (member.passed?.length?'<p><strong>'+tr('Bloques superados en este periodo','Blokken behaald in deze periode')+':</strong> '+esc(member.passed.join(' · '))+'</p>':'')+activity+tests;
}
function result(result, lang) {
  const tr=translate(lang), list = result.members || [];
  return '<h3>'+esc(result.group.label)+'</h3><p class="meta">'+tr('Últimos 30 días, solo desde que cada alumno se incorporó.','Laatste 30 dagen, pas vanaf deelname per student.')+
    (result.group.expiresAt?' · '+tr('Hasta ','Tot ')+date(result.group.expiresAt):'')+'</p>'+
    (!list.length?'<p>'+tr('Aún no hay alumnos en esta página del grupo.','Er staan nog geen studenten op deze groepspagina.')+'</p>':
      list.map(m=>'<details class="panel group-student"><summary><strong>'+esc(m.studentCode)+'</strong> · '+(m.latestDay?
        tr('Última actividad: ','Laatste activiteit: ')+date(m.latestDay):tr('Sin actividad disponible','Geen activiteit beschikbaar'))+
        '</summary>'+detail(m,lang)+'</details>').join(''));
}
function demo() {
  return {group:{label:'Grupo de ejemplo / Voorbeeldgroep',expiresAt:null},members:[
    {studentCode:'Alumno A (ficticio)',available:true,synced:true,latestDay:'2026-12-07',
      counts:{studied:2,practice:5,conjugation:3,listening:1,vocabulary:8,tests:1,designs:0},topics:['F01'],decks:[],
      timeline:[{date:'2026-12-07',studied:2,vocabulary:8,tests:1},{date:'2026-12-06',practice:5,conjugation:3,listening:1}],
      tests:[{date:'2026-12-07',block:'A1-01',score:8,total:10}]},
    {studentCode:'Alumno B (ficticio)',available:true,synced:false,latestDay:null}]};
}
function teacher(main, lang, request) {
  if (main.querySelector('#class-progress-teacher')) return;
  const tr = translate(lang), pane = document.createElement('section');
  pane.id='class-progress-teacher'; pane.className='panel class-progress';
  pane.innerHTML='<h2>'+tr('Seguimiento del grupo','Groepsvoortgang')+'</h2>'+
    '<p>'+tr('Consulta qué practicó cada alumno y sus resultados. No se muestran búsquedas, visitas sin actividad, borradores ni respuestas literales. Esto no es una nota oficial.','Bekijk wat elke student oefende en de resultaten. Geen zoekopdrachten, passieve bezoeken, concepten of letterlijke antwoorden. Dit is geen officieel cijfer.')+'</p>'+
    '<p role="status" data-cp-status>'+tr('Comprobando disponibilidad…','Beschikbaarheid controleren…')+'</p>'+
    '<button type="button" data-cp-demo>'+tr('Ver ejemplo con datos ficticios','Voorbeeld met fictieve gegevens')+'</button>'+
    '<div data-cp-forms hidden><details><summary>'+tr('Crear grupo de seguimiento','Volggroep aanmaken')+'</summary>'+
    '<form data-cp-create><label>'+tr('Nombre del grupo (sin datos de alumnos)','Groepsnaam (zonder studentgegevens)')+'<input name="label" maxlength="60" required></label>'+
    '<label>'+tr('Duración en días (máximo 90)','Duur in dagen (maximaal 90)')+'<input name="days" type="number" min="1" max="90" value="60" required></label>'+
    '<label><input type="checkbox" name="confirmed" required> '+tr('Se han acordado la finalidad, los accesos y la duración con la institución.','Doel, toegang en duur zijn met de opleiding afgesproken.')+'</label>'+
    '<button type="submit">'+tr('Crear grupo','Groep aanmaken')+'</button></form></details>'+
    '<form data-cp-open><label>'+tr('Clave docente del grupo (no es la invitación)','Docentsleutel van de groep (niet de uitnodiging)')+
    '<input name="key" type="password" maxlength="73" required autocomplete="off"></label>'+
    '<button type="submit">'+tr('Consultar progreso','Voortgang bekijken')+'</button></form>'+
    '<div data-cp-credentials></div></div><div data-cp-data></div><div data-cp-pages></div>';
  (main.querySelector('#history-results') || main.firstElementChild)?.before(pane);
  if(!pane.parentElement)main.append(pane);
  const status = pane.querySelector('[data-cp-status]'), shown = pane.querySelector('[data-cp-data]'), forms = pane.querySelector('[data-cp-forms]');
  const pages = pane.querySelector('[data-cp-pages]'), generated = pane.querySelector('[data-cp-credentials]');
  const open = pane.querySelector('[data-cp-open]'), create = pane.querySelector('[data-cp-create]');
  let credentials = null, page = null, next = null, previous = [];
  let generation = 0;
  const api = (path, data) => data ? request('/progress/'+path,data,'teacher') : request('/progress/'+path);
  pane.querySelector('[data-cp-demo]').onclick=()=>{generation++;pages.replaceChildren();shown.innerHTML=result(demo(),lang);status.textContent=tr('Ejemplo. Ningún dato es real.','Voorbeeld. Geen echte gegevens.');};
  function showPages() {
    pages.innerHTML='<button type="button" data-cp-refresh>'+tr('Actualizar','Vernieuwen')+'</button> '+
      (previous.length?'<button type="button" data-cp-prev>'+tr('Anterior','Vorige')+'</button> ':'')+
      (next?'<button type="button" data-cp-next>'+tr('Siguiente','Volgende')+'</button> ':'')+
      '<button type="button" data-cp-close>'+tr('Cerrar grupo de seguimiento','Volggroep sluiten')+'</button>';
    pages.querySelector('[data-cp-refresh]').onclick=()=>load(page,previous);
    if(next)pages.querySelector('[data-cp-next]').onclick=()=>load(next,[...previous,page]);
    if(previous.length)pages.querySelector('[data-cp-prev]').onclick=()=>load(previous.at(-1),previous.slice(0,-1));
    pages.querySelector('[data-cp-close]').onclick=async()=>{
      if(!root.confirm(tr('¿Cerrar este grupo y dejar de ver los resúmenes? No se borra el progreso de los alumnos.','Deze groep sluiten en samenvattingen stoppen? De voortgang van studenten blijft bewaard.')))return;
      ++generation;
      shown.replaceChildren();pages.replaceChildren();generated.replaceChildren();
      try{await api('teacher',{action:'close',...credentials});credentials=null;status.textContent=tr('Grupo cerrado.','Groep gesloten.');}
      catch(e){status.textContent=e.message;}
    };
  }
  async function load(after, trail) {
    const req = ++generation, access = credentials;
    shown.replaceChildren(); pages.replaceChildren();
    status.textContent=tr('Consultando el grupo…','Groep ophalen…');
    try {
      const data = await api('teacher',{action:'list',...access,after});
      if(req!==generation||!pane.isConnected)return;
      page=after;previous=trail;next=data.next;
      shown.innerHTML=result(data,lang);showPages();
      status.textContent=tr('Grupo actualizado.','Groep bijgewerkt.');
    } catch(e) {if(req===generation)status.textContent=e.message;}
  }
  create.onsubmit=async e=>{
    e.preventDefault(); const b=create.querySelector('button');b.disabled=true;const req=++generation;
    try{
      const data=await api('teacher',{action:'create',label:create.elements.label.value,days:Number(create.elements.days.value),confirmed:create.elements.confirmed.checked});
      if(req!==generation||!pane.isConnected)return;
      const {id}=data.group;
      credentials={id,accessKey:data.accessKey};
      generated.innerHTML='<p><strong>'+tr('Para el alumnado, comparte solo esta invitación','Deel alleen deze uitnodiging met studenten')+'</strong></p><code>'+esc(data.invitation)+'</code>'+
      '<p><strong>'+tr('Solo para el docente, guarda esta clave en un lugar seguro. Solo se muestra al crear el grupo.','Alleen voor de docent: bewaar deze sleutel veilig. Je ziet hem alleen bij het aanmaken.')+'</strong></p><code>'+esc(id+'.'+data.accessKey)+'</code>';
      create.reset();await load(null,[]);
    }catch(error){if(req===generation)status.textContent=error.message;}finally{b.disabled=false;}
  };
  open.onsubmit=e=>{
    e.preventDefault();
    const [id,accessKey,...rest]=open.elements.key.value.trim().split('.');
    if(rest.length||!/^[a-f0-9]{24}$/.test(id||'')||!/^[a-f0-9]{48}$/.test(accessKey||'')){
      ++generation;credentials=null;shown.replaceChildren();pages.replaceChildren();generated.replaceChildren();
      status.textContent=tr('La clave docente no tiene el formato esperado.','De docentsleutel heeft niet het juiste formaat.');return;
    }
    credentials={id,accessKey};open.reset();generated.replaceChildren();load(null,[]);
  };
  api('available').then(x=>{
    if(!pane.isConnected)return;
    forms.hidden=!x.enabled;
    if(generation===0)status.textContent=x.enabled?'':tr('Vista de demostración. El seguimiento con datos reales aún no está activado.','Demonstratie. Voortgang delen met echte gegevens is nog niet ingeschakeld.');
  }).catch(()=>{if(generation===0)status.textContent=tr('Solo está disponible el ejemplo de prueba.','Alleen het testvoorbeeld is beschikbaar.');});
}
function learner(main,lang,request,loggedIn) {
  const tr=translate(lang),pane=document.createElement('section');
  pane.id='class-progress-learner';pane.className='panel class-progress';pane.hidden=true;
  pane.innerHTML='<h2>'+tr('Compartir mi progreso de grupo','Mijn groepsvoortgang delen')+'</h2><p>'+
    tr('Tu docente podrá ver tu código, actividades de aprendizaje y puntuaciones mientras estés en el grupo. Solo cuenta lo que hagas a partir de tu incorporación y se sincronice en tu cuenta. No se muestran búsquedas, borradores ni respuestas literales. Puedes salir sin perder tu historial.','Je docent ziet je code, leeractiviteiten en scores zolang je deelneemt. Alleen gesynchroniseerde activiteiten vanaf je deelname tellen mee. Geen zoekopdrachten, concepten of letterlijke antwoorden. Je kunt vertrekken zonder je geschiedenis te verliezen.')+
    '</p><p role="status"></p><div data-cp-learner-body></div>';
  main.append(pane);
  const status=pane.querySelector('[role=status]'), box=pane.querySelector('[data-cp-learner-body]');
  const call=(action, data={})=>request('/progress/learner',{action,...data});
  function render(current){
    if(!pane.isConnected)return;
    if(current.group){
      box.innerHTML='<p><strong>'+esc(current.group.label)+'</strong> · '+tr('Hasta ','Tot ')+date(current.group.expiresAt)+'</p>'+
      '<button type="button">'+tr('Salir y dejar de compartir','Vertrekken en stoppen met delen')+'</button>';
      box.querySelector('button').onclick=async e=>{
        const b=e.currentTarget;b.disabled=true;
        try{await call('leave');render({});status.textContent=tr('Ya no compartes con este grupo.','Je deelt niet meer met deze groep.');}
        catch(error){status.textContent=error.message;b.disabled=false;}
      };
    }else{
      box.innerHTML='<form><label>'+tr('Invitación que te dio el docente','Uitnodiging van je docent')+'<input name="invitation" maxlength="57" required autocomplete="off"></label>'+
       '<label><input type="checkbox" name="informed" required> '+tr('Entiendo qué verá mi docente y quiero incorporarme al grupo.','Ik begrijp wat mijn docent ziet en wil aan deze groep deelnemen.')+'</label>'+
       '<button type="submit">'+tr('Entrar al grupo','Deelnemen aan de groep')+'</button></form>';
      const form=box.querySelector('form');
      form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;
        try{render(await call('join',{invitation:form.elements.invitation.value,informed:form.elements.informed.checked}));status.textContent=tr('Te incorporaste al grupo.','Je neemt deel aan de groep.');}
        catch(error){status.textContent=error.message;b.disabled=false;}
      };
    }
  }
  request('/progress/available').then(x=>{
    if(!x.enabled||!pane.isConnected)return;
    pane.hidden=false;
    if(!loggedIn){status.textContent=tr('Entra en tu cuenta personal arriba para vincularte a un grupo.','Meld je hierboven aan met je eigen account om deel te nemen.');return;}
    call('status').then(render).catch(e=>{status.textContent=e.message;});
  }).catch(()=>{});
}
const api={teacher,learner,result,demo};
root.BiblioClassProgress=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
