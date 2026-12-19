import {gzipSync} from 'node:zlib';
import {createLibraryServer} from '../library-service/server.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const root=new URL('../player/dist/',import.meta.url);
const port=Number(process.env.DEMO_PORT||4188);
const origin='http://127.0.0.1:'+port;
const api=await createLibraryServer({file:':memory:',origins:[origin],port:port+4708});
const types={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json',png:'image/png',svg:'image/svg+xml'};
createServer(async(req,res)=>{
  let path=new URL(req.url,origin).pathname.slice(1);
  if(!path.includes('.'))path='index.html';
  if(!/^[a-zA-Z0-9._/-]+$/.test(path)||path.includes('..')||path.startsWith('/')){res.writeHead(400);res.end();return;}
  try{
    const body=path==='library-config.json'?JSON.stringify({apiUrl:api.url}):await readFile(new URL(path,root));
    const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'')&&body.length>512;
    res.writeHead(200,{'Content-Type':types[path.split('.').pop()]||'application/octet-stream','Cache-Control':path.startsWith('assets/')?'public,max-age=31536000,immutable':'no-cache','Vary':'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{})});
    res.end(gzip?gzipSync(body):body);
  }catch{res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('Local demo only. In-memory library resets on exit.',origin));
