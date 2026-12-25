const fs=require('node:fs'),path=require('node:path')
require('./demo-build.cjs')
const folder=path.resolve(__dirname,process.env.VERCEL?'build/site':'../dist')
const files=JSON.parse(fs.readFileSync(path.resolve(__dirname,'build/worker/index.mjs'),'utf8').split('\n')[0].slice('const files='.length))
for(const [key,encoded] of Object.entries(files)){
 if(!/^\/(images\/)?[a-z0-9-]+\.(js|html|css|woff2|webp)$/.test(key))throw Error(key)
 const file=folder+key
 fs.mkdirSync(path.dirname(file),{recursive:true})
 let data=Buffer.from(encoded,'base64')
 if(key==='/app.js')data=Buffer.from(data.toString().replace('location.pathname === "/admin"','location.pathname.replace(/\\/$/,"") === "/admin"'))
 fs.writeFileSync(file,data)
}
for(const route of ['admin','shop']){
 fs.mkdirSync(folder+'/'+route,{recursive:true})
 fs.copyFileSync(folder+'/index.html',folder+'/'+route+'/index.html')
}
fs.copyFileSync('public/OFL.txt',folder+'/OFL.txt')
if(!process.env.VERCEL)fs.copyFileSync('../_redirects',folder+'/_redirects')
