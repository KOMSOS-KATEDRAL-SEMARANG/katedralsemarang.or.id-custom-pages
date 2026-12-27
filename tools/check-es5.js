// Fails when anything an old browser has to parse is newer than ES5
const fs=require('fs'),path=require('path'),acorn=require('acorn');
const ROOT=path.join(__dirname,'..');
let bad=0;
function check(label,code){try{acorn.parse(code,{ecmaVersion:5})}catch(e){bad++;console.log('NOT ES5 '+label+': '+e.message)}}
function html(file){
 const s=fs.readFileSync(path.join(ROOT,file),'utf8');let n=0;
 for(const m of s.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!/ld\+json|\ssrc=/.test(m[1]))check(file+' script '+ ++n,m[2]);
}
check('kt-embed.js',fs.readFileSync(path.join(ROOT,'wordpress/kt-embed.js'),'utf8'));
html('wordpress/kt-embed.html');
for(const d of fs.readdirSync(path.join(ROOT,'public')))if(d!=='backup'&&fs.existsSync(path.join(ROOT,'public',d,'legacy.html')))html('public/'+d+'/legacy.html');
for(const f of fs.readdirSync(path.join(ROOT,'public/vendor')))check('vendor/'+f,fs.readFileSync(path.join(ROOT,'public/vendor',f),'utf8'));
if(bad)process.exit(1);
console.log('All legacy code parses as ES5');
