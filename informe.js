// Generado por fuente/build.mjs: el mismo informe de texto que la página.
const F=n=>n==null?'—':(+n.toFixed(3)).toLocaleString('es-MX',{maximumFractionDigits:3});
const cad=r=>/^D/.test(r.formato);
const C={L1:'Nomenclatura de capas',L2:'Calidades de línea',L3:'Tipos de línea',L4:'Elementos en capa incorrecta',L5:'Desorden de capas',B1:'Propiedades PorCapa',B5:'Ausencia de bloques',S4:'Falta de NPT',S5:'Ejes y cotas',C3:'Líneas encimadas',X4:'Entrega incompleta'};
const estado=c=>[c.off&&'apagada',c.frozen&&'congelada',c.lock&&'bloqueada',c.plot===false&&'no se imprime'].filter(Boolean).join(', ');
function informe(r){const l=[],p=(...x)=>l.push(...x),T=t=>Object.entries(t).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}: ${v}`).join(', ');
 p(`DATOS EXTRAÍDOS DE ${r.nombre}`,'(Extracción automática del archivo. No incluye la imagen del plano: lo visual no se puede juzgar con estos datos.)','','ARCHIVO',...r.meta.map(m=>`- ${m[0]}: ${m[1]}`),`- Objetos en total: ${r.total}`,`- Tipos de objeto: ${T(r.tipos)}`);
 if(r.dibujo.length)p(`- Contenido probable: ${r.dibujo.map(d=>d.n+' ['+d.ev.join(', ')+']').join('; ')}`);
 p('',r.formato==='SKP'?'ETIQUETAS':'CAPAS',...r.capas.map(c=>`- ${c.n} | color ${c.ix?'ACI '+c.ix:c.col}${cad(r)?` | línea ${c.lt} | grosor ${c.lw}`:''}${estado(c)?' | '+estado(c):''} | ${c.tot} objetos${c.tot?' ('+T(c.tipos)+')':''}`));
 if(r.objetos){p('','OBJETOS',...r.objetos.slice(0,400).map(o=>`- ${o.n} | ${o.tipo}${o.capa?' | capa '+o.capa:''}${o.mat===false?' | sin material':o.mats?.length?' | material '+o.mats.join(', '):''}${o.mods.length?' | modificadores: '+o.mods.join(', '):''}`));if(r.objetos.length>400)p(`- (${r.objetos.length-400} más)`);p('','MATERIALES',...(r.materiales.length?r.materiales.slice(0,200).map(m=>'- '+m.n):['- ninguno']),'','TEXTURAS EXTERNAS',...(r.texturas.length?r.texturas.map(t=>'- '+t):['- ninguna']))}
 else{p('',cad(r)?'BLOQUES':'COMPONENTES',...(r.bloques.length?r.bloques.slice(0,150).map(b=>`- ${b.n}: ${b.usos} usos`):['- ninguno']));
 p('','COTAS',`- ${r.cotas.length} en total`,...r.cotas.slice(0,150).map(c=>`- ${c.tipo}: ${c.valor==null?'sin medida':c.ang?F(c.valor*180/Math.PI)+'°':F(c.valor)+(cad(r)?'':' m')}${c.alterada?` (texto escrito a mano: "${c.texto}")`:''} [${c.capa}]`));
 if(r.layouts.length)p('','LAYOUTS',...r.layouts.map(x=>`- ${x.n} | papel ${x.papel||'?'} | ventanas ${x.ventanas}${x.escalas.length?' a '+x.escalas.join(', '):''} | CTB ${x.ctb||'ninguno'}`));
 if(r.escenas)p('','MATERIALES',...(r.materiales.length?r.materiales.slice(0,150).map(m=>`- ${m.n}${m.usado?'':' (sin usar)'}`):['- ninguno']),'','ESCENAS',...(r.escenas.length?r.escenas.map(e=>'- '+e.n):['- ninguna']));
 p('','TEXTOS',...(r.textos.length?r.textos.slice(0,300).map(t=>`- "${t.t}" [${t.capa}]`):['- ninguno']));if(r.textos.length>300)p(`- (${r.textos.length-300} más)`)}
 p('','POSIBLES PROBLEMAS (reglas automáticas, por confirmar)',...(r.obs.length?r.obs.map(o=>`- ${o.cod?o.cod+' '+C[o.cod]+': ':''}${o.t}`):['- ninguno']));return l.join('\n')}

module.exports={informe};
