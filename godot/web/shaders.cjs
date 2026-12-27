// Writes down every graphics program the game makes, for shaders.py. Needs Playwright and a server with the built page.
// node shaders.cjs <address of the page> <query> <seconds> <out.json>; add &phone to the query for a phone
const { chromium } = require('playwright'); const fs=require('fs'); const [page,q,stay,out]=process.argv.slice(2);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({viewport:{width:1280,height:640},...(/phone/.test(q)?{hasTouch:true,isMobile:true,viewport:{width:844,height:390}}:{})}); const p=await c.newPage();
await p.addInitScript(()=>{window.PR=[];window.CTX=[];const G=WebGL2RenderingContext.prototype,w=(n,f)=>{const o=G[n];G[n]=function(...a){f.call(this,...a);return o.apply(this,a)}};
 for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])G[n]=function(){};
 const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,a){if(this.id==='canvas')CTX.push([k,a]);return gc.call(this,k,a)};
 w('shaderSource',(s,t)=>s.src=t);w('attachShader',(p,s)=>(p.sh||=[]).push(s.src));w('transformFeedbackVaryings',(p,v,m)=>p.tf=[[...v],m]);w('bindAttribLocation',(p,i,n)=>(p.at||={})[n]=i);w('linkProgram',p=>PR.push({s:p.sh,tf:p.tf,at:p.at,t:Math.round(performance.now())}));});
p.on('console',m=>{const s=m.text();if(/^ow /.test(s))console.log(s)});
await p.goto(page+q); await p.waitForSelector('#go:not([hidden])',{timeout:60000}); await p.click('#go'); await p.waitForTimeout(+stay*1000);
const r=await p.evaluate(()=>({PR,CTX}));fs.writeFileSync(out,JSON.stringify(r.PR));console.log(r.PR.length,JSON.stringify(r.CTX));process.exit()})().catch(e=>{console.log(String(e).slice(0,300));process.exit()});
