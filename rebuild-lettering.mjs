import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {ExtrudeGeometry} from 'three';
import {Font} from 'three/addons/loaders/FontLoader.js';
import {TTFLoader} from 'three/addons/loaders/TTFLoader.js';
const files=['C:/Windows/Fonts/timesi.ttf','assets/bodoni-moda-roman.ttf','C:/Windows/Fonts/times.ttf','C:/Windows/Fonts/timesi.ttf'];
const encode=a=>Buffer.from(a.buffer).toString('base64');
let field;
const meshes=['Stop wasting','HUNDREDS','ON SUPPLEMENTS.','Make delicious shakes.'].map((line,i)=>{
 const loader=new TTFLoader();const bytes=fs.readFileSync(files[i]);
 const font=new Font(loader.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const shapes=font.generateShapes(line,100);const main=i===1;
 const g=new ExtrudeGeometry(shapes,{depth:main?11:1.25,bevelEnabled:true,bevelSize:main?1.25:.16,bevelThickness:main?1.7:.24,bevelSegments:main?3:1,curveSegments:main?9:5});
 g.computeBoundingBox();
 const {min,max}=g.boundingBox,dx=max.x-min.x,dy=max.y-min.y;
 if(main){
 const w=1536,h=320,dist=new Uint8Array(w*h).fill(255);
 for(const shape of shapes) for(const curve of [shape,...shape.holes]){
 const pts=curve.getPoints(18);
 for(let k=1;k<pts.length;k++){
 const a=pts[k-1],b=pts[k];
 const ax=(a.x-min.x)/dx*w,ay=(a.y-min.y)/dy*h,bx=(b.x-min.x)/dx*w,by=(b.y-min.y)/dy*h;
 const vx=bx-ax,vy=by-ay,length=vx*vx+vy*vy;
 if(!length)continue;
 for(let y=Math.max(0,Math.floor(Math.min(ay,by)-20));y<Math.min(h,Math.ceil(Math.max(ay,by)+20));y++){
 for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-20));x<Math.min(w,Math.ceil(Math.max(ax,bx)+20));x++){
 const t=Math.max(0,Math.min(1,((x+.5-ax)*vx+(y+.5-ay)*vy)/length));
 const d=Math.hypot(x+.5-ax-t*vx,y+.5-ay-t*vy);
 dist[y*w+x]=Math.min(dist[y*w+x],Math.round(d*12));}}}}
 field=encode(dist);
 }
 const v=[],idx=[],unique=new Map(),p=g.attributes.position,n=g.attributes.normal;
 for(let j=0;j<p.count;j++){const values=[(p.getX(j)-min.x)/dx,(p.getY(j)-min.y)/dy,p.getZ(j)/100,n.getX(j),n.getY(j),n.getZ(j)].map(k=>Math.round(k*16000));
 const key=values.join(',');if(!unique.has(key)){unique.set(key,v.length/6);v.push(...values);}idx.push(unique.get(key));}
 if(v.length/6>65535)throw Error('index overflow '+i);
 return [encode(new Int16Array(v)),encode(new Uint16Array(idx))];
});
const html=fs.readFileSync('index.html','utf8').replace(/(id="letter-meshes">)[^<]+/,(_,tag)=>tag+gzipSync(JSON.stringify({meshes,field}),{level:9}).toString('base64'));
fs.writeFileSync('index.html',html);


