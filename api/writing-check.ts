import { ApiError, auth, groq, handle, json, quota } from './_lib.js';

export const POST = handle(async (request) => {
 const { db } = await auth(request);
 const body = await request.json().catch(() => ({}));
 const answer = typeof body.answer === 'string' ? body.answer.trim().slice(0, 12000) : typeof body.sentence === 'string' ? body.sentence.trim().slice(0,1200) : '';
 const source = typeof body.source === 'string' ? body.source.slice(0,2000) : '';
 const mode = ['translate','paragraph','task1','task2'].includes(body.mode) ? body.mode : 'translate';
 const level = ['intermediate','advanced','c2'].includes(body.level) ? body.level : 'intermediate';
 if (!answer) throw new ApiError(400,'Write something before requesting feedback.');
 await quota(db,'turn',Number(process.env.DAILY_TURNS ?? 40));
 const system = `You are an expert English writing tutor. Level: ${level}. Activity: ${mode}. Assess meaning, grammar, vocabulary, organisation and task fulfilment appropriate to the activity. For IELTS tasks, give criterion-based formative feedback, never claim an official IELTS score. Preserve the learner's meaning. Return JSON keys: correct (boolean), corrected (string), explanation (string), errors (array of {type,detail}), alternatives (array of strings), vocabulary (array of {word,meaning}), recommendedPhrases (array of strings), grammarTargets (array of strings), nextStep (string). Recommend phrases and grammar structures only when they naturally fit this exact topic and level; explain briefly where each could be used. Do not encourage forced or irrelevant complex language. For long essays, corrected may be a concise sample revision of the weakest passage, not an invented rewrite of the entire essay. Include specific actionable feedback.`;
 const out=await groq('/chat/completions',JSON.stringify({model:process.env.CHAT_MODEL??'openai/gpt-oss-20b',messages:[{role:'system',content:system},{role:'user',content:JSON.stringify({topic:body.topic,source,learner_response:answer})}],response_format:{type:'json_object'},max_completion_tokens:1500,temperature:0.2}));
 const raw=out.choices?.[0]?.message?.content?.trim();
 if(!raw) throw new ApiError(502,'The writing checker returned an empty response.');
 let result; try{result=JSON.parse(raw);}catch{throw new ApiError(502,'The writing checker returned an invalid response.');}
 return json({correct:Boolean(result.correct),corrected:String(result.corrected??answer).slice(0,5000),explanation:String(result.explanation??'Review the suggestions below.').slice(0,3000),errors:Array.isArray(result.errors)?result.errors.slice(0,12):[],alternatives:Array.isArray(result.alternatives)?result.alternatives.slice(0,6):[],vocabulary:Array.isArray(result.vocabulary)?result.vocabulary.slice(0,12):[],recommendedPhrases:Array.isArray(result.recommendedPhrases)?result.recommendedPhrases.slice(0,8):[],grammarTargets:Array.isArray(result.grammarTargets)?result.grammarTargets.slice(0,8):[],nextStep:String(result.nextStep??'Revise the weakest sentence and check it again.')});
});
