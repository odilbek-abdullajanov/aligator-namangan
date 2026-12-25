const fs=require('node:fs'),read=f=>fs.readFileSync(f,'utf8').replaceAll('\r','')
process.chdir(__dirname)
fs.mkdirSync('build/worker',{recursive:true})
const backend=read('server.cjs'),part=(a,b)=>backend.slice(backend.indexOf(a),backend.indexOf(b,backend.indexOf(a)+a.length))
const api=`
async function api(path,b){
 const url='/api/'+path, json=x=>x
 function check(ok){if(!ok)throw Error('Invalid')}
 const read=()=>JSON.parse(localStorage.showcase||'null')
 const save=s=>{s.revision=Date.now();localStorage.showcase=JSON.stringify(s)}
 ${part('if (!read())','const clickReady =')}
 const s=read()
 if(path==='revision')return s.revision
 if(path==='data')return {...s,barcodes:s.barcodes||{},pay:false,clickReady:false}
 if(path==='logout'){location.href='/';return true}
 ${part('function stock(', 'function merchant(')}
 try{
 ${part('if (url === "/api/order"', 'return json({\n          id: o.id')}
 return {id:o.id}
 }
 ${part('if (url === "/api/void-sale")','json(true);').replace(/img = crypto.randomUUID[\s\S]*?fs\.writeFileSync\([\s\S]*?\);/,'img=file;')}
 return true
 }catch(e){alert(t('Qoldiq, narx yoki brauzer xotirasini tekshiring.|Проверьте остаток, цену или память браузера.'));throw e}
}
`
let app=read('public/app.js').replace(/async function api[\s\S]*?(?=async function refresh)/,()=>api)
.replace('/images/${p.img}',"${p.img.startsWith('data:')?p.img:'/images/'+p.img}")
.replace('name="customer"','name="customer" value="Demo"').replace('value="+998"','value="+998000000000"')
.replace('Buyurtma|Заказ','Demo buyurtma|Демо-заказ')
.replace('Sotuvchi siz bilan bog‘lanadi.|Продавец свяжется с вами.','Sinov buyurtmasi faqat shu brauzerda saqlandi.|Тестовый заказ сохранён только в этом браузере.')
.replace('Buyurtma qabul qilindi|Заказ принят','Demo buyurtma|Демо-заказ')
.replace('<form onsubmit="place(event)">','<p>${t("Sinov rejimi. Haqiqiy ma’lumot kiritmang.|Демо. Не вводите личные данные.")}</p><form onsubmit="place(event)">')
.replace('ALIGATOR &nbsp; /','ALIGATOR DEMO &nbsp; /')
const assets={}
for(const name of ['index.html','images/lion.webp','app.js','admin.js','register.js','style.css','font.woff2','ru.woff2',...Array.from({length:9},(_,i)=>'images/'+i+'.webp'),...Array.from({length:9},(_,i)=>'images/new'+i+'.webp'),'images/h0.webp','images/h1.webp','images/h2.webp']){
 let data=fs.readFileSync('public/'+name)
 if(name==='app.js')data=Buffer.from(app)
 if(name==='admin.js')data=Buffer.from(read('public/admin.js').replace('Savdo markazi|Управление','Kassa va ombor · Demo|Управление · Демо').replace("api('logout',{}).then(()=>location.reload())","location.href='/'"))
 if(name==='index.html')data=Buffer.from(read('public/index.html').replace('<title>','<meta name="robots" content="noindex,nofollow"><title>Demo · ').replace('<main>',`<div class="demoNote">DEMO · <a href="/shop">Shop</a> &nbsp; / &nbsp; <a href="/admin">Admin</a></div><main>`))
 if(name==='style.css')data=Buffer.from(read('public/style.css')+'\n.demoNote{background:#28211b;color:#fff;font-size:12px;text-align:center;padding:5px;letter-spacing:.1em}.demoNote a{text-decoration:underline}#hero{height:calc(100svh - 27px)}')
 if(name.endsWith('.js'))new Function(data.toString())
 assets['/'+name]=data.toString('base64')
}
fs.writeFileSync('build/worker/index.mjs',`const files=${JSON.stringify(assets)}
export default {fetch(request){
 let p=new URL(request.url).pathname
 if(p==='/admin/'||p==='/shop/')return Response.redirect(new URL(p.slice(0,-1),request.url),302)
 if(['/','/shop','/admin'].includes(p))p='/index.html'
 if(!Object.hasOwn(files,p))return new Response("Not found",{status:404})
 const type={js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css',woff2:'font/woff2',webp:'image/webp'}[p.split('.').pop()]
 const data=Uint8Array.from(atob(files[p]),c=>c.charCodeAt(0))
 return new Response(data,{headers:{'Content-Type':type,'Cache-Control':p.endsWith('webp')?'public,max-age=86400':'no-cache','X-Robots-Tag':'noindex'}})
}}`)
console.log('Built demo',app.length,api.length,api.includes('fs.'),api.includes('PAYME_KEY'))
