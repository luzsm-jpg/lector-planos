// Lector de .max: contenedor OLE, propiedades del archivo y estructura de la escena (no la geometría).
import {gunzipSync,unzlibSync} from 'fflate';
const inc=(o,k)=>{o[k]=(o[k]||0)+1},hex=(r,g,b)=>'#'+[r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join('');
const u16=b=>new TextDecoder('utf-16le').decode(b).replace(/\0+$/,'');
const texto=b=>{const w=b;{let n=b.length;while(n&&!b[n-1])n--;b=b.subarray(0,n)}if(b.length&&w.length%2===0&&w.length>1&&(b.filter((x,i)=>i%2&&x===0).length*4>=b.length&&b.length>1))return u16(w);try{return new TextDecoder('utf-8',{fatal:true}).decode(b).replace(/\0+$/,'')}catch{return new TextDecoder('windows-1252').decode(b).replace(/\0+$/,'')}};
export const esOle=u=>u[0]===0xd0&&u[1]===0xcf&&u[2]===0x11&&u[3]===0xe0;

function ole(u){
 const d=new DataView(u.buffer,u.byteOffset,u.byteLength),ss=1<<d.getUint16(30,true),ms=1<<d.getUint16(32,true),sec=i=>(i+1)*ss,E=0xfffffffa,n4=ss/4,fs=[];
 for(let i=0;i<109;i++){const s=d.getUint32(76+i*4,true);if(s<E)fs.push(s)}
 let x=d.getUint32(68,true),g=0;while(x<E&&g++<1e5){for(let i=0;i<n4-1;i++){const s=d.getUint32(sec(x)+i*4,true);if(s<E)fs.push(s)}x=d.getUint32(sec(x)+ss-4,true)}
 const fat=new Uint32Array(fs.length*n4).fill(0xffffffff);fs.forEach((s,k)=>{for(let i=0;i<n4;i++){const o=sec(s)+i*4;if(o+4<=u.length)fat[k*n4+i]=d.getUint32(o,true)}});
 const cadena=(s,t,src,off,tab,tam)=>{const l=[];let m=0;while(s<E&&m<tam&&l.length<=tab.length){const p=src.subarray(off(s),off(s)+t);l.push(p);m+=p.length;s=tab[s]}const r=new Uint8Array(Math.min(m,tam));let o=0;for(const p of l){const q=p.subarray(0,r.length-o);r.set(q,o);o+=q.length}return r};
 const dir=cadena(d.getUint32(48,true),ss,u,sec,fat,u.length),dv=new DataView(dir.buffer),ent=[];
 for(let o=0;o+128<=dir.length;o+=128){const l=dv.getUint16(o+64,true);if(!l||!dir[o+66])continue;ent.push({n:u16(dir.subarray(o,o+l-2)),t:dir[o+66],s:dv.getUint32(o+116,true),z:dv.getUint32(o+120,true)})}
 const raiz=ent.find(e=>e.t===5);if(!raiz)throw Error('El contenedor del archivo está dañado.');const mini=cadena(raiz.s,ss,u,sec,fat,raiz.z),mf=cadena(d.getUint32(60,true),ss,u,sec,fat,d.getUint32(64,true)*ss),mt=new Uint32Array(mf.buffer,0,mf.length>>2),corte=d.getUint32(56,true);
 return n=>{const e=ent.find(e=>e.t===2&&e.n===n);if(!e)return null;const r=e.z<corte?cadena(e.s,ms,mini,s=>s*ms,mt,e.z):cadena(e.s,ss,u,sec,fat,e.z);return r[0]===0x1f&&r[1]===0x8b?gunzipSync(r):r}}

function props(b){const r={};if(!b||b.length<48)return r;const d=new DataView(b.buffer,b.byteOffset,b.length),o=d.getUint32(44,true),n=d.getUint32(o+4,true);
 const lee=(t,p)=>{const s=t&0xfff;if(t&0x1000){const c=d.getUint32(p,true),l=[];p+=4;for(let i=0;i<c&&p<b.length;i++){let tt=s;if(s===12){tt=d.getUint32(p,true);p+=4}const[v,z]=lee(tt,p);l.push(v);p+=z}return[l,0]}
  if(s===2)return[d.getInt16(p,true),4];if(s===3)return[d.getInt32(p,true),4];if(s===30){const l=d.getUint32(p,true);return[texto(b.subarray(p+4,p+4+l)),4+l]}if(s===31){const l=d.getUint32(p,true)*2;return[u16(b.subarray(p+4,p+4+l)),4+l]}if(s===64)return[Number(d.getBigUint64(p,true)/10000n)-11644473600000,8];if(s===71){const l=d.getUint32(p,true);return[b.subarray(p+4,p+4+l),4+l]}return[null,4]};
 for(let i=0;i<n;i++){const id=d.getUint32(o+8+i*8,true),p=o+d.getUint32(o+12+i*8,true);try{r[id]=lee(d.getUint32(p,true),p+4)[0]}catch{}}return r}

function miniatura(b){if(!b)return null;const d=new DataView(b.buffer,b.byteOffset,b.length);for(let i=0;i<Math.min(400,b.length-40);i++)if(d.getUint32(i,true)===40&&d.getUint16(i+12,true)===1&&d.getUint16(i+14,true)===24){const w=d.getInt32(i+4,true),h=d.getInt32(i+8,true),f=(w*3+3)&~3;if(w<8||h<8||w>2000||h>2000||i+40+f*h>b.length)continue;const p=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=i+40+(h-1-y)*f+x*3,q=(y*w+x)*4;p[q]=b[s+2];p[q+1]=b[s+1];p[q+2]=b[s];p[q+3]=255}return{w,h,p}}return null}

