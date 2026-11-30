import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import postcss from 'postcss';
import nano from 'next/dist/compiled/cssnano-simple/index.js';
import terser from 'next/dist/compiled/terser/bundle.min.js';

const out = path.resolve('production');
fs.mkdirSync(out,{recursive:true});
let html = fs.readFileSync('index.html','utf8');
const css = postcss.parse(fs.readFileSync('style.css','utf8'));
const names = new Map();
const classes = /\.([a-zA-Z_][\w-]*)/g;
css.walkRules(rule => {
  for(const [,name] of rule.selector.matchAll(classes)){
    if(!name.startsWith('lenis') && !names.has(name)) names.set(name,'z'+crypto.randomBytes(6).toString('hex'));
  }
});
const selectors = s=>s.replace(classes,(match,name)=>names.has(name)?'.'+names.get(name):match);
css.walkRules(rule=>{rule.selector=selectors(rule.selector)});
const style = await postcss([nano()]).process(css,{from:undefined});
fs.writeFileSync(path.join(out,'style.css'),style.css);
html=html.replace(/\bclass=(["'])(.*?)\1/g,(_,quote,list)=>'class='+quote+list.split(/\s+/).map(c=>names.get(c)??c).join(' ')+quote);
fs.writeFileSync(path.join(out,'index.html'),html.replace(/<!--[^]*?-->/g,'').replace(/>\s*\n\s*</g,'><').trim());
async function bundle(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,entry.name);
    if(entry.isDirectory()){await bundle(file);continue}
    if(!file.endsWith('.js')) continue;
    let code=fs.readFileSync(file,'utf8');
    if(!file.includes('lenis')) {
      code=code.replace(/(className\s*=\s*|classList\.(?:add|remove|toggle|contains)\(\s*)(['"])([\w-]+)\2/g,(_,prefix,q,c)=>prefix+q+(names.get(c)??c)+q);
      code=code.replace(/(['"])([^'"\n]*?)\1/g,(s,q,value)=>value.includes('.')&&!value.includes('/')?q+selectors(value)+q:s);
    }
    const dest=path.join(out,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,(await terser.minify(code,{module:true})).code);
  }
}
await bundle('dist');
fs.cpSync('assets',path.join(out,'assets'),{recursive:true});
