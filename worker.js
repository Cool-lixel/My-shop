addEventListener('fetch', event=>{event.respondWith(handleRequest(event.request))})

const ADMIN_USERNAME='lungzzofficial'
const ADMIN_PASSWORD='alung1122'

function escapeHTML(str){return str.replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m])}
async function sha256(str){const buffer=new TextEncoder().encode(str); const hash=await crypto.subtle.digest('SHA-256',buffer); return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('')}
function generateId(){return Math.random().toString(36).substr(2,9)}

async function handleRequest(req){
  const url=new URL(req.url)
  const p=url.pathname

  // Shop GET
  if(p==='/shop' && req.method==='GET'){
    const list=await PRODUCTS.list()
    const products=[]
    for(const key of list.keys){const data=await PRODUCTS.get(key.name); if(data) products.push(JSON.parse(data))}
    return new Response(JSON.stringify(products),{headers:{'Content-Type':'application/json'}})
  }

  // Chat GET/POST
  if(p==='/chat'){
    if(req.method==='GET'){
      const list=await CHATS.list()
      const chats=[]
      for(const key of list.keys){const data=await CHATS.get(key.name); if(data) chats.push(JSON.parse(data))}
      chats.sort((a,b)=>a.timestamp-b.timestamp)
      return new Response(JSON.stringify(chats),{headers:{'Content-Type':'application/json'}})
    }
    if(req.method==='POST'){
      const data=await req.json()
      const username=escapeHTML(data.username)
      const message=escapeHTML(data.message)
      if(!username||!message) return new Response('Invalid',{status:400})
      const timestamp=Date.now()
      await CHATS.put(timestamp.toString(),JSON.stringify({username,message,timestamp}))
      return new Response('OK')
    }
  }

  // Register POST
  if(p==='/register' && req.method==='POST'){
    const data=await req.json()
    const username=escapeHTML(data.username)
    const password=data.password
    if(!username||!password) return new Response('Invalid',{status:400})
    if(await USERS.get(username)) return new Response('Username sudah ada',{status:400})
    const hash=await sha256(password)
    await USERS.put(username,JSON.stringify({passwordHash:hash}))
    return new Response('Register sukses',{status:200})
  }

  // Login POST
  if(p==='/login' && req.method==='POST'){
    const data=await req.json()
    const username=escapeHTML(data.username)
    const password=data.password
    if(!username||!password) return new Response('Invalid',{status:400})
    const userData=await USERS.get(username)
    if(!userData) return new Response('Username tidak ditemukan',{status:400})
    const hash=await sha256(password)
    if(hash!==JSON.parse(userData).passwordHash) return new Response('Password salah',{status:400})
    return new Response('Login sukses',{status:200})
  }

  // Admin Login POST
  if(p==='/admin/login' && req.method==='POST'){
    const data=await req.json()
    if(data.username===ADMIN_USERNAME && data.password===ADMIN_PASSWORD) return new Response('Admin login sukses',{status:200})
    return new Response('Username atau password admin salah',{status:403})
  }

  // Admin Add Product POST
  if(p==='/admin/add' && req.method==='POST'){
    const auth=req.headers.get('Authorization')||''
    if(!auth.startsWith('Basic ')) return new Response('Forbidden',{status:403})
    const [user,pass]=atob(auth.replace('Basic ','')).split(':')
    if(user!==ADMIN_USERNAME||pass!==ADMIN_PASSWORD) return new Response('Forbidden',{status:403})

    const data=await req.json()
    let {name,description,price,image}=data
    if(!name||!description||!price||!image) return new Response('Invalid input',{status:400})
    name=escapeHTML(name)
    description=escapeHTML(description)
    price=Number(price)
    if(isNaN(price)||price<=0) return new Response('Harga tidak valid',{status:400})
    const id=generateId()
    await PRODUCTS.put(id,JSON.stringify({id,name,description,price,image}))
    return new Response('Produk ditambah',{status:200})
  }

  return new Response('Not Found',{status:404})
}