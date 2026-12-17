import {readFile,writeFile} from 'node:fs/promises'
const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8')
const [html,css,app,engine,groups,report]=await Promise.all(['src/public/rapid.html','src/public/style.css','src/public/rapid.js','src/engine.mjs','evaluation/rapid/groups.json','evaluation/rapid/results.json'].map(read))
const staticData={groups:JSON.parse(groups),rows:JSON.parse(report).rows}
const helper=engine.slice(engine.indexOf('function tokens'),engine.indexOf('function norm(')).replaceAll('export function','function')
const script=app.replace(/const response=await fetch\('\/api\/rapid'[\s\S]+?\.results;/,"throw Error('Offline mode');").replace("archiveData||await (await fetch('/api/rapid-info')).json()","archiveData")
const page=html.replaceAll('href="/"','href="replay.html"').replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+'</style>').replace('<script src="/rapid.js" defer></script>','').replace('</body>',()=>'<script>window.nishaanArchive='+JSON.stringify(staticData).replaceAll('<','\\u003c')+';\n'+helper+'\n'+script+'</script></body>')
if(/\bfetch\(|BHARATGEN_|script src=/.test(page))throw Error('Archive must be self-contained')
await writeFile(new URL('../extra/rapid.html',import.meta.url),page)
