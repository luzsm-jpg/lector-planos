#!/usr/bin/env node
// Uso: node leer.js archivo.dwg [otro.skp ...] [--json]
const fs=require('fs'),path=require('path'),vm=require('vm');
const json=process.argv.includes('--json'),arch=process.argv.slice(2).filter(a=>!a.startsWith('--'));
if(!arch.length){console.error('Uso: node leer.js archivo.dwg|dxf|skp|max|fbx [más archivos] [--json]');process.exit(1)}
const dir=path.join(__dirname,'docs');
// El lector está hecho para navegador: aquí se le da lo mínimo que espera.
Object.defineProperty(process,'type',{value:'renderer'});
globalThis.window=globalThis;globalThis.self=globalThis;globalThis.location={href:'http://local/'};
globalThis.fetch=async()=>new Response(fs.readFileSync(path.join(dir,'motor-dwg.json')));
vm.runInThisContext(fs.readFileSync(path.join(dir,'lector.js'),'utf8'));
const {informe}=require('./informe.js');
(async()=>{const out=[];let mal=0;
 for(const a of arch){try{const b=fs.readFileSync(a);const r=await self.leeArchivo(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),path.basename(a));
   if(json){const{geo,txt,mini,privado,...x}=r;out.push(x)}else console.log(informe(r)+'\n'+'='.repeat(60)+'\n')}
  catch(e){mal=1;console.error(`No se pudo leer ${a}: ${e.message}`)}}
 if(json)console.log(JSON.stringify(out,null,1));process.exitCode=mal})();
