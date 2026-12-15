import http from 'node:http'
import fs from 'node:fs'
http.createServer((req,res)=>{
 if(!['/','/index.html'].includes(req.url.split('?')[0])) {res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
 fs.createReadStream('index.html').pipe(res)
}).listen(3000,'0.0.0.0')
