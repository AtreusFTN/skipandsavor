import { bindJourney } from './journey.js';
import { clamp01 } from './progress.js';

const stage = document.querySelector<HTMLElement>('.stage')!;
const film = stage.querySelector('video')!;
const section = document.querySelector<HTMLElement>('.journey')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let progress = 0;
let playbackRequested = false;
let available = false;

function smooth(start: number, end: number, position: number) {
  const t = clamp01((position - start) / (end - start));
  return t * t * (3 - 2 * t);
}

function updateFilm() {
  if (!heroActive || reduced.matches || document.hidden) {
    film.pause();
    playbackRequested = false;
    return;
  }
  if (!assetsReady || !available || playbackRequested || film.ended) return;
  playbackRequested = true;
  film.play().catch(() => {
    if (film.paused) stage.classList.remove('show-pour');
  });
}

const portraitHero = matchMedia('(max-width: 767px) and (orientation: portrait)');
const engraving = stage.querySelector<HTMLCanvasElement>('.engraving')!;
const gl = engraving.getContext('webgl', { alpha:true, antialias:true, premultipliedAlpha:false });
const meshSource = document.querySelector('#letter-meshes')!;
const decode = (value:string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const boxes = [[.216,.162,.218,.069],[.073,.39,.438,.145],[.201,.469,.327,.041],[.213,.537,.326,.053]];
let drawLetters: ((edge:number, time:number)=>void) | undefined;
let lastTime = 1;

async function prepareLetters() {
  if (!gl) throw new Error('WebGL unavailable');
  const gpu = gl;
  function shader(type:number, source:string) {
    const result=gpu.createShader(type)!;
    gpu.shaderSource(result,source); gpu.compileShader(result);
    if (!gpu.getShaderParameter(result,gpu.COMPILE_STATUS)) throw Error(gpu.getShaderInfoLog(result) || 'Shader error');
    return result;
  }
  const program=gpu.createProgram()!;
  gpu.attachShader(program,shader(gpu.VERTEX_SHADER,`
    attribute vec3 point,normal;
    uniform vec4 box; uniform float settle,hero;
    varying vec3 n,local;
    varying vec2 screen;
    void main(){
      vec3 p=point/16000.;
      n=normal/16000.; local=p;
      screen=box.xy+vec2(p.x,1.-p.y)*box.zw+vec2(-.055-settle*.075,-.083)*p.z;
      screen.x += hero * (p.y-.5) * .019; screen.y -= hero * (p.x-.5) * .047; gl_Position=vec4(screen.x*2.-1.,1.-screen.y*2.,-.8*p.z,1.);
    }`));
  gpu.attachShader(program,shader(gpu.FRAGMENT_SHADER,`
    precision highp float;
    varying vec3 n,local;
    varying vec2 screen;
    uniform float edge,hero,opacity,polish; uniform sampler2D relief;
    void main(){
      if(hero>.5 && screen.x<edge) discard;
      vec3 normal=normalize(n);
      float d=texture2D(relief,local.xy).r*21.25;
      if(hero>.5 && normal.z>.7){
        vec2 deriv=vec2(texture2D(relief,local.xy+vec2(.00065,0.)).r-texture2D(relief,local.xy-vec2(.00065,0.)).r,
                        texture2D(relief,local.xy+vec2(0.,.003125)).r-texture2D(relief,local.xy-vec2(0.,.003125)).r)*10.;
        float slope=1.3*exp(-.13*d)*sin(d*.9-.6)+.42*exp(-.07*d);
        normal=normalize(vec3(-deriv*slope, .64));
      }
      float light=dot(normal,normalize(vec3(-.55,.7,.55)));
      float reflection=.5+.5*cos(local.y*7.+local.x*2.);
      vec3 gold=mix(vec3(.65,.34,.12),vec3(1.,.87,.58),reflection*.63+max(light,0.)*.35);
      vec3 side=mix(vec3(.18,.034,.018),vec3(.59,.22,.075),max(light,0.));
      vec3 color=mix(side,gold,smoothstep(.12,.88,n.z));
      if(hero>.5 && n.z>.65){
        vec3 reflectionDir=reflect(vec3(0.,0.,-1.),normal);
        float window=exp(-2.8*abs(reflectionDir.x+.48))+.55*exp(-8.*abs(reflectionDir.x-.56));
        color=mix(vec3(.46,.20,.055),vec3(1.,.92,.68),clamp(.26+window*.91+.2*reflection,0.,1.));
      }
      color+=vec3(.5,.35,.18)*pow(max(dot(normal,normalize(vec3(-.37,.4,.84))),0.),12.);
      if(hero<.5)color=mix(color,vec3(.98,.82,.61),.55);
      float band=abs(local.x+.13*local.y-polish);
      float glint=.68*exp(-24.*band)+.45*exp(-96.*band);
      color+=vec3(.52,.31,.12)*glint*smoothstep(.2,.9,n.z);
      gl_FragColor=vec4(color,opacity);
    }`));
  gpu.linkProgram(program);
  if (!gpu.getProgramParameter(program,gpu.LINK_STATUS)) throw Error('Could not link lettering');
  const compressed = decode(meshSource.textContent!.trim());
  const unpacked = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const payload: {meshes:string[][], field:string} = await new Response(unpacked).json();
  const data=payload.meshes;
  gpu.bindTexture(gpu.TEXTURE_2D,gpu.createTexture());
  gpu.texImage2D(gpu.TEXTURE_2D,0,gpu.LUMINANCE,1536,320,0,gpu.LUMINANCE,gpu.UNSIGNED_BYTE,decode(payload.field));
  gpu.texParameteri(gpu.TEXTURE_2D,gpu.TEXTURE_MIN_FILTER,gpu.LINEAR);
  gpu.texParameteri(gpu.TEXTURE_2D,gpu.TEXTURE_MAG_FILTER,gpu.LINEAR);
  gpu.texParameteri(gpu.TEXTURE_2D,gpu.TEXTURE_WRAP_S,gpu.CLAMP_TO_EDGE);
  gpu.texParameteri(gpu.TEXTURE_2D,gpu.TEXTURE_WRAP_T,gpu.CLAMP_TO_EDGE);
  const meshes=data.map(([v,i])=>{
    const vertices=gpu.createBuffer(), indices=gpu.createBuffer();
    gpu.bindBuffer(gpu.ARRAY_BUFFER,vertices); gpu.bufferData(gpu.ARRAY_BUFFER,decode(v),gpu.STATIC_DRAW);
    const bytes=decode(i);
    gpu.bindBuffer(gpu.ELEMENT_ARRAY_BUFFER,indices); gpu.bufferData(gpu.ELEMENT_ARRAY_BUFFER,bytes,gpu.STATIC_DRAW);
    return {vertices,indices,count:bytes.length/2};
  });
  const point=gpu.getAttribLocation(program,'point'), normal=gpu.getAttribLocation(program,'normal');
  const uniform=(key:string)=>gpu.getUniformLocation(program,key);
  const settle=uniform('settle'), polish=uniform('polish');
  const box=uniform('box'), edge=uniform('edge'), hero=uniform('hero'), opacity=uniform('opacity');
  drawLetters=(boundary,t)=>{
    const scale=Math.min(devicePixelRatio,2);
    const w=Math.max(1,Math.round(stage.clientWidth*scale)), h=Math.max(1,Math.round(stage.clientHeight*scale));
    if(engraving.width!==w || engraving.height!==h){engraving.width=w;engraving.height=h;}
    gpu.viewport(0,0,w,h);gpu.useProgram(program);
    gpu.clearColor(0,0,0,0);gpu.clear(gpu.COLOR_BUFFER_BIT|gpu.DEPTH_BUFFER_BIT);
    gpu.enable(gpu.DEPTH_TEST);gpu.enableVertexAttribArray(point);gpu.enableVertexAttribArray(normal);
    const sweep = t < 1 ? 1.4-1.8*smooth(.42,.77,t) : -.4+1.9*Math.min(1,((elapsed-4200)%4600)/1700);
    gpu.uniform1f(polish,reduced.matches ? -1 : sweep);gpu.uniform1f(edge,portraitHero.matches ? .50+(boundary-.292)*1.74 : boundary);gpu.uniform1f(settle,1-smooth(.12,.71,t));
    meshes.forEach((m,i)=>{
      if(i !== 1) return;
      const [x,y,width,height]=boxes[i];
      const proportion=Math.min(1.15,w/h/1.60);
      if (portraitHero.matches) gpu.uniform4f(box,.10,.646,.80,Math.min(.105,.27*w/h));
      else gpu.uniform4f(box,x,y,width,height*proportion);gpu.uniform1f(hero,Number(i===1));
      gpu.uniform1f(opacity,i===1?1:i===0?smooth(0,.13,t):smooth(.6+(i-2)*.08,.84+(i-2)*.08,t));
      gpu.bindBuffer(gpu.ARRAY_BUFFER,m.vertices);gpu.bindBuffer(gpu.ELEMENT_ARRAY_BUFFER,m.indices);
      gpu.vertexAttribPointer(point,3,gpu.SHORT,false,12,0);gpu.vertexAttribPointer(normal,3,gpu.SHORT,false,12,6);
      gpu.drawElements(gpu.TRIANGLES,m.count,gpu.UNSIGNED_SHORT,0);
    });
  };
  presentLetters(lastTime);
  stage.dataset.typeRenderer = 'mesh';
}
function showAccessibleFallback() {
  drawLetters = undefined;
  stage.dataset.typeRenderer = 'html';
}
const letteringReady = prepareLetters().catch(showAccessibleFallback);
engraving.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  showAccessibleFallback();
});
engraving.addEventListener('webglcontextrestored', () => {
  void prepareLetters().catch(showAccessibleFallback);
});
new ResizeObserver(()=>presentLetters(lastTime)).observe(stage);

