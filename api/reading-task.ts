import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { ApiError, auth, groq, handle, json, quota } from './_lib.js';
type Mode = '1'|'2'|'3'|'full';
export const POST = handle(async (request) => {
 const {db}=await auth(request); const body=await request.json().catch(()=>({}));
 const mode=String(body.mode??'') as Mode;
 if(!['1','2','3','full'].includes(mode)) throw new ApiError(400,'Choose a valid reading practice mode.');
 await quota(db,'turn',Number(process.env.DAILY_TURNS??40));
 const {data:profile}=await db.from('profiles').select('level').single();
 const level=profile && ['A2','B1','B2','C1','C2'].includes(profile.level)?profile.level:'B1';
 const full=mode==='full'; const nums=full?[1,2,3]:[Number(mode)]; const counts=full?[13,13,14]:[mode==='3'?14:13];
 const system=[
 'You create original reading practice for Fluently. Invent a completely new topic, facts, people and examples every time. Never copy, quote, closely paraphrase or imitate any copyrighted book, article, website or named author. Do not use web excerpts.',
 'Internal difficulty reference: '+level+'. Do not mention CEFR, IELTS, band scores or level in the passage or title.',
 full?'Create three passages: 1 factual and accessible; 2 explanatory and moderately complex; 3 analytical and demanding.':'Create Passage '+mode+'. Passage 1 is factual and accessible; 2 explanatory and moderately complex; 3 analytical and demanding.',
 'Write 650–850 words per single passage, or 600–700 words each for full test. Each passage has a title and 5–7 labelled paragraphs A–G. Vary subjects across science, nature, history, psychology, technology, architecture, culture, economics and discoveries. Avoid generic topics.',
 'Create exactly '+counts.join(', ')+' questions for passages '+nums.join(', ')+'. Vary order and question types; do not always start with True/False/Not Given. Mix true_false_not_given, yes_no_not_given, multiple_choice, matching_headings, matching_information, sentence_completion, summary_completion and short_answer. Use a natural mix, not all types every time.',
 'Every answer must be supported by the passage. Matching questions need options. Completion prompts must state word limit. True/false options exactly TRUE, FALSE, NOT GIVEN. Yes/no options exactly YES, NO, NOT GIVEN. Multiple choice has 3–4 options.',
 'Return only JSON: {passages:[{number,title,topic,text,paragraphs:[{label,text}],questions:[{number,type,prompt,options,answer,explanation,evidence}]}]}. Sequential question numbers. No markdown or commentary.'
 ].join(String.fromCharCode(10));
 const out=await groq('/chat/completions',JSON.stringify({model:process.env.CHAT_MODEL??'openai/gpt-oss-20b',messages:[{role:'system',content:system},{role:'user',content:JSON.stringify({mode,passageNumbers:nums,questionCounts:counts,makeNewEveryTime:true})}],response_format:{type:'json_object'},max_completion_tokens:full?7000:3600,temperature:0.96}));
 const raw=out.choices?.[0]?.message?.content?.trim(); if(!raw) throw new ApiError(502,'Fluenty could not create the reading practice. Try again.');
 let result:any; try{result=JSON.parse(raw);}catch{throw new ApiError(502,'The generated reading practice was incomplete. Try again.');}
 if(!Array.isArray(result.passages)||result.passages.length!==nums.length) throw new ApiError(502,'The reading set was incomplete. Generate it again.');
 const allowed=new Set(['true_false_not_given','yes_no_not_given','multiple_choice','matching_headings','matching_information','sentence_completion','summary_completion','short_answer']);
 const answerKey:any[]=[];
 const passages=result.passages.map((p:any,i:number)=>{
  const qs=Array.isArray(p.questions)?p.questions:[];
  if(Number(p.number)!==nums[i]||qs.length!==counts[i]||typeof p.text!=='string'||p.text.length<1200) throw new ApiError(502,'The generated passage did not meet the practice requirements. Try again.');
  const questions=qs.map((q:any,j:number)=>{if(!allowed.has(q.type)||!String(q.prompt??'').trim()||!String(q.answer??'').trim()) throw new ApiError(502,'Some generated questions were incomplete. Try again.');answerKey.push({passage:nums[i],number:j+1,answer:String(q.answer).slice(0,180),explanation:String(q.explanation??'').slice(0,700),evidence:String(q.evidence??'').slice(0,120)});return{number:j+1,type:q.type,prompt:String(q.prompt).slice(0,600),options:Array.isArray(q.options)?q.options.slice(0,12).map((v:unknown)=>String(v).slice(0,180)):[]};});
  return{number:nums[i],title:String(p.title??('Passage '+nums[i])).slice(0,160),topic:String(p.topic??'Original reading').slice(0,120),text:String(p.text).slice(0,9000),paragraphs:Array.isArray(p.paragraphs)?p.paragraphs.slice(0,8).map((x:any)=>({label:String(x.label??'').slice(0,3),text:String(x.text??'').slice(0,1800)})):[],questions};
 });
 const key=createHash('sha256').update(process.env.GROQ_API_KEY??'').digest();
 const iv=randomBytes(12); const cipher=createCipheriv('aes-256-gcm',key,iv);
 const encrypted=Buffer.concat([cipher.update(JSON.stringify(answerKey),'utf8'),cipher.final()]);
 const answerToken=iv.toString('base64url')+'.'+cipher.getAuthTag().toString('base64url')+'.'+encrypted.toString('base64url');
 return json({mode,passages,durationSeconds:full?3600:1200,generatedAt:new Date().toISOString(),answerToken});
});