import {LibreDwg,createModule} from '@mlightcad/libredwg-web/lib/libredwg.js';
import {parseSkp} from 'openskp';
import {gunzipSync} from 'fflate';
import ACI from './aci.json';
import {leeMax,leeFbx,esOle} from './max.js';

const TIPOS={LINE:'Línea',LWPOLYLINE:'Polilínea',POLYLINE2D:'Polilínea 2D',POLYLINE3D:'Polilínea 3D',CIRCLE:'Círculo',ARC:'Arco',ELLIPSE:'Elipse',SPLINE:'Spline (curva)',POINT:'Punto',TEXT:'Texto de una línea',MTEXT:'Texto múltiple',ATTDEF:'Definición de atributo',INSERT:'Bloque insertado',HATCH:'Achurado',DIMENSION:'Cota',LEADER:'Directriz',MULTILEADER:'Directriz múltiple',MLINE:'Multilínea',XLINE:'Línea auxiliar infinita',RAY:'Rayo',SOLID:'Sólido 2D','3DFACE':'Cara 3D','3DSOLID':'Sólido 3D',REGION:'Región',IMAGE:'Imagen insertada',WIPEOUT:'Máscara (wipeout)',ACAD_TABLE:'Tabla',TOLERANCE:'Tolerancia',MESH:'Malla',OLE2FRAME:'Objeto OLE pegado',PDFUNDERLAY:'PDF de fondo'};
const UN={0:'Sin unidad',1:'Pulgadas',2:'Pies',4:'Milímetros',5:'Centímetros',6:'Metros',7:'Kilómetros',14:'Decímetros'};
const AM={1:25.4,2:304.8,4:1,5:10,6:1000,7:1e6,14:100};
const LW=[0,5,9,13,15,18,20,25,30,35,40,50,53,60,70,80,90,100,106,120,140,158,200,211];
const VER={AC1009:'R12',AC1012:'R13',AC1014:'R14',AC1015:'2000',AC1018:'2004',AC1021:'2007',AC1024:'2010',AC1027:'2013',AC1032:'2018 o posterior'};
const COTA=['Lineal','Alineada','Angular','Diámetro','Radio','Angular (3 puntos)','Ordenada'];
const lw=i=>i===31?'Predeterminado':i===29?'PorCapa':i===30?'PorBloque':LW[i]!=null?(LW[i]/100).toFixed(2)+' mm':'—';
const hex=n=>'#'+(n&0xffffff).toString(16).padStart(6,'0');
const norm=s=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const inc=(o,k,n=1)=>{o[k]=(o[k]||0)+n};
const limpia=s=>String(s||'').replace(/\\U\+([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/%%d/gi,'°').replace(/%%c/gi,'Ø').replace(/%%p/gi,'±').replace(/%%[uo]/gi,'')
 .replace(/\\\\/g,'\u0001').replace(/\\S([^;]*?)[\^#\/]([^;]*);/g,'$1/$2').replace(/\\[ACFHQTWfacp][^;\\{}]*;/g,'').replace(/\\P|\\N|\n/g,' ').replace(/\\~/g,' ').replace(/\\[LlOoKkX]/g,'').replace(/[{}]/g,'').replace(/\u0001/g,'\\').replace(/\s+/g,' ').trim();
const fechaJ=j=>{if(!(j>2415021))return'';const d=new Date((j-2440587.5)*864e5);return isNaN(d)?'':d.toISOString().slice(0,16).replace('T',' ')};

let motor;
async function cargaMotor(av){
 if(motor)return motor;
 const r=await fetch(new URL(MOTOR,self.location.href));if(!r.ok)throw Error('No se pudo descargar el motor de DWG ('+r.status+').');
 const total=MOTOR_N,rd=r.body.getReader(),ch=[];let n=0;
 for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;av?.('Descargando el motor de DWG, '+Math.min(99,Math.round(n/total*100))+' %')}
 let t=await new Blob(ch).text();t=JSON.parse(t)[0];
 const b=atob(t),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
 const w=await createModule({wasmBinary:gunzipSync(u),locateFile:f=>f});
 return motor=LibreDwg.createByWasmInstance(w);
}

// Matriz 2D [a,b,c,d,e,f]
const mul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
const MAXC=3e6;
function dibujo(){const g=[];let n=0;return{g,lleno:()=>n>MAXC,seg(c,x1,y1,x2,y2){if(n>MAXC||!isFinite(x1+y1+x2+y2)||Math.abs(x1)>1e12)return;(g[c]??=[]).push(x1,y1,x2,y2);n+=4}}}

async function leeCad(buf,tipo,av){
 const L=await cargaMotor(av);av?.('Leyendo el plano');
 let cod=0;const cw=console.warn;console.warn=(...a)=>{const k=/error code/.test(a[0])&&+a[1];if(k)cod=k;else cw(...a)};
 let p;try{p=L.dwg_read_data(buf,tipo==='DWG'?0:1)}finally{console.warn=cw}
 if(!p)throw Error('El archivo no se pudo leer. Puede estar dañado o ser de una versión no compatible.');
 let db;try{const r=L.convertEx(p);db=r.database||r}finally{try{L.dwg_free(p)}catch{}}
 if(!db?.tables?.LAYER?.entries?.length)throw Error('El archivo está dañado o incompleto: no se encontraron capas ni objetos.');
 const h=db.header||{},T=db.tables,br=T.BLOCK_RECORD.entries;
 const porH={},porN={};for(const b of br){porH[b.handle]=b;porN[b.name]=b}
 const ms=br.find(b=>/^\*model_space$/i.test(b.name));
 const ents=db.entities.filter(e=>e.type!=='ATTRIB'&&!(e.type==='VIEWPORT'));
 const capas=T.LAYER.entries.map(l=>{const ix=Math.abs(l.colorIndex);return{n:l.name,ix,col:ix>0&&ix<256?hex(ACI[ix]):hex(l.color),off:!!l.off||l.colorIndex<0,frozen:!!l.frozen,lock:!!l.locked,plot:tipo==='DXF'||l.plotFlag!==0,lt:l.lineType||'Continuous',lw:lw(l.lineweight),tot:0,enBloques:0,tipos:{}}});
 const ci={};capas.forEach((c,i)=>ci[c.n]=i);
 const idx=n=>{n=n||'0';if(ci[n]==null){ci[n]=capas.length;capas.push({n,ix:7,col:'#ffffff',off:false,frozen:false,lock:false,plot:true,lt:'?',lw:'?',tot:0,enBloques:0,tipos:{}})}return ci[n]};
 const tipos={},textos=[],cotas=[],usos={},dup=new Map();let prop={color:0,lt:0,lw:0,alguna:0},dupN=0,cero=0,atribs=0;
 const cab=new Uint8Array(buf).subarray(0,tipo==='DWG'?6:4000),cs=new TextDecoder('latin1').decode(cab),ver=tipo==='DWG'?cs:(cs.match(/\$ACADVER\s+1\s+(AC\d+)/)||[])[1],viejo=ver<'AC1015';
 if(viejo)capas.forEach(c=>c.lw='—');
 const mide=e=>{if(e.measurement>0)return e.measurement;const a=e.subDefinitionPoint1,b=e.subDefinitionPoint2,k=e.dimensionType&7;if(!a||!b||k>1)return null;const dx=b.x-a.x,dy=b.y-a.y;let v;if(k===1)v=Math.hypot(dx,dy);else{const d=e.definitionPoint,es=[b,a].map(p=>[d.x-p.x,d.y-p.y]).filter(q=>Math.hypot(...q)>1e-9),q=es.find(q=>Math.min(Math.abs(q[0]),Math.abs(q[1]))<1e-6*Math.hypot(...q))||es[0];if(!q)return null;v=Math.abs(dx*q[1]-dy*q[0])/Math.hypot(...q)}return v>0?v:null};
 const texto=(t,e,hh)=>{t=limpia(t);if(t)textos.push({t:t.slice(0,400),capa:e.layer||'0',h:hh||0})};
 for(const e of ents){
  const c=capas[idx(e.layer)],t=TIPOS[e.type]||e.type;c.tot++;inc(c.tipos,t);inc(tipos,t);
  const a=e.colorIndex!==256&&e.colorIndex!=null,b=e.lineType&&!/^bylayer$/i.test(e.lineType),d=!viejo&&e.lineweight!==29&&e.lineweight!=null;
  if(a)prop.color++;if(b)prop.lt++;if(d)prop.lw++;if(a||b||d)prop.alguna++;
  if(e.type==='TEXT')texto(e.text,e,e.textHeight);else if(e.type==='MTEXT')texto(e.text,e,e.textHeight);
  else if(e.type==='MULTILEADER'&&e.textContent)texto(typeof e.textContent==='string'?e.textContent:e.textContent.text,e);
  else if(e.type==='INSERT'){inc(usos,e.name);for(const x of e.attribs||[]){atribs++;texto(x.text?.text??x.text,x,x.text?.textHeight)}}
  else if(e.type==='DIMENSION'){const x=limpia(e.text);cotas.push({tipo:COTA[e.dimensionType&7]||'Cota',valor:mide(e),ang:[2,5].includes(e.dimensionType&7),texto:x==='<>'?'':x,alterada:!!x&&!String(e.text).includes('<>'),capa:e.layer,estilo:e.styleName||''})}
  else if(e.type==='LINE'){const s=e.startPoint,f=e.endPoint,A=[s.x,s.y,s.z||0].map(v=>v.toFixed(3)).join(),B=[f.x,f.y,f.z||0].map(v=>v.toFixed(3)).join();if(A===B)cero++;else{const k=A<B?A+'|'+B:B+'|'+A;if(dup.has(k))dupN++;else dup.set(k,1)}}
 }
 const bloques=[];
 for(const b of br){if(/^\*(model|paper)_space/i.test(b.name))continue;const anon=b.name[0]==='_'||(b.name[0]==='*'&&!(/^\*U/i.test(b.name)&&usos[b.name]));for(const e of b.entities||[])if(!anon)capas[idx(e.layer)].enBloques++;if(!anon)bloques.push({n:b.name[0]==='*'?'Bloque dinámico '+b.name:b.name,usos:usos[b.name]||0,objetos:(b.entities||[]).length,anidado:0})}
 for(const b of br)for(const e of b.entities||[])if(e.type==='INSERT'&&!/^\*(model|paper)/i.test(b.name)){const x=bloques.find(q=>q.n===e.name);if(x)x.anidado++}
 bloques.sort((a,b)=>b.usos-a.usos||a.n.localeCompare(b.n));
 // dibujo
 const D=dibujo(),tx=[];
 const pinta=(es,m,prof,capaP)=>{for(const e of es){if(D.lleno())return;if(e.isVisible===false)continue;
  let c=e.layer==='0'&&capaP!=null?capaP:idx(e.layer),M=m;if(e.extrusionDirection?.z<0&&/^(ARC|CIRCLE|LWPOLYLINE|INSERT|TEXT|POLYLINE2D|SOLID)$/.test(e.type))M=mul(m,[-1,0,0,1,0,0]);
  const P=(x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]],S=(x,y,u,v)=>D.seg(c,...P(x,y),...P(u,v));
  const curva=(f,a,b,n)=>{let q=f(a);for(let i=1;i<=n;i++){const r=f(a+(b-a)*i/n);S(...q,...r);q=r}};
  const poli=(v,cer)=>{for(let i=0;i<v.length-(cer?0:1);i++){const a=v[i],b=v[(i+1)%v.length],k=a.bulge;if(k){const dx=b.x-a.x,dy=b.y-a.y,q=(1-k*k)/(4*k),cx=a.x+dx/2-dy*q,cy=a.y+dy/2+dx*q,r=Math.hypot(a.x-cx,a.y-cy),a0=Math.atan2(a.y-cy,a.x-cx);curva(t=>[cx+r*Math.cos(t),cy+r*Math.sin(t)],a0,a0+4*Math.atan(k),Math.max(4,Math.ceil(Math.abs(Math.atan(k))*10)))}else S(a.x,a.y,b.x,b.y)}};
  switch(e.type){
   case'LINE':S(e.startPoint.x,e.startPoint.y,e.endPoint.x,e.endPoint.y);break;
   case'LWPOLYLINE':poli(e.vertices||[],e.flag&1||e.flag&512);break;
   case'POLYLINE2D':case'POLYLINE3D':poli(e.vertices||[],e.flag&1);break;
   case'CIRCLE':curva(t=>[e.center.x+e.radius*Math.cos(t),e.center.y+e.radius*Math.sin(t)],0,2*Math.PI,32);break;
   case'ARC':{let a=e.startAngle,b=e.endAngle;if(b<=a)b+=2*Math.PI;curva(t=>[e.center.x+e.radius*Math.cos(t),e.center.y+e.radius*Math.sin(t)],a,b,Math.max(4,Math.ceil((b-a)*6)));break}
   case'ELLIPSE':{const j=e.majorAxisEndPoint,r=e.axisRatio;let a=e.startAngle,b=e.endAngle;if(b<=a)b+=2*Math.PI;curva(t=>[e.center.x+j.x*Math.cos(t)-j.y*r*Math.sin(t),e.center.y+j.y*Math.cos(t)+j.x*r*Math.sin(t)],a,b,40);break}
   case'SPLINE':poli(e.fitPoints?.length?e.fitPoints:e.controlPoints||[],e.flag&1);break;
   case'SOLID':case'3DFACE':poli([e.corner1,e.corner2,e.type==='SOLID'?e.corner4:e.corner3,e.type==='SOLID'?e.corner3:e.corner4].filter(Boolean),1);break;
   case'MLINE':{const v=(e.vertices||[]).map(q=>q.vertex);poli(v,e.flags&2);break}
   case'HATCH':for(const b of e.boundaryPaths||[]){if(b.vertices)poli(b.vertices,1);else for(const g of b.edges||[])if(g.type===1)S(g.start.x,g.start.y,g.end.x,g.end.y)}break;
   case'TEXT':case'MTEXT':if(tx.length<4000){const q=e.startPoint||e.insertionPoint,[x,y]=P(q.x,q.y),k=Math.hypot(M[0],M[1]);tx.push({c,x,y,h:(e.textHeight||0)*k,t:limpia(e.text).slice(0,80),r:(e.rotation||0)+Math.atan2(M[1],M[0]),m:e.type==='MTEXT'})}break;
   case'DIMENSION':case'ACAD_TABLE':{const b=porN[e.name]||porH[e.blockRecordHandle];if(b&&prof<7)pinta(b.entities||[],e.type==='DIMENSION'?M:mul(M,[1,0,0,1,e.startPoint?.x||0,e.startPoint?.y||0]),prof+1,c);break}
   case'INSERT':{const b=porN[e.name];if(!b||prof>6)break;const r=e.rotation||0,q=e.insertionPoint,o=b.basePoint||{x:0,y:0},sx=e.xScale||1,sy=e.yScale||1;
    for(let i=0;i<Math.min(e.columnCount||1,60);i++)for(let j=0;j<Math.min(e.rowCount||1,60);j++)pinta(b.entities||[],mul(mul(M,[Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),q.x,q.y]),mul([1,0,0,1,i*(e.columnSpacing||0),j*(e.rowSpacing||0)],[sx,0,0,sy,-o.x*sx,-o.y*sy])),prof+1,c)}
  }}};
 pinta(ms?.entities?.length?ms.entities:ents,[1,0,0,1,0,0],0,null);
 // layouts
 const vps=db.entities.filter(e=>e.type==='VIEWPORT').concat(br.flatMap(b=>/^\*paper/i.test(b.name)?(b.entities||[]).filter(e=>e.type==='VIEWPORT'):[]));
 const vu={};for(const v of vps)vu[v.handle]=v;
 const iu=h.INSUNITS??0;
 const layouts=(db.objects.LAYOUT||[]).filter(l=>!/^model$/i.test(l.layoutName)).sort((a,b)=>a.tabOrder-b.tabOrder).map(l=>{const s=l.plotSettings||{},b=porH[l.paperSpaceTableId],pr=(b?.entities||[]).filter(e=>e.type!=='VIEWPORT').length;
  const v=Object.values(vu).filter(v=>v.ownerBlockRecordSoftId===l.paperSpaceTableId&&v.viewportId!==1&&v.height>0);
  const esc=v.map(q=>AM[iu]&&s.plotPaperUnit===1&&q.viewHeight>0?'1:'+(+(q.viewHeight*AM[iu]/q.height).toPrecision(4)):null).filter(Boolean);
  return{n:l.layoutName,papel:(s.paperSize||'').replace(/_/g,' '),ventanas:v.length,escalas:[...new Set(esc)],ctb:s.currentStyleSheet||'',objetos:pr}});
 const enPapel=br.filter(b=>/^\*paper/i.test(b.name)).reduce((s,b)=>s+(b.entities||[]).filter(e=>e.type!=='VIEWPORT').length,0);
 const r={formato:tipo,capas,tipos,textos,cotas,bloques,layouts,imagenes:(db.objects.IMAGEDEF||[]).map(i=>i.fileName||i.name||'imagen'),estilosTexto:T.STYLE.entries.filter(s=>s.name).map(s=>({n:s.name,f:s.font||''}))};
 r.total=ents.length;r.atribs=atribs;r.prop=prop;r.duplicadas=dupN;r.cero=cero;r.enPapel=enPapel;
 const hrs=h.TDINDWG*24;
 r.meta=[['Formato',tipo+(VER[ver]?' de AutoCAD '+VER[ver]:'')],['Unidades',UN[iu]||'Código '+iu],['Creado',fechaJ(h.TDCREATE)],['Última modificación',fechaJ(h.TDUPDATE)],['Tiempo de edición acumulado',h.TDINDWG>0?(hrs>=1?Math.floor(hrs)+' h ':'')+Math.round(hrs%1*60)+' min':''],['Capa activa',h.CLAYER||''],['Estilos de texto',r.estilosTexto.slice(0,8).map(s=>s.n+(s.f?' ('+s.f+')':'')).join(', ')],['Imágenes enlazadas',r.imagenes.join(', ')]].filter(x=>x[1]);
 r.unidad=UN[iu]||'';r.geo=D.g;r.txt=tx;r.cortado=D.lleno();r.dibujo=adivina(r);r.obs=obsCad(r,iu);if(cod>=128)r.obs.unshift({cod:'',t:'La lectura tuvo errores y pueden faltar datos. Compara con una copia guardada como DXF.'});
 return r;
}
function adivina(r){
 const f=[...r.textos.map(t=>[t.t,'texto']),...r.layouts.map(l=>[l.n,'layout']),...r.capas.filter(c=>c.tot).map(c=>[c.n,'capa'])];
 const K=[['Planta',/\bplantas?\b(?! trat)/],['Planta de azoteas',/\bazoteas?\b/],['Corte',/\b(cortes?|seccion(es)?)\b/],['Fachada',/\b(fachadas?|alzados?|elevacion(es)?)\b/],['Plano de conjunto',/\bconjunto\b/],['Localización',/\b(localizacion|ubicacion|emplazamiento)\b/],['Cimentación',/\b(ciment\w*|zapatas?)\b/],['Estructural',/\b(estructural(es)?|trabes?|vigas?|losas?)\b/],['Instalación eléctrica',/\b(electric\w*|luminarias?|contactos?)\b/],['Instalación hidrosanitaria',/\b(hidraulic\w*|sanitari[ao]s?|hidrosanitari\w*)\b/],['Detalle constructivo',/\b(detalles?|corte por fachada)\b/]];
 return K.map(([n,re])=>{const e=f.filter(([t])=>re.test(norm(t).replace(/[_\-.]/g,' ')));return{n,k:e.length,ev:[...new Set(e.map(([t,o])=>o+' «'+t.slice(0,40)+'»'))].slice(0,3)}}).filter(x=>x.k).sort((a,b)=>b.k-a.k);
}
function obsCad(r,iu){
 const o=[],a=(cod,t)=>o.push({cod,t}),us=r.capas.filter(c=>c.tot>0&&!/^defpoints$/i.test(c.n)),c0=r.capas.find(c=>c.n==='0'),pc=n=>Math.round(n/r.total*100)+' %',lis=x=>x.slice(0,6).map(c=>c.n).join(', ')+(x.length>6?' y '+(x.length-6)+' más':'');
 if(!r.total){a('X4','No hay objetos dibujados en el archivo.');return o}
 if(c0?.tot)a(c0.tot/r.total>.3?'L5':'L4',`${c0.tot} de ${r.total} objetos (${pc(c0.tot)}) están en la capa 0.`);
 const gen=us.filter(c=>/^(layer|capa|nivel)\s*\d+$/i.test(c.n));if(gen.length)a('L1','Capas en uso con nombre genérico: '+lis(gen)+'.');
 const g=new Set(us.map(c=>c.lw));if(us.length>1&&g.size===1&&!g.has('—'))a('L2',`Todas las capas en uso tienen el mismo grosor de línea (${[...g][0]}). Verifica si las calidades se dan por color con un CTB.`);
 if(us.length&&us.every(c=>/^continuous$/i.test(c.lt))&&!r.prop.lt)a('L3','Todo está en línea continua: ninguna capa ni objeto usa otro tipo de línea (ejes, proyecciones).');
 const vac=r.capas.filter(c=>!c.tot&&!c.enBloques&&!/^(0|defpoints)$/i.test(c.n)&&c.n[0]!=='*');if(vac.length)a('L5',`${vac.length} ${vac.length>1?'capas vacías':'capa vacía'}: ${lis(vac)}.`);
 if(r.prop.alguna/r.total>.1)a('B1',`${r.prop.alguna} ${r.prop.alguna>1?'objetos':'objeto'} (${pc(r.prop.alguna)}) sin propiedades PorCapa: ${r.prop.color} con color propio, ${r.prop.lt} con tipo de línea propio y ${r.prop.lw} con grosor propio.`);
 const bu=r.bloques.filter(b=>b.usos);if(!bu.length)a('B5','No hay ningún bloque insertado.'+(r.bloques.length?` Hay ${r.bloques.length} definidos sin usar.`:''));
 if(!r.cotas.length)a('S5','No hay cotas de AutoCAD. Pueden estar dibujadas con líneas y texto, o explotadas.');
 const ej=r.capas.some(c=>c.tot&&/\b(ejes?|axis|grid)\b/.test(norm(c.n).replace(/[_\-.]/g,' ')));if(!ej)a('S5','No encontré una capa de ejes con objetos.');
 const alt=r.cotas.filter(c=>c.alterada);if(alt.length)a('',`${alt.length} ${alt.length>1?'cotas tienen':'cota tiene'} el número escrito a mano, no el medido: `+alt.slice(0,4).map(c=>`dice «${c.texto}»`+(c.valor?` y mide ${+c.valor.toFixed(3)}`:'')).join('; ')+'.');
 if(!r.textos.some(t=>/\b(n\.?\s?p\.?\s?t\b|nivel de piso)/i.test(t.t)))a('S4','No encontré ningún texto NPT.');
 if(r.duplicadas)a('C3',`${r.duplicadas} ${r.duplicadas>1?'líneas están repetidas':'línea está repetida'} exactamente encima de otra.`);
 if(r.cero)a('C3',`${r.cero} líneas de longitud cero.`);
 if(!iu)a('','El archivo no tiene unidades definidas (INSUNITS = sin unidad).');
 if(r.layouts.length&&!r.enPapel)a('','Los layouts están vacíos: no hay pie de plano ni textos en espacio papel.');
 return o;
}

function leeSkp(buf,av){
 av?.('Leyendo el modelo');
 const m=parseSkp(new Uint8Array(buf)),defs=m.definitions,root=m.root;
 const DEF=/^(layer0|untagged|sin etiqueta|capa0)$/i,etq=n=>!n||DEF.test(n)?'Sin etiqueta':n;
 const capas=[{n:'Sin etiqueta',col:'#ffffff',off:false,tot:0,tipos:{}}];const ci={'Sin etiqueta':0};
 for(const l of m.layers){if(DEF.test(l.name)){capas[0].off=l.hidden;continue}ci[l.name]=capas.length;capas.push({n:l.name,col:hex(l.color.r<<16|l.color.g<<8|l.color.b),off:l.hidden,tot:0,tipos:{}})}
 const idx=n=>{n=etq(n);if(ci[n]==null){ci[n]=capas.length;capas.push({n,col:'#ffffff',off:false,tot:0,tipos:{}})}return ci[n]};
 const us=new Set(),colo={},vis=new Set(),tipos={},textos=[],cotas=[];
 const cuenta=(d)=>{if(vis.has(d.id))return;vis.add(d.id);const A=(l,t)=>{const c=capas[idx(l)];c.tot++;inc(c.tipos,t);inc(tipos,t)};
  for(const f of d.faces){A(f.layer,'Cara');us.add(f.materialId);us.add(f.backMaterialId)}for(const e of d.edges)A(e.layer,'Arista');
  for(const t of d.texts){A(t.layer,'Texto');if(t.text)textos.push({t:limpia(t.text),capa:etq(t.layer),h:0})}for(const t of d.dimensions)A(t.layer,'Cota');for(const x of d.sectionPlanes)A(x.layer,'Plano de sección');for(const x of [...d.constructionLines,...d.constructionPoints])A(x.layer,'Guía');
  for(const i of d.instances){const q=defs.get(i.refIdx),g=i.isGroup||q?.isGroup;A(i.layer,q?.isImage?'Imagen':g?'Grupo':'Componente');us.add(i.materialId);if(q)cuenta(q)}};
 cuenta(root);
 const D=dibujo(),bb=[1/0,1/0,1/0,-1/0,-1/0,-1/0];let caras=0,aristas=0,pasos=0;
 const m4=q=>{if(q.length>=16)return q;const s=q[12]??1;return[q[0]*s,q[3]*s,q[6]*s,0,q[1]*s,q[4]*s,q[7]*s,0,q[2]*s,q[5]*s,q[8]*s,0,q[9]*s,q[10]*s,q[11]*s,1]};
 const mm=(a,b)=>{const r=Array(16).fill(0);for(let c=0;c<4;c++)for(let f=0;f<4;f++)for(let k=0;k<4;k++)r[c*4+f]+=a[k*4+f]*b[c*4+k];return r};
 const co=Math.cos(Math.PI/6),si=.5;
 const anda=(d,M,capa,prof)=>{if(prof>24||pasos++>4e5)return;caras+=d.faces.length;aristas+=d.edges.length;const v={};
  for(const p of d.vertices){const x=M[0]*p.x+M[4]*p.y+M[8]*p.z+M[12],y=M[1]*p.x+M[5]*p.y+M[9]*p.z+M[13],z=M[2]*p.x+M[6]*p.y+M[10]*p.z+M[14];v[p.id]=[(x+y)*co,(y-x)*si+z];if(d.edges.length){bb[0]=Math.min(bb[0],x);bb[1]=Math.min(bb[1],y);bb[2]=Math.min(bb[2],z);bb[3]=Math.max(bb[3],x);bb[4]=Math.max(bb[4],y);bb[5]=Math.max(bb[5],z)}}
  for(const e of d.edges){if(e.hidden||e.soft)continue;const a=v[e.v1Id],b=v[e.v2Id];if(a&&b)D.seg(DEF.test(e.layer||'')||!e.layer?capa:idx(e.layer),...a,...b)}
  for(const i of d.instances){const q=defs.get(i.refIdx);if(!q)continue;const g=!!(i.isGroup||q.isGroup);const k=colo[q.id]??={n:0,g};k.n++;anda(q,mm(M,m4(i.matrix)),etq(i.layer)==='Sin etiqueta'?capa:idx(i.layer),prof+1)}};
 anda(root,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],0,0);
 const comp=[];let grupos=0;for(const q of defs.values()){const u=colo[q.id]?.n||0;if(colo[q.id]?.g||q.isGroup){grupos+=u;if(!q.name||/^(group|grupo|gruppo|groupe|gruppe)[\W\d]*$/i.test(q.name))continue}if(q.isImage)continue;comp.push({n:q.name||'(sin nombre)',usos:u,objetos:q.faces.length,tipo:colo[q.id]?.g||q.isGroup?'Grupo':'Componente'})}
 comp.sort((a,b)=>b.usos-a.usos||a.n.localeCompare(b.n));
 const mats=m.materials.map(x=>({n:(x.name||'').replace(/^\[|\]$/g,''),col:hex(x.color.r<<16|x.color.g<<8|x.color.b),usado:us.has(x.id),textura:!!x.texture})).filter(x=>!/^\**$/.test(x.n));
 const dim=bb[0]<1/0?[0,1,2].map(i=>(bb[i+3]-bb[i])*.0254):null;
 const todas=[root,...defs.values()].flatMap(d=>d.dimensions);const dd=todas.length?todas:m.dimensions;
 for(const c of dd){const v=c.a&&c.b?Math.hypot(...c.a.map((x,i)=>x-c.b[i]))*.0254:null;const t=limpia(c.text);cotas.push({tipo:'Lineal',valor:v,texto:t,alterada:!!t&&!t.includes('<>'),capa:etq(c.layer),estilo:''})}
 const ver=(m.version.match(/\d+/)||[])[0]|0;
 const r={formato:'SKP',capas,tipos,textos,cotas,bloques:comp,materiales:mats,escenas:m.pages.map(p=>({n:p.name,ocultas:(p.hiddenLayers||[]).length,paralela:p.parallel})),layouts:[],grupos,caras,aristas,dim,total:capas.reduce((s,c)=>s+c.tot,0),suelto:{caras:root.faces.length,aristas:root.edges.length},noLeidos:m.unreadRootEntities,unidad:'Metros',geo:D.g,txt:[],cortado:D.lleno(),dibujo:[]};
 const U={Millimeter:'Milímetros',Centimeter:'Centímetros',Meter:'Metros',Inches:'Pulgadas',Feet:'Pies'};
 r.meta=[['Formato','SKP de SketchUp '+(ver>=13?'20'+ver:ver)],['Unidades',U[m.units]||m.units||''],['Medidas totales',dim?dim.map(x=>x.toFixed(2)+' m').join(' × ')+' (ancho, fondo, alto)':''],['Caras en el modelo',caras.toLocaleString('es-MX')],['Aristas en el modelo',aristas.toLocaleString('es-MX')],['Grupos colocados',String(grupos)]].filter(x=>x[1]);
 const o=r.obs=[],a=t=>o.push({cod:'',t}),li=x=>x.slice(0,6).map(c=>c.n).join(', ')+(x.length>6?' y '+(x.length-6)+' más':'');
 if(root.faces.length)a(`${root.faces.length} caras y ${root.edges.length} aristas están sueltas, sin grupo ni componente.`);
 const et=capas.slice(1);if(!et.length)a('No hay etiquetas: todo está sin clasificar.');else{const v=et.filter(c=>!c.tot);if(v.length)a('Etiquetas vacías: '+li(v)+'.');if(et.every(c=>!c.tot))a('Ningún objeto usa las etiquetas creadas.')}
 if(!mats.some(x=>x.usado))a('No hay materiales aplicados.');const ms=mats.filter(x=>!x.usado);if(ms.length)a(`Materiales cargados sin usar (${ms.length}): ${li(ms)}.`);
 const cs=comp.filter(c=>!c.usos);if(cs.length)a(`Componentes cargados sin usar (${cs.length}): ${li(cs)}.`);
 if(!r.escenas.length)a('No hay escenas guardadas.');
 if(dim&&(Math.max(...dim)>2000||Math.max(...dim)<.3))a('Las medidas totales parecen fuera de escala para un edificio. Revisa las unidades.');
 if(r.noLeidos)a(`El lector no pudo interpretar ${r.noLeidos} elementos del archivo, así que los conteos pueden quedar cortos.`);
 return r;
}

