import {readdir,readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import path from 'node:path';
const output='dist';
await rm(output,{recursive:true,force:true});await mkdir(output);
const excluded=new Set(['dist','.git','.github','functions','server','saeonnuri-api-files','node_modules','source-photos','README.md','README_UPLOAD.txt','업로드안내.txt','SEO_다음단계.txt','NAVER_소유확인_안내.txt','매물등록_입력양식.txt']);
async function copy(dir='') {
 for(const entry of await readdir(dir||'.',{withFileTypes:true})) {
  if(!dir && (excluded.has(entry.name)||entry.name==='build-cloudflare.mjs'))continue;
  const source=path.join(dir,entry.name),dest=path.join(output,source);
  if(entry.isDirectory()){await mkdir(dest,{recursive:true});await copy(source);continue;}
  if(!entry.isFile()||source.endsWith('.zip')||entry.name==='_worker.js')continue;
  if(/\.(html|css|js)$/.test(source)) {
   let text=await readFile(source,'utf8');
   text=text.replaceAll('/saeonnuri/','/');
   if(source.endsWith('.html'))text=text.replace(/<meta\s+name=["']robots["']\s+content=["']noindex,\s*nofollow["']\s*\/?>(?:\r?\n)?/gi,'');
   if(source==='intake/intake.js')text=text.replaceAll('https://saeonnuri-realestate.pages.dev/api/','/api/');
   await writeFile(dest,text);
  }else await copyFile(source,dest);
 }
}
await copy();
await writeFile(path.join(output,'robots.txt'),'User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://www.saeonnuri.com/sitemap.xml\n');
await writeFile(path.join(output,'_routes.json'),JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
console.log('Cloudflare site prepared in dist; API functions remain at repository root.');
