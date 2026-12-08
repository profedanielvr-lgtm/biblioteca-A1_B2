// Portable equivalent of build.py for environments without a Python runtime.
const fs=require('node:fs'),path=require('node:path');
const {zipSync}=require('fflate');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),write=(p,s)=>fs.writeFileSync(path.join(root,p),s);
// Data and PDF engine are generated offline, then bundled into the web and standalone files.
require('./generate-verb-paradigms.cjs');
const pdfBundle=fs.readFileSync(path.join(root,'node_modules/jspdf/dist/jspdf.umd.min.js'),'utf8');
write('modules/vendor-jspdf.js','/*! jsPDF 4.2.1 · MIT license · Copyright (c) James Hall, yWorks GmbH; see docs/THIRD-PARTY-LICENSES.md */\n'+pdfBundle);
const data=JSON.parse(read('content/catalog.json'));
const version={id:'2026.12.08-progress-download',builtAt:new Date().toISOString().replace(/\.\d{3}Z$/,'+00:00')};
write('content/version.js','window.BIBLIO_BUILD = '+JSON.stringify(version)+';');
write('content/catalog.js','window.GRAMMAR = '+JSON.stringify(data).replace(/<\/script/g,'<\\/script')+';');
const csvCell=x=>/[",\r\n]/.test(String(x))?'"'+String(x).replace(/"/g,'""')+'"':String(x);
const rows=[['id','nivel','categoria','tema','PCIC','Kennisbasis'],...data.cards.map(c=>[c.id,c.level,c.curriculum?.category||'',c.title.es,c.curriculum?.pcic?.url||'',(c.curriculum?.knowledgeBasis||[]).join(';')])];
write('content/crosswalk.csv',rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n');
const stamp=version.builtAt.replace(/[:+]/g,'');
const shell=read('template.html').replace(/(href|src)="((?:styles|modules|content)\/[^"?]+\.(?:css|js))"/g,(_,attr,p)=>attr+'="'+p+'?v='+stamp+'"');
write('index.html',shell);
const standalone=shell.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,p)=>'<style>'+read(p.split('?')[0])+'</style>')
 .replace('src="media/logo-sp.png"','src="data:image/png;base64,'+fs.readFileSync(path.join(root,'media/logo-sp.png')).toString('base64')+'"')
 .replace(/<script src="([^"]+)"><\/script>/g,(_,p)=>'<script>'+read(p.split('?')[0]).replace(/<\/script/gi,'<\\/script')+'</script>');
write('La-Biblioteca.html',standalone);
fs.mkdirSync(path.join(root,'downloads'),{recursive:true});
write('downloads/La-Biblioteca.zip',zipSync({'La-Biblioteca.html':Buffer.from(standalone,'utf8')},{level:9,mtime:new Date(version.builtAt)}));
console.log('Built '+data.cards.length+' lessons; '+version.id);
