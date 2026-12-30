import { createDecipheriv, createHash } from 'node:crypto';
import { ApiError, auth, handle, json } from './_lib.js';
const normalize=(s:string)=>s.trim().toLowerCase().replace(/[“”\"'.!?;,]/g,'').replace(/\\s+/g,' ');
const matches=(given:string,expected:string)=>{const g=normalize(given),a=normalize(expected);return Boolean(g)&&(g===a||a.split(/\\s*\\/\\s*|\\s+or\\s+/).some(x=>x===g));};
export const POST=handle(async(request)=>{
 await auth(request);
 const body=await request.json().catch(()=>({}));
 const token=typeof body.token==='string'?body.token:'';
 if(token.length>50000) throw new ApiError(400,'This reading session is invalid.');
 const parts=token.split('.'); if(parts.length!==3) throw new ApiError(400,'This reading session is invalid.');
 let key:any[];
 try{const secret=createHash('sha256').update(process.env.GROQ_API_KEY??'').digest();const decipher=createDecipheriv('aes-256-gcm',secret,Buffer.from(parts[0],'base64url'));decipher.setAuthTag(Buffer.from(parts[1],'base64url'));const plain=Buffer.concat([decipher.update(Buffer.from(parts[2],'base64url')),decipher.final()]).toString('utf8');key=JSON.parse(plain);}catch{throw new ApiError(400,'This reading session has expired. Start a new practice.');}
 const answers=body.answers&&typeof body.answers==='object'?body.answers:{};
 const details=key.map((q:any)=>{const given=typeof answers[q.passage+'-'+q.number]==='string'?answers[q.passage+'-'+q.number].slice(0,300):'';return{passage:q.passage,number:q.number,given,answer:q.answer,correct:matches(given,q.answer),explanation:q.explanation,evidence:q.evidence};});
 const correct=details.filter((x:any)=>x.correct).length;
 return json({correct,total:details.length,percent:Math.round(correct/Math.max(1,details.length)*100),details});
});