function*trozos(b,o,e){const d=new DataView(b.buffer,b.byteOffset,b.length);while(o+6<=e){const t=d.getUint16(o,true);let s=d.getUint32(o+2,true),h=6;if(s===0){if(o+14>e)return;s=d.getUint32(o+6,true)+(d.getUint32(o+10,true)&0x7fffffff)*2**32;h=14}else s=s&0x7fffffff;if(s<h||o+s>e)return;yield[t,o+h,o+s];o+=s}}

const CLASE={'Editable Mesh':'Malla editable','Editable Poly':'Polígono editable','Editable Spline':'Spline editable','Editable Patch':'Parche editable',Box:'Caja',Sphere:'Esfera',Cylinder:'Cilindro',Plane:'Plano',Cone:'Cono',Torus:'Toroide',Pyramid:'Pirámide',Line:'Línea',Rectangle:'Rectángulo',Circle:'Círculo',Text:'Texto',Omni:'Luz omni','Free Spot':'Foco libre','Target Spot':'Foco con objetivo','Free Direct':'Luz direccional','Target Direct':'Luz direccional',Skylight:'Luz de cielo',Camera:'Cámara','Free Camera':'Cámara libre','Target Camera':'Cámara con objetivo',Physical:'Cámara física',Target:'Objetivo de cámara o luz',Dummy:'Dummy (auxiliar)',Point:'Punto (auxiliar)','XRef Object':'Referencia externa'};
export function leeMax(u){
 const f=ole(u),si=props(f('\x05SummaryInformation')),di=props(f('\x05DocumentSummaryInformation')),grupos=[];
 if(Array.isArray(di[12])&&Array.isArray(di[13])){let k=0;for(let i=0;i+1<di[12].length;i+=2){grupos.push(di[13].slice(k,k+di[12][i+1]));k+=di[12][i+1]}}
 const [gen=[],malla=[],tot=[],ext=[],objs=[],mats=[],plug=[],ren=[]]=grupos,val=(g,i)=>{const s=g[i]||'';return s.slice(s.indexOf(':')+1).trim()},kv=Object.fromEntries(ren.map(s=>[s.slice(0,s.indexOf('=')),s.slice(s.indexOf('=')+1)])),num=s=>parseInt(s)||0;
 // escena
 const clases=[],sup=[];const cd=f('ClassDirectory3');if(cd)for(const[t,a,e]of trozos(cd,0,cd.length))if(t===0x2040){let n='',s=0;const cv=new DataView(cd.buffer,cd.byteOffset,cd.length);for(const[k,x,y]of trozos(cd,a,e)){if(k===0x2042)n=u16(cd.subarray(x,y));if(k===0x2060&&y-x>=16)s=cv.getUint32(x+12,true)}clases.push(n);sup.push(s)}
 const S=f('Scene'),objetos=[],capas=[],ci=new Map();let legible=false;
 if(S){const r=trozos(S,0,S.length).next().value;if(r){const it=[...trozos(S,r[1],r[2])],dv=new DataView(S.buffer,S.byteOffset,S.length),cls=i=>it[i]?clases[it[i][0]]||null:null;
  const hijos=i=>{const m={};if(it[i])for(const[t,a,e]of trozos(S,it[i][1],it[i][2]))m[t]??=[a,e];return m};
  const refs=m=>{const o={};if(m[0x2035]){const[a,e]=m[0x2035];for(let p=a+4;p+8<=e;p+=8)o[dv.getInt32(p,true)]=dv.getInt32(p+4,true)}else if(m[0x2034]){const[a,e]=m[0x2034];for(let p=a,i=0;p+4<=e;p+=4,i++)o[i]=dv.getInt32(p,true)}return o};
  const capa=i=>{if(ci.has(i))return ci.get(i);const m=hijos(i);if(!m[0x1010])return null;const c=m[0x1030],n=S.subarray(...m[0x1010]);ci.set(i,capas.length);capas.push({n:texto(n),col:c?hex(S[c[0]],S[c[0]+1],S[c[0]+2]):'#ffffff',off:false,tot:0,tipos:{}});return ci.get(i)};
  it.forEach((x,i)=>{if(/^(Base )?Layer$/.test(clases[x[0]]||''))capa(i)});
  it.forEach((x,i)=>{if(clases[x[0]]!=='Node')return;const m=hijos(i),r=refs(m),mods=[];let o=r[1],k=0;
   while(it[o]&&!cls(o)&&k++<12){const q=Object.values(refs(hijos(o))).filter(v=>it[v]);if(!q.length)break;const b=q.pop();for(const v of q)if(cls(v))mods.push(cls(v));o=b}
   const t0=cls(o)||'Otro',z=it[o]?sup[it[o][0]]:0,c=capa(r[6]),cosa=z===0x20||z===0x30||z===0x50;const t=z===0x20?({Target:'Target Camera',Free:'Free Camera',Physical:'Physical'}[t0]||'Cámara '+t0):z===0x30&&!CLASE[t0]?'Luz '+t0:z===0x50&&!CLASE[t0]?t0+' (auxiliar)':t0;objetos.push({n:m[0x962]?u16(S.subarray(...m[0x962])):'(sin nombre)',tipo:CLASE[t]||t,clase:t,capa:c==null?'':capas[c].n,mat:cosa||t0==='Target'?null:r[3]!=null&&!!it[r[3]],mods});if(c!=null){capas[c].tot++;inc(capas[c].tipos,CLASE[t]||t)}});
  legible=objetos.length>0}}
 if(!legible&&!objs.length)throw Error('No se encontró información legible en este archivo .max.');
 if(!legible)for(const n of objs)objetos.push({n,tipo:'Sin identificar',clase:'',capa:'',mat:null,mods:[]});
 if(!capas.length)capas.push({n:'Sin información de capas',col:'#ffffff',off:false,tot:objetos.length,tipos:{}});
 const tipos={};objetos.forEach(o=>inc(tipos,o.tipo));
 const ver=parseFloat(val(gen,0).replace(',','.'))||0,fecha=t=>t>0?new Date(t-new Date(t).getTimezoneOffset()*6e4).toISOString().slice(0,16).replace('T',' '):'';
 const rend=kv['Renderer Name']||'',comp=[...new Set([...plug.filter(p=>/v-?ray|corona|arnold|mtoa|fstorm|octane|redshift|forest|railclone/i.test(p)),...(rend&&!/scanline/i.test(rend)?[rend]:[])])];
 const r={formato:'MAX',capas,tipos,objetos,textos:[],cotas:[],bloques:[],layouts:[],dibujo:[],total:objetos.length,materiales:[...new Set(mats)].map(n=>({n})),texturas:ext,plugins:plug,mini:miniatura(si[17]),geo:[],txt:[],privado:[['Guardado por',si[8]||''],['Autor',si[4]||''],['Usuario y equipo',[kv['User Name'],kv['Computer Name']].filter(Boolean).join(' en ')]].filter(x=>x[1])};
 const luces=num(val(tot,2)),cam=num(val(tot,3)),caras=num(val(malla,1));
 r.meta=[['Formato','MAX de 3ds Max'+(ver>=10?' '+(1998+Math.floor(ver)):'')],['Vértices',num(val(malla,0)).toLocaleString('es-MX')],['Caras',caras.toLocaleString('es-MX')],['Luces',String(luces)],['Cámaras',String(cam)],['Formas (splines)',val(tot,1)],['Motor de render',rend],['Tamaño del render',kv['Render Width']?kv['Render Width']+' × '+kv['Render Height']+' px':''],['Creado',fecha(si[12])],['Última modificación',fecha(si[13])],['Veces guardado',si[9]||'']].filter(x=>x[1]);
 if(!grupos.length)r.meta=[r.meta[0],...r.meta.filter(x=>/^(Creado|Última|Veces)/.test(x[0]))];
 r.obs=obs3d(r,{legible,luces:grupos.length?luces:null,cam:grupos.length?cam:null,caras});
 if(comp.length)r.obs.push({cod:'',t:'Usa complementos que debe tener instalados quien lo abra: '+comp.join(', ')+'.'});
 return r}

