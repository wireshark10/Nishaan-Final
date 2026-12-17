// Build an allowlisted static release. Use a new destination to avoid stale private files.
import {mkdir, readFile, writeFile, copyFile, readdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
const dest=resolve(process.argv[2]||'pages-dist')
const source=name=>new URL('../extra/'+name,import.meta.url)
await mkdir(dest,{recursive:true})
if((await readdir(dest)).length) throw Error('Use a fresh, empty output directory.')
for(const [src,name] of [['replay.html','index.html'],['rapid.html','rapid.html']]){
  let html=(await readFile(source(src),'utf8')).replaceAll('href="replay.html"','href="index.html"')
  if(/\bfetch\(|BHARATGEN_|<script src=|localhost|127\.0\.0\.1/.test(html))throw Error('Unexpected dependency in '+src)
  if(name==='index.html')html=html.replace('<p class="masthead-note">','<p class="masthead-note"><a href="intake.mp4" style="color:#175149;font-weight:650">Watch live intake · 29s ↗</a> · <a href="walkthrough.mp4" style="color:#175149;font-weight:650">Full tour ↗</a> · ')
  await writeFile(join(dest,name),html)
}
for(const video of ['walkthrough.mp4','intake.mp4']) await copyFile(source(video),join(dest,video))
await writeFile(join(dest,'.nojekyll'),'')
console.log('Static release ready. Five files. No endpoint, credentials or private data files.')