function presentLetters(t:number) {
  lastTime=t;
  const reveal = smooth(.34,.60,t);
  drawLetters?.(.56 - .59 * reveal,t);
  stage.classList.toggle('letters-ready',t >= .34);
  stage.style.setProperty('--headline-cover',(100 * (1-reveal))+'%');
  stage.style.setProperty('--intro-light', String(smooth(0,.24,t)));
  stage.style.setProperty('--motto-in', String(smooth(.12,.28,t)));
  stage.style.setProperty('--pre-in', String(smooth(.19,.36,t)));
  stage.style.setProperty('--post-in', String(smooth(.53,.70,t)));
  stage.style.setProperty('--sign-in', String(smooth(.66,.84,t)));
  stage.style.setProperty('--action-in', String(smooth(.78,.96,t)));
  const lift=smooth(.14,.39,t);
  const release=smooth(.4,.79,t);
  const offset=.78-1.39*lift+1.39*release;
  stage.style.setProperty('--crest-y',offset*100+'%');
  stage.style.setProperty('--crest-opacity',t>.14 && t<.79 ? '1' : '0');
}
let entrance = 0;
let elapsed = 0;
let previousFrame = 0;
let entranceFrame = 0;
let assetsReady = false;
let heroActive = false;

function scheduleEntrance() {
  if (entranceFrame || !heroActive || !assetsReady || document.hidden || reduced.matches || (entrance >= .5 && !drawLetters)) return;
  entranceFrame = requestAnimationFrame(advanceEntrance);
}
function advanceEntrance(now:number) {
  entranceFrame = 0;
  if (previousFrame) elapsed += Math.min(now-previousFrame,100);
  previousFrame = now;
  entrance = .5*clamp01(elapsed/4200);
  if (elapsed > 4300) {
    drawLetters?.(-.03,1);
    scheduleEntrance();
  } else render(progress);
}
function resetEntrance() {
  film.pause();
  playbackRequested = false;
  stage.classList.remove('show-pour');
  if (available) film.currentTime = 0;
  cancelAnimationFrame(entranceFrame);
  entranceFrame = previousFrame = elapsed = entrance = 0;
}
const collection = section.querySelector<HTMLElement>('.membership')!;
const collectionLines = [
  { element: collection.querySelector<HTMLElement>('.monthly')!, start: .69, end: .83 },
  { element: collection.querySelector<HTMLElement>('h2 em')!, start: .72, end: .87 },
  { element: collection.querySelector<HTMLElement>('dl > div:first-child')!, start: .78, end: .92 },
  { element: collection.querySelector<HTMLElement>('dl > div:last-child')!, start: .84, end: .98 }
];
const heroChapter = stage.closest<HTMLElement>('.campaign')!;
const ribbonLayers = [heroChapter,collection].map(chapter=>{
  const canvas=document.createElement('canvas');
  canvas.className='chocolate-ribbon';
  canvas.setAttribute('aria-hidden','true');
  chapter.prepend(canvas);
  return {canvas,ctx:canvas.getContext('2d'),chapter};
});
function pourAcrossChapters(p:number) {
  const active=!reduced.matches && p>.54;
  for(const layer of ribbonLayers) layer.canvas.hidden=!active;
  if(!active) return;
  const hero=heroChapter.getBoundingClientRect(), room=stage.getBoundingClientRect();
  const destination=collection.getBoundingClientRect();
  const title=collectionLines[0].element.getBoundingClientRect();
  const photoScale=Math.max(room.width/1672,room.height/941);
  const mobile=matchMedia('(max-aspect-ratio:4/5)').matches;
  const x=mobile?room.left+room.width*.81:room.left+(room.width-1672*photoScale)*.76+1672*photoScale*.81;
  const y=mobile?room.top+room.height*.335:room.top+(room.height-941*photoScale)*.5+941*photoScale*.335;
  const baseline=title.bottom-2, end=title.right+3;
  const seam=destination.left, bank=hero.top+hero.height*.76;
  const head=smooth(.54,.94,p),tail=.79*smooth(.79,1,p);
  const width=Math.max(5,Math.min(17,hero.width*.012));
  function point(t:number) {
    // Joined cubic curves from the glass lip across the stone to the title.
    let a,b,c,d,u;
    if(t<.37){
      u=t/.37;a=[x,y];b=[x+width*2,y+width];c=[x-width*5,bank];d=[x+width*4,bank];
    }else if(t<.79){
      u=(t-.37)/.42;a=[x+width*4,bank];b=[seam+hero.width*.12,bank];c=[title.left-hero.width*.14,baseline+6];d=[title.left,baseline+6];
    }else{
      u=(t-.79)/.21;a=[title.left,baseline+6];b=[title.left+title.width*.3,baseline+8];c=[end-title.width*.24,baseline+1];d=[end,baseline+2];
    }
    const v=1-u;
    return [0,1].map(i=>v*v*v*a[i]+3*v*v*u*b[i]+3*v*u*u*c[i]+u*u*u*d[i]);
  }
  const samples: {x:number,y:number,nx:number,ny:number}[]=[];
  for(let i=0;i<=110;i++){
    const t=tail+(head-tail)*i/110;
    const pos=point(t),next=point(Math.min(1,t+.001)),prev=point(Math.max(0,t-.001));
    const dx=next[0]-prev[0],dy=next[1]-prev[1],length=Math.hypot(dx,dy)||1;
    const taper=Math.min(1,Math.sqrt(i/5),Math.sqrt((110-i)/4));
    const radius=width*(.23+.84*(1-smooth(.55,.84,t)))*taper;
    samples.push({x:pos[0],y:pos[1],nx:-dy/length*radius,ny:dx/length*radius});
  }
  for(const {ctx,canvas,chapter} of ribbonLayers){
    if(!ctx)continue;
    const bounds=chapter.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,1.5);
    const w=Math.round(bounds.width*ratio),h=Math.round(bounds.height*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,bounds.width,bounds.height);
    ctx.translate(-bounds.left,-bounds.top);
    function strip(top:number,bottom:number,color:string){
      const brush=ctx!;
      brush.beginPath();
      for(const s of samples)brush.lineTo(s.x+top*s.nx,s.y+top*s.ny);
      for(let i=samples.length-1;i>=0;i--){const s=samples[i];brush.lineTo(s.x+bottom*s.nx,s.y+bottom*s.ny);}
      brush.closePath();brush.fillStyle=color;brush.fill();
    }
    strip(-1,1,'#37180e');strip(-.94,.64,'#622b17');strip(-.84,.16,'#884527');
    strip(-.73,-.49,'#ba7850');strip(-.68,-.61,'#f2bf8c');strip(.48,.66,'#743b23');
  }
}
let previousTransition = NaN;
function traceTransition(p: number) {
  const position = reduced.matches ? -1 : Math.max(.56,p);
  if (position === previousTransition) return;
  previousTransition = position;
  const glide = reduced.matches ? 0 : smooth(.60,1,p);
  const shade = reduced.matches ? 0 : smooth(.57,.79,p);
  section.style.setProperty('--counter-glide', (glide*23)+'%');
  section.style.setProperty('--counter-shadow', String(shade*.36));
  collection.style.setProperty('--stone-slide', (reduced.matches ? 0 : (1-glide)*-6)+'%');
  collection.style.setProperty('--seam', (reduced.matches ? 0 : Math.sin(Math.PI*glide)*4)+'%');
  for (const {element,start,end} of collectionLines) {
    const amount = reduced.matches ? 1 : smooth(start,end,p);
    element.style.opacity=String(amount);
    element.style.transform='translateY('+((1-amount)*.68)+'em)';
    element.style.clipPath='inset(0 0 '+((1-amount)*100)+'% 0)';
  }
  pourAcrossChapters(p);
}
function render(p: number) {
  progress=p;
  // Hysteresis keeps small scroll oscillations at the seam from restarting the film.
  const visible = heroActive ? p < .86 : p <= .74;
  if (visible !== heroActive) {
    resetEntrance();
    heroActive = visible;
  }
  scheduleEntrance();
  const position = reduced.matches || !heroActive ? .5 : entrance;
  presentLetters(reduced.matches ? 1 : clamp01(position / .50));
  const exit = smooth(.60,.96,p);
  stage.style.setProperty('--zoom',String(1+(reduced.matches ? 0 : .28*(1-smooth(.018,.36,position)))+.012*exit));
  stage.style.setProperty('--pan',(exit*2)+'%');
  traceTransition(p);
  updateFilm();
}

