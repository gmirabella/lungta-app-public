/* Rigenera anteprima.html, grana e PNG dalla versione corrente degli SVG.
 * Dipendenze di sviluppo: sharp. Uso: node design/icone/strumenti/anteprima.cjs
 */
const fs=require('fs'),path=require('path'),sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const icons=[['app-lungta','Lung-ta'],['famiglia-autoguarigione','Autoguarigione NgalSo'],['famiglia-tara','Tara'],['famiglia-sarasvati','Sarasvatī'],['famiglia-shiva','Shiva'],['famiglia-lalita','Lalitā Tripurasundarī'],['famiglia-altro','Altro'],['famiglia-respiro','Respiro'],['famiglia-yoga','Yoga'],['famiglia-corpo','Corpo e medicina cinese'],['famiglia-ayurveda','Rimedi ayurvedici'],['famiglia-timer','Timer e sottofondi']];
const alba={'luce':'#FBF4E6','tessuto-ombra':'#F1DCCB','blu-profondo':'#3E5E6E','blu-tessuto':'#5689A6','blu-fiore':'#82B3DA','ocra':'#E8B65A','ocra-ombra':'#C69043','ocra-profonda':'#9C6D34','corallo':'#D9785F','salvia':'#7FA595','salvia-ombra':'#5F8372','dettaglio':'#24211F'};
const notte={'luce':'#F3E7CF','tessuto-ombra':'#D8C7A8','blu-profondo':'#52606A','blu-tessuto':'#628BA3','blu-fiore':'#91B8CC','ocra':'#E0A64B','ocra-ombra':'#B9843A','ocra-profonda':'#8E6430','corallo':'#C4664F','salvia':'#7FA595','salvia-ombra':'#527D6A','dettaglio':'#24211F'};
// La pelle di Tara e i colori NgalSo non cambiano identità passando al tema notte.
const chakra={'chakra-spazio':'#FBF4E6','chakra-acqua':'#CC4B3E','chakra-terra':'#356DB3','chakra-fuoco':'#E7C84D','chakra-aria':'#4D9967'};
Object.assign(alba,chakra);Object.assign(notte,chakra);
const themes={alba:{colors:alba,bg:'#ECE5DA',fg:'#24211F'},notte:{colors:notte,bg:'#14171B',fg:'#F1E8D8'}};
function colorsFor(id,theme){const colors={...themes[theme].colors};if(theme==='notte'&&id!=='famiglia-tara'&&id!=='famiglia-sarasvati'&&id!=='app-lungta'){colors.salvia='#2F6F6A';colors['salvia-ombra']='#245753'}return colors}
function resolved(svg,colors){return svg.replace(/var\((--[^,]+),\s*([^\)]+)\)/g,(_,v,d)=>colors[v.slice(2)]||d)}
(async()=>{
 fs.mkdirSync(path.join(root,'anteprime'),{recursive:true});
 let seed=7346;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const grain=Buffer.alloc(128*128*4);for(let p=0;p<grain.length;p+=4){grain[p]=grain[p+1]=grain[p+2]=rand()>.48?245:35;grain[p+3]=Math.floor(40+rand()*150)}
 await sharp(grain,{raw:{width:128,height:128,channels:4}}).png().toFile(path.join(root,'grana.png'));
 let rows=[],composites=[];
 for(const [i,[id,name]] of icons.entries()){
  const svg=fs.readFileSync(path.join(root,id+'.svg'),'utf8');let panels=[];
  for(const [j,theme] of ['alba','notte'].entries()){
   const t=themes[theme],colors=colorsFor(id,theme),fixed=resolved(svg,colors);
   const css=Object.entries(colors).map(([k,v])=>`--${k}:${v}`).join(';');
   panels.push(`<div class="panel ${theme}" style="${css}"><span>${theme==='alba'?'Alba':'Notte'}</span><div class="samples"><figure><div class="art large">${svg}</div><figcaption>192 px</figcaption></figure><div class="usage"><figure><div class="art small">${svg}</div><figcaption>48 px</figcaption></figure>${id==='app-lungta'?`<figure><div class="art tiny">${svg}</div><figcaption>32 px</figcaption></figure>`:''}</div></div></div>`);
   // Raster di presentazione: texture separata applicata solo all'inchiostro.
   const {data,info}=await sharp(Buffer.from(fixed),{density:1536}).resize(1024,1024).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
    const k=(y*info.width+x)*4;if(!data[k+3])continue;
    const speck=(rand()-.5)*.23;const mottling=Math.sin(x*.071+y*.032)*Math.cos(y*.093-x*.014)*.018;
    const factor=1+speck+mottling;
    for(let c=0;c<3;c++)data[k+c]=Math.max(0,Math.min(255,data[k+c]*factor));
   }
   const png=await sharp(data,{raw:info}).flatten({background:t.bg}).png().toBuffer();
   fs.writeFileSync(path.join(root,'anteprime',id+'-'+theme+'.png'),png);
   const ox=(i%2)*560+j*280,oy=Math.floor(i/2)*260;
   const label=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="260"><rect width="280" height="260" fill="${t.bg}"/><text x="12" y="21" font-family="sans-serif" font-size="11" fill="${t.fg}">${name} · ${theme}</text></svg>`);
   composites.push({input:label,left:ox,top:oy},{input:await sharp(png).resize(192,192).toBuffer(),left:ox+5,top:oy+44},{input:await sharp(Buffer.from(fixed),{density:144}).resize(48,48).flatten({background:t.bg}).png().toBuffer(),left:ox+218,top:oy+114});
  }
  rows.push(`<article id="${id}"><div class="caption"><h2>${name}</h2><a href="${id}.svg" download>SVG</a></div><div class="pair">${panels.join('')}</div></article>`);
 }
 await sharp({create:{width:1120,height:1560,channels:4,background:'#ECE5DA'}}).composite(composites).png().toFile(path.join(root,'anteprime','tavola.png'));
 const css=`*{box-sizing:border-box}body{margin:0;background:#ECE5DA;color:#24211F;font:16px/1.5 system-ui,sans-serif}main{max-width:1080px;padding:44px 28px 64px;margin:auto}h1{font:400 clamp(34px,5vw,58px)/1.1 Georgia,serif;margin:0 0 20px;letter-spacing:-.025em}header{max-width:700px;margin-bottom:38px}p{max-width:66ch}a{color:inherit;text-underline-offset:4px}a:hover{text-decoration-thickness:2px}a:focus-visible,input:focus-visible{outline:3px solid #C4664F;outline-offset:4px}::selection{background:#C4664F;color:#FBF4E6}label{display:flex;align-items:center;gap:10px}input{accent-color:#C4664F;width:18px;height:18px}article{margin-bottom:36px}.caption{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:12px}h2{font-size:20px;font-weight:500;margin:0}.caption a{font-size:14px}.pair{display:grid;grid-template-columns:1fr 1fr}.panel{padding:20px 24px}.panel>span{font-size:14px}.alba{background:#ECE5DA;border:1px solid #D3C8B9}.notte{background:#14171B;color:#F1E8D8;border:1px solid #14171B}.samples{display:flex;align-items:center;justify-content:center;gap:42px;margin-top:12px}figure{margin:0;text-align:center}figcaption{font-size:12px;margin-top:12px}.art{position:relative}.art svg{display:block;width:100%;height:100%}.large{width:192px;height:192px}.small{width:48px;height:48px}.tiny{width:32px;height:32px}.usage{display:flex;flex-direction:column;gap:24px}.art::after{content:"";position:absolute;inset:0;pointer-events:none;background:url(grana.png);background-size:112px;opacity:.24;mix-blend-mode:multiply;mask-image:var(--silhouette);mask-size:100% 100%;mask-repeat:no-repeat}.notte .art::after{mix-blend-mode:soft-light;opacity:.35}.small::after,.notte .small::after{opacity:.06}.tiny::after{display:none}body.no-grain .art::after{display:none}footer{margin-top:48px;border-top:1px solid #D3C8B9;padding-top:20px;font-size:14px}@media(max-width:740px){main{padding:28px 16px 48px}.pair{grid-template-columns:1fr}.panel{padding:16px}h2{font-size:18px}}`;
 const html=`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lung-ta · Icone illustrate</title><style>${css}</style></head><body><main><header><h1>Le icone di Lung-ta</h1><p>Figure riconoscibili, campiture morbide e colore con grana. La serie sui fondi alba e notte, a 192 e 48 px.</p><label><input id="grain" type="checkbox" checked>Mostra la grana</label></header>${rows.join('')}<footer><p>Gli SVG sono vettoriali, con fondo trasparente e colori rimappabili. La texture è un livello separato, attenuato a 48 px e assente a 32 px.</p><p><a href="LEGGIMI.md">Ruoli colore e riferimenti</a> · <a href="anteprime/tavola.png">Tavola completa</a> · <a href="campioni/index.html">Campioni approvati</a></p></footer></main><script>for(const art of document.querySelectorAll('.art')){const mask=art.querySelector('svg').cloneNode(true);for(const node of mask.querySelectorAll('[fill]'))node.setAttribute('fill','black');art.style.setProperty('--silhouette','url("data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(mask))+'")')}document.querySelector('#grain').addEventListener('change',e=>document.body.classList.toggle('no-grain',!e.target.checked));</script></body></html>`;
 fs.writeFileSync(path.join(root,'anteprima.html'),html);
 fs.writeFileSync(path.join(root,'palette.json'),JSON.stringify({alba,notte,chakra},null,2)+'\n');
 console.log('Anteprima aggiornata, 24 PNG 1024 px, tavola e palette salvati.');
})();
