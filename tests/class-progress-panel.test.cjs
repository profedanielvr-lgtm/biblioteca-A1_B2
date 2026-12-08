const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const {teacher,learner,result,demo}=require('../modules/class-progress.js');
test('teacher sees an explicit fictitious demo when live reporting is disabled',async()=>{
 const {document}=parseHTML('<main><h1>Administración</h1></main>');
 const before=global.document;global.document=document;
 try {
   const main=document.querySelector('main'),calls=[];
   teacher(main,'es',async path=>{calls.push(path);return {enabled:false};});
   await new Promise(resolve=>setImmediate(resolve));
   assert.match(main.querySelector('[data-cp-status]').textContent,/datos reales aún no está activado/);
   assert.equal(main.querySelector('[data-cp-forms]').hidden,true);
   main.querySelector('[data-cp-demo]').onclick();
   assert.match(main.querySelector('[data-cp-data]').textContent,/ficticio/);
   assert.match(main.querySelector('[data-cp-data]').textContent,/8 \/ 10/);
   assert.deepEqual(calls,['/progress/available']);
 } finally {global.document=before;}
});
test('personal account does not request membership when real sharing is disabled',async()=>{
 const {document}=parseHTML('<main></main>');
 const before=global.document;global.document=document;
 try{
  const calls=[],main=document.querySelector('main');
  learner(main,'nl',async path=>{calls.push(path);return {enabled:false};},true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(main.querySelector('#class-progress-learner').hidden,true);
  assert.deepEqual(calls,['/progress/available']);
 }finally{global.document=before;}
});
test('teacher view localizes and escapes names without interpreting markup',()=>{
 const data=demo();data.group.label='<img src=x onerror=alert(1)>';
 const html=result(data,'nl');
 assert.match(html,/Laatste 30 dagen/);
 assert.match(html,/&lt;img/);
 assert.doesNotMatch(html,/<img|href=.*onerror/);
});