function configure() {
  if (!reduced.matches && !film.src && film.dataset.src) {
    film.preload = 'auto';
    film.src = film.dataset.src!;
  }
  render(progress);
}
film.addEventListener('loadeddata', () => { available = true; render(progress); });
film.addEventListener('playing', () => stage.classList.add('show-pour'));
film.addEventListener('error', () => { available = false; stage.classList.remove('show-pour'); render(progress); });
reduced.addEventListener('change', configure);
configure();
function installCoffeeScene() {
  const chapter=document.querySelector<HTMLElement>('#coffee')!;
  const plate=chapter.querySelector<HTMLImageElement>('.gym-plate')!;
  const hand=chapter.querySelector<HTMLElement>('.coffee-hand')!;
  const cup=chapter.querySelector<HTMLCanvasElement>('.espresso')!;
  const ctx=cup.getContext('2d');
  if(!ctx)return;
  const paint=ctx;
  let phase=0, raf=0, last=0, visible=false;
  const width=1672,height=941;
  hand.style.backgroundImage='url("'+plate.src+'")';
  function ellipse(x:number,y:number,rx:number,ry:number,color:string|CanvasGradient){
    paint.beginPath();paint.ellipse(x,y,rx,ry,0,0,2*Math.PI);paint.fillStyle=color;paint.fill();
  }
  function draw(){
    const tilt=-.028*(smooth(.03,.28,phase)-smooth(.73,.96,phase));
    hand.style.transform='rotate('+tilt+'rad)';
    if(cup.width!==width){cup.width=width;cup.height=height;}
    paint.clearRect(0,0,width,height);
    const cx=954,base=865,top=795;
    const shadow=paint.createRadialGradient(cx+15,base+4,2,cx+15,base+4,98);
    shadow.addColorStop(0,'#150a04b8');shadow.addColorStop(1,'#150a0400');ellipse(cx+15,base+5,98,14,shadow);
    ellipse(cx,base+1,80,13,'#947052');ellipse(cx,base-2,81,13,'#e0c8a5');
    paint.lineWidth=9;paint.strokeStyle='#b89977';paint.beginPath();paint.ellipse(cx+46,top+25,21,17,-.4,0,Math.PI*2);paint.stroke();
    // Revolve a porcelain profile around its vertical axis, then project it at the camera elevation.
    const profile=[[0,48],[9,48],[34,44],[56,35],[65,26],[67,24]];
    for(let i=0;i<64;i++){
      const a=i*Math.PI/64,b=(i+1)*Math.PI/64;
      const light=.47+.53*Math.max(0,Math.cos((a+b)/2-2.35));
      paint.fillStyle='rgb('+[245,227,200].map(c=>Math.round(c*light)).join(',')+')';
      paint.beginPath();
      for(const [y,r] of profile)paint.lineTo(cx+r*Math.cos(a),top+y+10*Math.sin(a)*r/48);
      for(let j=profile.length-1;j>=0;j--){const [y,r]=profile[j];paint.lineTo(cx+r*Math.cos(b),top+y+10*Math.sin(b)*r/48);}
      paint.closePath();paint.strokeStyle=paint.fillStyle;paint.lineWidth=.75;paint.fill();paint.stroke();
    }
    ellipse(cx,top,48,10.5,'#eed9b9');ellipse(cx,top,43,7.8,'#755136');
    const fill=smooth(.23,.79,phase);
    ellipse(cx,top+2-fill,40+fill*2,5+fill*1.7,'#583018');
    const flow=smooth(.18,.30,phase)*(1-smooth(.73,.87,phase));
    const dx=964-1290,dy=725-495;
    const sx=1290+dx*Math.cos(tilt)-dy*Math.sin(tilt),sy=495+dx*Math.sin(tilt)+dy*Math.cos(tilt);
    if(flow>.001){
      const ex=sx-8,ey=sy+(top-sy)*smooth(.18,.31,phase);
      paint.lineWidth=2+4*flow;paint.lineCap='round';paint.strokeStyle='#713314';
      paint.beginPath();paint.moveTo(sx,sy);paint.quadraticCurveTo(sx-6,sy+7,ex,ey);paint.stroke();
      paint.lineWidth=1.3*flow;paint.strokeStyle='#d88b47';paint.stroke();
      if(phase>.31){paint.beginPath();paint.ellipse(ex,top+1,5+10*Math.pow(Math.sin(phase*46),2),2,0,0,2*Math.PI);paint.strokeStyle='#bf8755';paint.stroke();}
    }
    chapter.style.setProperty('--coffee-camera',String(1+.13*(1-smooth(.08,.74,phase))));
    chapter.style.setProperty('--coffee-text',String(smooth(.30,.63,phase)));
  }
  function tick(now:number){
    raf=0;if(!visible||document.hidden)return;
    phase=Math.min(1,phase+(last?Math.min(100,now-last):0)/4900);last=now;draw();
    if(phase<1)raf=requestAnimationFrame(tick);
  }
  function run(){if(visible&&!document.hidden&&!raf&&phase<1)raf=requestAnimationFrame(tick);}
  section.addEventListener('coffee-progress',event=>{
    const p=(event as CustomEvent<number>).detail;
    if(p<.32){visible=false;phase=last=0;cancelAnimationFrame(raf);raf=0;return;}
    visible=true;if(reduced.matches){phase=1;draw();}else run();
  });
  document.addEventListener('visibilitychange',()=>{last=0;run();});
  draw();
}
installCoffeeScene();

bindJourney(section, render);

const photograph = stage.querySelector<HTMLImageElement>('img')!;
Promise.all([letteringReady, photograph.decode().catch(()=>undefined)]).then(()=>{
  assetsReady=true;
  render(progress);
});
document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(entranceFrame);
  entranceFrame=previousFrame=0;
  updateFilm();
  scheduleEntrance();
});
addEventListener('pageshow',event=>{
  if (event.persisted) { resetEntrance(); render(progress); }
});
new ResizeObserver(()=>{previousTransition=NaN;traceTransition(progress);}).observe(collection);



