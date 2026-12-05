import {NextResponse} from 'next/server';
import * as S from '../../../src/server.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const COOKIE='brick_session';
const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=e=>{if(!(e instanceof S.GameError))console.error(e);return reply({error:e instanceof S.GameError?e.message:'Server error.'},e instanceof S.GameError?e.status:500)};
const token=req=>req.cookies.get(COOKIE)?.value;
const auth=req=>S.currentUser(token(req));
const rates=new Map();
function throttle(req){const key=req.headers.get('x-real-ip')||'local';const now=Date.now();for(const [k,v] of rates)if(now-v.start>600000)rates.delete(k);const v=rates.get(key)||{start:now,count:0};v.count++;rates.set(key,v);if(v.count>30)throw new S.GameError('Too many attempts. Try again later.',429);}
function checkOrigin(req){const origin=req.headers.get('origin');if(!origin||new URL(origin).host!==req.headers.get('host'))throw new S.GameError('Origin not allowed.',403);}
export async function GET(req){try{const action=req.nextUrl.searchParams.get('action');const u=auth(req);switch(action){case 'me':return reply({user:u});case 'projects':return reply({projects:S.listProjects(u)});case 'gallery':return reply({projects:S.listProjects(u,true)});case 'project':return reply({world:S.getProject(u,req.nextUrl.searchParams.get('id'))});default:return reply({error:'Unknown action.'},404);}}catch(e){return fail(e)}}
export async function POST(req){try{checkOrigin(req);if(Number(req.headers.get('content-length'))>3000000)throw new S.GameError('Request too large.',413);const raw=await req.text();if(raw.length>3000000)throw new S.GameError('Request too large.',413);let data;try{data=JSON.parse(raw)}catch{throw new S.GameError('Invalid JSON.');}if(!data||typeof data!=='object'||Array.isArray(data))throw new S.GameError('Invalid request.');const action=data.action;switch(action){case 'register':case 'login':{throttle(req);const u=action==='register'?S.register(data):S.login(data);const session=S.createSession(u.id);const r=reply({user:u});r.cookies.set(COOKIE,session,{httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true'||req.nextUrl.protocol==='https:',path:'/',maxAge:604800});return r;}case 'logout':{S.logout(token(req));const r=reply({ok:true});r.cookies.delete(COOKIE);return r;}case 'save':return reply(S.saveProject(auth(req),data));case 'delete':S.deleteProject(auth(req),data.id);return reply({ok:true});default:return reply({error:'Unknown action.'},404);}}catch(e){return fail(e)}}