async function lee(buf,nombre,av){
 const u=new Uint8Array(buf),cab=new TextDecoder('latin1').decode(u.subarray(0,64)),ext=(nombre.split('.').pop()||'').toLowerCase();
 let r;if(/^AC1\d{3}/.test(cab)||(/^AC/.test(cab)&&ext==='dwg'))r=await leeCad(buf,'DWG',av);
 else if(ext==='dxf')r=await leeCad(buf,'DXF',av);
 else if(ext==='skp')r=leeSkp(buf,av);
 else if(ext==='max'){if(!esOle(u))throw Error('No es un archivo .max válido.');av?.('Leyendo la escena');r=leeMax(u)}
 else if(ext==='fbx'){av?.('Leyendo el modelo');r=leeFbx(u,dibujo())}
 else throw Error(ext==='dwg'?'No es un DWG válido: el contenido no corresponde a la extensión.':'Solo se leen archivos DWG, DXF, SKP, MAX y FBX.');
 r.nombre=nombre;r.bytes=u.length;
 r.geo=Array.from(r.geo,g=>g?Float64Array.from(g):null);
 return r;
}
self.leeArchivo=lee;
if(typeof WorkerGlobalScope!=='undefined')self.onmessage=async e=>{const{id,buf,nombre}=e.data;try{const r=await lee(buf,nombre,t=>self.postMessage({id,av:t}));self.postMessage({id,r},r.geo.filter(Boolean).map(g=>g.buffer))}catch(x){self.postMessage({id,err:x?.message||String(x)})}};
