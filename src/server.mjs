import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes,randomUUID,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {validateWorld} from './blocks.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
let database;
function db(){if(database)return database;const dir=process.env.BRICK_DATA_DIR||join(process.cwd(),'data');mkdirSync(dir,{recursive:true});database=new DatabaseSync(join(dir,'brick-world.sqlite'));database.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,salt TEXT NOT NULL,password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,world TEXT NOT NULL,public INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS projects_owner ON projects(user_id,updated);`);return database;}
export class GameError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const credentials=email=>typeof email==='string'&&email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const key=(password,salt)=>scryptSync(password,salt,64);
const publicUser=u=>({id:u.id,email:u.email,name:u.name});
export function register(input){const {email,password,name}=input;if(!credentials(email)||typeof password!=='string'||password.length<10||password.length>128||typeof name!=='string'||!name.trim()||name.trim().length>60)throw new GameError('Use a valid email, name and password of 10–128 characters.');const normalized=email.trim().toLowerCase();if(db().prepare('SELECT id FROM users WHERE email=?').get(normalized))throw new GameError('Email already registered.',409);const id=randomUUID(),salt=randomBytes(16).toString('hex');db().prepare('INSERT INTO users VALUES(?,?,?,?,?)').run(id,normalized,name.trim(),salt,key(password,salt).toString('hex'));return {id,email:normalized,name:name.trim()};}
export function login(input){const {email,password}=input;if(!credentials(email)||typeof password!=='string'||password.length>128)throw new GameError('Invalid email or password.',401);const u=db().prepare('SELECT * FROM users WHERE email=?').get(email.trim().toLowerCase());const candidate=key(password,u?.salt??'00000000000000000000000000000000');if(!u||!timingSafeEqual(candidate,Buffer.from(u.password,'hex')))throw new GameError('Invalid email or password.',401);return publicUser(u);}
export function createSession(id){const token=randomBytes(32).toString('hex');db().prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());db().prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),id,Date.now()+7*86400000);return token;}
export function currentUser(token){if(!token||typeof token!=='string'||!(/^[a-f0-9]{64}$/.test(token)))return null;const u=db().prepare('SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>?').get(hash(token),Date.now());return u?publicUser(u):null;}
export function logout(token){if(token)db().prepare('DELETE FROM sessions WHERE token=?').run(hash(token));}
function requireUser(u){if(!u)throw new GameError('Sign in first.',401);}
export function listProjects(u, gallery=false){if(!gallery)requireUser(u);return gallery?db().prepare('SELECT projects.id,projects.name,projects.updated,users.name AS author FROM projects JOIN users ON users.id=projects.user_id WHERE public=1 ORDER BY updated DESC LIMIT 100').all():db().prepare('SELECT id,name,updated,public FROM projects WHERE user_id=? ORDER BY updated DESC LIMIT 100').all(u.id);}
export function getProject(u,id){const row=db().prepare('SELECT * FROM projects WHERE id=?').get(String(id));if(!row||(!row.public&&row.user_id!==u?.id))throw new GameError('Project not found.',404);return {...JSON.parse(row.world),id:row.id,public:!!row.public,owned:row.user_id===u?.id};}
export function saveProject(u,input){requireUser(u);let world;try{world=validateWorld(input.world)}catch(e){throw new GameError(e.message)}let id=input.id;if(id!=null){const row=db().prepare('SELECT user_id FROM projects WHERE id=?').get(String(id));if(!row||row.user_id!==u.id)throw new GameError('Project not found.',404);}else{const count=db().prepare('SELECT count(*) AS n FROM projects WHERE user_id=?').get(u.id).n;if(count>=100)throw new GameError('Account project limit reached.');id=randomUUID();}const visible=input.public===true?1:0;db().prepare('INSERT INTO projects VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,world=excluded.world,public=excluded.public,updated=excluded.updated').run(id,u.id,world.name,JSON.stringify(world),visible,Date.now());return {id,public:!!visible};}
export function deleteProject(u,id){requireUser(u);const r=db().prepare('DELETE FROM projects WHERE id=? AND user_id=?').run(String(id),u.id);if(!r.changes)throw new GameError('Project not found.',404);}