function obs3d(r,{legible,luces,cam,caras}){const o=[],a=t=>o.push({cod:'',t}),li=x=>x.slice(0,6).join(', ')+(x.length>6?' y '+(x.length-6)+' más':''),S=r.objetos;
 if(!S.length){a('No hay objetos en la escena.');return o}
 if(!legible)a('No se pudo interpretar la escena por dentro: solo se muestran los datos generales.');
 const c=r.capas.filter(c=>c.tot);if(r.formato==='FBX'&&c.length===1&&c[0].n==='Sin capa')a('El FBX no trae capas. Si las necesitas, revisa el archivo .max original.');else if(legible&&c.length===1&&/^0/.test(c[0].n))a('Todos los objetos están en una sola capa, la predeterminada.');
 const v=r.capas.filter(c=>!c.tot&&!/^0/.test(c.n));if(v.length)a('Capas vacías: '+li(v.map(x=>x.n))+'.');
 const g=S.filter(x=>/^(object|box|sphere|cylinder|plane|cone|line|rectangle|circle|group|shape|arc|text|chamferbox|mesh|loft|rect[aá]ngulo|caja|objeto|grupo|cubo?|plano|cilindro|polysurface|pplane|pcube)[ _#]?\d*$/i.test(x.n));if(g.length)a(`${g.length} de ${S.length} objetos tienen nombre genérico: ${li(g.map(x=>x.n))}.`);
 const m=S.filter(x=>x.mat===false&&!/luz|foco|cámara|auxiliar|objetivo|light|camera|sun|grupo|nulo/i.test(x.tipo+' '+x.clase));if(m.length)a(`${m.length} ${m.length>1?'objetos':'objeto'} sin material asignado: ${li(m.map(x=>x.n))}.`);
 if(cam===0)a('No hay cámaras.');if(luces===0)a('No hay luces.');
 if(caras>2e6)a('El modelo es muy pesado: '+caras.toLocaleString('es-MX')+' caras.');
 if(r.texturas.length)a(`Depende de ${r.texturas.length} ${r.texturas.length>1?'texturas externas':'textura externa'}. Si no vienen junto al archivo, se verá sin ellas.`);
 return o}

/* FBX binario */
export function leeFbx(u,dib){
 if(new TextDecoder('latin1').decode(u.subarray(0,18))!=='Kaydara FBX Binary')throw Error('Este FBX está en formato de texto (ASCII). Expórtalo como FBX binario.');
 const d=new DataView(u.buffer,u.byteOffset,u.byteLength),ver=d.getUint32(23,true),L=ver>=7500,T=b=>texto(b);
 const lee=o=>{const e=L?Number(d.getBigUint64(o,true)):d.getUint32(o,true);if(!e)return null;const n=L?Number(d.getBigUint64(o+8,true)):d.getUint32(o+4,true),l=L?Number(d.getBigUint64(o+16,true)):d.getUint32(o+8,true);let p=o+(L?24:12);const k=u[p++],N=T(u.subarray(p,p+k));p+=k;const P=[],fin=p+l;
  for(let i=0;i<n;i++){const t=String.fromCharCode(u[p++]);if(t==='S'||t==='R'){const s=d.getUint32(p,true);P.push(t==='S'?u.subarray(p+4,p+4+s):null);p+=4+s}else if('fdlib'.includes(t)){const a=d.getUint32(p,true),en=d.getUint32(p+4,true),c=d.getUint32(p+8,true),q=p+12;P.push({t,a,en,b:u.subarray(q,q+c)});p=q+c}else{const[z,v]=t==='Y'?[2,()=>d.getInt16(p,true)]:t==='C'||t==='B'?[1,()=>u[p]]:t==='I'?[4,()=>d.getInt32(p,true)]:t==='F'?[4,()=>d.getFloat32(p,true)]:t==='D'?[8,()=>d.getFloat64(p,true)]:t==='L'?[8,()=>d.getBigInt64(p,true)]:(()=>{throw Error('FBX dañado o no compatible.')})();P.push(v());p+=z}}
  const h=[];p=fin;while(p<e){const c=lee(p);if(!c)break;h.push(c);p=c.e}return{n:N,p:P,h,e}};
 const top={};for(let o=27;o+13<u.length;){const n=lee(o);if(!n)break;top[n.n]??=n;o=n.e}
 const arr=x=>{if(!x?.b)return[];const b=x.en?unzlibSync(x.b):x.b.slice(),c=b.slice().buffer;return x.t==='d'?new Float64Array(c):x.t==='f'?new Float32Array(c):x.t==='i'?new Int32Array(c):[]};
 const P70=n=>{const m={};for(const c of n?.h||[])if(c.n==='Properties70')for(const q of c.h)if(q.p[0])m[T(q.p[0])]=q.p.slice(4).map(v=>v instanceof Uint8Array?T(v):Number(v));return m},hijo=(n,k)=>n.h.find(c=>c.n===k),nom=n=>T(n.p[1]||new Uint8Array).split('\0')[0],S=x=>x instanceof Uint8Array?T(x):'';
 const O=top.Objects?.h||[],G=P70(top.GlobalSettings),por=new Map();for(const n of O)por.set(n.p[0],n);
 const pad=new Map(),hij=new Map();for(const c of top.Connections?.h||[]){if(S(c.p[0])[0]!=='O')continue;const[,a,b]=c.p;(pad.get(a)||pad.set(a,[]).get(a)).push(b);(hij.get(b)||hij.set(b,[]).get(b)).push(a)}
 const capas=[{n:'Sin capa',col:'#ffffff',off:false,tot:0,tipos:{}}],ci=new Map();for(const n of O)if(/DisplayLayer/.test(S(n.p[1])+S(n.p[2]))){const q=P70(n);ci.set(n.p[0],capas.length);capas.push({n:nom(n),col:q.Color?.length>2?hex(...q.Color.map(v=>v*255)):'#ffffff',off:q.Show?.[0]===0,tot:0,tipos:{}})}
 const TI={Mesh:'Malla',Light:'Luz',Camera:'Cámara',Null:'Grupo o nulo',LimbNode:'Hueso',Root:'Hueso',Line:'Línea',NurbsCurve:'Curva'};
 const M4=(a,b)=>{const r=new Float64Array(16);for(let c=0;c<4;c++)for(let f=0;f<4;f++)for(let k=0;k<4;k++)r[c*4+f]+=a[k*4+f]*b[c*4+k];return r},I=()=>Float64Array.of(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),tr=(v=[0,0,0])=>{const m=I();m[12]=v[0];m[13]=v[1];m[14]=v[2];return m},es=(v=[1,1,1])=>{const m=I();m[0]=v[0];m[5]=v[1];m[10]=v[2];return m},neg=(v=[0,0,0])=>v.map(x=>-x);
 const rot=(v=[0,0,0])=>{const[x,y,z]=v.map(a=>a*Math.PI/180),X=I(),Y=I(),Z=I();X[5]=X[10]=Math.cos(x);X[6]=Math.sin(x);X[9]=-X[6];Y[0]=Y[10]=Math.cos(y);Y[8]=Math.sin(y);Y[2]=-Y[8];Z[0]=Z[5]=Math.cos(z);Z[1]=Math.sin(z);Z[4]=-Z[1];return M4(Z,M4(Y,X))},trans=m=>{const r=m.slice();for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*4+j]=m[j*4+i];return r};
 const loc=p=>[p['Lcl Translation']&&tr(p['Lcl Translation']),tr(p.RotationOffset),tr(p.RotationPivot),rot(p.PreRotation),rot(p['Lcl Rotation']),trans(rot(p.PostRotation)),tr(neg(p.RotationPivot)),tr(p.ScalingOffset),tr(p.ScalingPivot),es(p['Lcl Scaling']),tr(neg(p.ScalingPivot))].filter(Boolean).reduce(M4);
 const glob=new Map(),mundo=(id,k=0)=>{if(glob.has(id))return glob.get(id);const n=por.get(id);let m=loc(P70(n));const p=(pad.get(id)||[]).find(x=>por.get(x)?.n==='Model');if(p!=null&&k<60)m=M4(mundo(p,k+1),m);glob.set(id,m);return m};
 const objetos=[],tipos={},co=Math.cos(Math.PI/6),bb=[1/0,1/0,1/0,-1/0,-1/0,-1/0],up=G.UpAxis?.[0]??1,usM=new Set();let vert=0,caras=0,luces=0,cam=0;
 const vtx=(m,v)=>{const x=m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],y=m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],z=m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14];return up===1?[x,-z,y]:[x,y,z]};
 for(const n of O){if(n.n!=='Model')continue;const t=S(n.p[2]),ti=TI[t]||t||'Otro',P=pad.get(n.p[0])||[],H=(hij.get(n.p[0])||[]).map(x=>por.get(x)).filter(Boolean),c=P.map(x=>ci.get(x)).find(x=>x!=null)||0,ms=H.filter(x=>x.n==='Material');ms.forEach(x=>usM.add(x.p[0]));if(t==='Light')luces++;if(t==='Camera')cam++;
  objetos.push({n:nom(n),tipo:ti,clase:t,capa:capas[c].n,mat:t==='Mesh'?ms.length>0:null,mats:ms.map(nom),mods:[]});capas[c].tot++;inc(capas[c].tipos,ti);inc(tipos,ti);
  for(const g of H){if(g.n!=='Geometry'||!hijo(g,'PolygonVertexIndex'))continue;const V=arr(hijo(g,'Vertices')?.p[0]),X=arr(hijo(g,'PolygonVertexIndex').p[0]),N=V.length/3,p=P70(n),m=[mundo(n.p[0]),tr(p.GeometricTranslation),rot(p.GeometricRotation),es(p.GeometricScaling)].reduce(M4),W=new Array(N);vert+=N;
   for(let i=0;i<N;i++){const w=W[i]=vtx(m,[V[i*3],V[i*3+1],V[i*3+2]]);for(let k=0;k<3;k++){if(w[k]<bb[k])bb[k]=w[k];if(w[k]>bb[k+3])bb[k+3]=w[k]}}
   const ar=new Map();let pol=[];for(const q of X){pol.push(q<0?~q:q);if(q>=0)continue;caras++;const A=W[pol[0]];let nx=0,ny=0,nz=0;for(let i=1;i<pol.length-1;i++){const B=W[pol[i]],C=W[pol[i+1]];if(!A||!B||!C)continue;const a=B[0]-A[0],b=B[1]-A[1],c=B[2]-A[2],e=C[0]-A[0],f=C[1]-A[1],g=C[2]-A[2];nx+=b*g-c*f;ny+=c*e-a*g;nz+=a*f-b*e}const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    if(!dib.lleno())for(let i=0;i<pol.length;i++){const a=pol[i],b=pol[(i+1)%pol.length],k=Math.min(a,b)*N+Math.max(a,b),z=ar.get(k);if(!z)ar.set(k,[nx,ny,nz]);else if(z[0]*nx+z[1]*ny+z[2]*nz>.94)ar.set(k,[0,0,0,1])}pol=[]}
   for(const[k,z]of ar){if(z[3])continue;const A=W[Math.floor(k/N)],B=W[k%N];if(A&&B)dib.seg(c,(A[0]+A[1])*co,(A[1]-A[0])*.5+A[2],(B[0]+B[1])*co,(B[1]-B[0])*.5+B[2])}}}
 const us=G.UnitScaleFactor?.[0]||1,dim=bb[0]<1/0?[0,1,2].map(i=>(bb[i+3]-bb[i])*us/100):null,mats=O.filter(x=>x.n==='Material'),tex=[...new Set(O.filter(x=>x.n==='Texture'||x.n==='Video').map(x=>(S(hijo(x,'RelativeFilename')?.p[0])||S((hijo(x,'FileName')||hijo(x,'Filename'))?.p[0])).split(/[\\/]/).pop()).filter(Boolean))];
 const U={0.1:'Milímetros',1:'Centímetros',100:'Metros',2.54:'Pulgadas',30.48:'Pies'},cr=S(top.Creator?.p[0]),fe=S(top.CreationTime?.p[0]);
 const r={formato:'FBX',capas,tipos,objetos,textos:[],cotas:[],bloques:[],layouts:[],dibujo:[],total:objetos.length,materiales:mats.map(x=>({n:nom(x),usado:usM.has(x.p[0])})),texturas:tex,plugins:[],mini:null,geo:dib.g,txt:[],cortado:dib.lleno(),privado:[],dim};
 r.meta=[['Formato','FBX '+(ver/1000).toFixed(1)],['Exportado con',cr],['Fecha de exportación',fe.slice(0,16)],['Unidades',U[us]||us+' cm por unidad'],['Medidas totales',dim?dim.map(x=>x.toFixed(2)+' m').join(' × ')+' (ancho, fondo, alto)':''],['Vértices',vert.toLocaleString('es-MX')],['Caras',caras.toLocaleString('es-MX')],['Luces',String(luces)],['Cámaras',String(cam)]].filter(x=>x[1]);
 r.obs=obs3d(r,{legible:true,luces,cam,caras});const ns=r.materiales.filter(m=>!m.usado);if(ns.length)r.obs.push({cod:'',t:'Materiales sin usar: '+ns.slice(0,6).map(x=>x.n).join(', ')+'.'});
 if(dim&&(Math.max(...dim)>2000||Math.max(...dim)<.3))r.obs.push({cod:'',t:'Las medidas totales parecen fuera de escala para un edificio. Revisa las unidades.'});
 return r}
