const {chromium}=require('playwright')
;(async()=>{
 const fs=require('node:fs'),path=require('node:path')
 const root=path.resolve(__dirname,'../dist')
 const server=require('node:http').createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname
 if(['/', '/admin','/shop'].includes(name))name='/index.html'
 const file=path.resolve(root,'.'+name)
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return}
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream')
 fs.createReadStream(file).pipe(res)
 }).listen(4439,'127.0.0.1')
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 p.setDefaultTimeout(18000);p.on('requestfailed',r=>console.log(r.url().slice(0,95),r.failure()));p.on('pageerror',e=>console.log(e.message));p.on('dialog',async d=>{console.log(d.message());await d.accept()})
 const url=process.argv[2]||'http://127.0.0.1:4439'
 for(const path of ['/','/shop','/admin']){
 const res=await p.goto(url+path,{waitUntil:'domcontentloaded',timeout:35000})
 console.log(res.status(),p.url())
 await p.waitForSelector(path==='/admin'?'.metrics':'.card')
 console.log((await p.innerText('main')).slice(0,100))
 if(path==='/shop'){
 await p.click('.card');await p.click('dialog .primary');await p.click('dialog .primary')
 await p.click('form button.primary');await p.waitForSelector('text=#10001')}
 if(path==='/admin'){await p.waitForSelector('text=#10001');await p.click('nav button:nth-child(5)');await p.click('.sku button');await p.click('#sell');await p.waitForSelector('#notice:has-text("Sotildi")')}
 }
 }finally{await b.close();server.close()}
})()
