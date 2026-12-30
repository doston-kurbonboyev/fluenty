import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Mascot } from '../components/Mascot';

type Mode='translate'|'paragraph'|'task1'|'task2';
type Level='intermediate'|'advanced'|'c2';
type GeneratedTask={title:string;prompt:string;sourceText:string;ideaPrompts:string[];grammarFocus:string;phraseSuggestions:{phrase:string;meaning:string;use:string}[];chartType:string;chartTitle:string;chartLabels:string[];chartValues:number[];chartUnit:string;personalised:boolean;coachingNote:string};
type Feedback={correct:boolean;corrected:string;explanation:string;errors:{type:string;detail:string}[];alternatives:string[];vocabulary:{word:string;meaning:string}[];recommendedPhrases:string[];grammarTargets:string[];nextStep:string};
type Attempt={mode:Mode;errors:{type:string;detail:string}[];correct:boolean};
const levelNames:Record<Level,string>={intermediate:'Intermediate · B1–B2',advanced:'Advanced · C1',c2:'C2 · Proficient'};
const modeNames:Record<Mode,string>={translate:'Translation',paragraph:'Paragraph builder',task1:'IELTS Task 1',task2:'IELTS Task 2'};
const modeDescriptions=['Sentence-by-sentence','Flow and cohesion','Charts and reports','Essays and arguments'];

export function Writing(){
 const [mode,setMode]=useState<Mode>('translate');
 const [level,setLevel]=useState<Level>('intermediate');
 const [task,setTask]=useState<GeneratedTask|null>(null);
 const [answer,setAnswer]=useState('');
 const [feedback,setFeedback]=useState<Feedback|null>(null);
 const [busy,setBusy]=useState(false);
 const [generating,setGenerating]=useState(false);
 const [error,setError]=useState('');
 const [history,setHistory]=useState<Attempt[]>([]);
 const [showIdeas,setShowIdeas]=useState(false);
 const [showTeaching,setShowTeaching]=useState(false);
 const [taskNumber,setTaskNumber]=useState(1);
 const [generationKey,setGenerationKey]=useState(0);
 const wordCount=useMemo(()=>answer.trim()?answer.trim().split(/\s+/).length:0,[answer]);
 const modeAttempts=history.filter(x=>x.mode===mode);
 const accuracy=history.length?Math.round(history.filter(x=>x.correct).length/history.length*100):0;
 const errorCounts=modeAttempts.flatMap(x=>x.errors).reduce<Record<string,number>>((counts,e)=>{counts[e.type]=(counts[e.type]??0)+1;return counts;},{});
 const repeatedTypes=Object.entries(errorCounts).filter(([,count])=>count>=2).map(([type])=>type);
 const weaknesses=modeAttempts.flatMap(x=>x.errors.filter(e=>repeatedTypes.includes(e.type)).map(e=>e.type+': '+e.detail)).slice(-8);
 const personalised=modeAttempts.length>=3&&repeatedTypes.length>0;

 useEffect(()=>{
  let active=true;
  setGenerating(true);setError('');setTask(null);setAnswer('');setFeedback(null);setShowIdeas(false);setShowTeaching(false);
  api<GeneratedTask>('writing-task',JSON.stringify({mode,level,completed:modeAttempts.length,weaknesses:personalised?weaknesses:[]})).then(t=>{if(active)setTask(t);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Could not generate a task.');}).finally(()=>{if(active)setGenerating(false);});
  return()=>{active=false;};
 },[mode,level,generationKey]);

 function chooseMode(next:Mode){if(next===mode)return;setMode(next);setTaskNumber(1);}
 function newTask(){setTaskNumber(n=>n+1);setGenerationKey(k=>k+1);}
 async function checkWriting(){
  if(!answer.trim()||busy||!task)return;
  setBusy(true);setError('');setFeedback(null);
  try{
   const result=await api<Feedback>('writing-check',JSON.stringify({answer:answer.trim(),source:mode==='translate'?task.sourceText:task.prompt,topic:task.title,level,mode}));
   setFeedback(result);setHistory(old=>[...old,{mode,correct:result.correct,errors:result.errors??[]}]);
  }catch(e){setError(e instanceof Error?e.message:'Writing feedback could not be generated.');}
  finally{setBusy(false);}
 }
 const max=Math.max(...(task?.chartValues??[1]),1);
 return <div className="writing-page">
  <header className="writing-heading"><div><span className="eyebrow">FLUENTY · WRITING LAB</span><h1>Write with purpose.</h1><p className="muted">Practise with a challenge created around your level. Fluenty adapts after observing your work.</p></div><div className="writing-score"><strong>{accuracy}%</strong><span>session accuracy</span><small>{history.length} assessed</small></div></header>
  <div className="writing-toolbar"><label>Level<select value={level} onChange={e=>{setLevel(e.target.value as Level);setTaskNumber(1);}}>{Object.entries(levelNames).map(([v,n])=><option value={v} key={v}>{n}</option>)}</select></label><span className="muted small">{modeAttempts.length} {modeAttempts.length===1?'practice':'practices'} in this mode</span></div>
  <div className="writing-modes">{(['translate','paragraph','task1','task2'] as Mode[]).map((m,i)=><button key={m} className={mode===m?'active':''} onClick={()=>chooseMode(m)}><span>{String(i+1).padStart(2,'0')}</span><b>{modeNames[m]}</b><small>{modeDescriptions[i]}</small></button>)}</div>
  <section className="writing-workspace">
   <div className="writing-task-top"><div><span className="eyebrow">{modeNames[mode].toUpperCase()} · {levelNames[level].toUpperCase()}</span><h2>{task?.title??(generating?'Creating your challenge…':'Your writing challenge')}</h2></div><span className="pill">#{taskNumber}</span></div>
   {generating&&<div className="task-loading"><span className="spinner"/> Fluenty is preparing a fresh challenge for your level…</div>}
   {!generating&&error&&!task&&<div className="writing-error"><p>{error}</p><button className="btn" onClick={()=>setGenerationKey(k=>k+1)}>Try again</button></div>}
   {task&&<>
    {mode==='translate'?<><div className="source-sentence"><span>UZBEK SOURCE</span><p>{task.sourceText}</p></div><p className="muted">{task.prompt}</p></>:<><p className="task-prompt">{task.prompt}</p>
     {mode==='paragraph'&&task.ideaPrompts.length>0&&<div className="task-instructions"><b>Ideas to help you develop your paragraph</b><ol>{task.ideaPrompts.map((x,i)=><li key={i}>{x}</li>)}</ol></div>}
     {mode==='task1'&&task.chartLabels.length>0&&task.chartValues.length===task.chartLabels.length&&<div className="sample-chart"><div className="chart-caption"><b>{task.chartTitle}</b><span>{task.chartUnit}</span></div><div className="chart-bars">{task.chartValues.map((v,i)=><div key={task.chartLabels[i]}><span>{v}</span><i style={{height:Math.max(8,v/max*145)+'px'}}/><small>{task.chartLabels[i]}</small></div>)}</div></div>}
     {mode==='task1'&&<p className="note">Recommended structure: Introduction → Overview → Key comparisons. Target: 150–180 words.</p>}
     {mode==='task2'&&<div className="task-instructions"><b>Essay checklist</b><ul><li>Address every part of the question.</li><li>Present a clear and consistent position.</li><li>Develop each argument with explanation and a relevant example.</li><li>Use precise vocabulary and varied structures naturally.</li></ul><p>Target: at least 250 words.</p></div>}
    </>}
    {task.grammarFocus&&<p className="grammar-focus"><b>Grammar focus:</b> {task.grammarFocus}</p>}
    <div className="coach-panel"><div className="coach-avatar"><Mascot mood={generating?'thinking':'idle'}/></div><div className="coach-copy"><span className="eyebrow">FLUENTY · YOUR WRITING COACH</span><p>{task.personalised?'I have noticed a pattern in your previous work. This challenge targets it while giving you a new context.':task.coachingNote||'Try the challenge first. I can give you hints without writing the answer for you.'}</p><div className="coach-actions"><button className="btn ghost" onClick={()=>setShowIdeas(v=>!v)}>{showIdeas?'Hide ideas':'Give me ideas'}</button><button className="btn ghost" onClick={()=>setShowTeaching(v=>!v)}>{showTeaching?'Hide lesson':'Teach me first'}</button></div></div></div>
    {showIdeas&&<div className="coach-reveal"><b>Possible directions</b>{task.ideaPrompts.length?<ul>{task.ideaPrompts.map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>Consider your main position, one reason, a concrete example and a limitation or alternative perspective.</p>}</div>}
    {showTeaching&&<div className="coach-reveal"><b>Useful language — optional</b>{task.phraseSuggestions.length?task.phraseSuggestions.map((x,i)=><p key={i}><strong>{x.phrase}</strong> — {x.meaning} <span>{x.use}</span></p>):<p>Focus on the grammar target above. Build clear sentences first, then vary sentence structure where it improves meaning.</p>}</div>}
    <label className="writing-input-label" htmlFor="writing-answer">{mode==='translate'?'YOUR ENGLISH TRANSLATION':mode==='paragraph'?'YOUR PARAGRAPH':mode==='task1'?'YOUR REPORT':'YOUR ESSAY'}</label>
    <textarea id="writing-answer" className="writing-editor" value={answer} onChange={e=>{setAnswer(e.target.value);setFeedback(null);}} placeholder={mode==='translate'?'Write your English translation…':mode==='paragraph'?'Write one coherent paragraph…':mode==='task1'?'Write a 150–180 word report…':'Write your essay (250+ words)…'}/>
    <div className="writing-actions"><span className="muted">{wordCount} words{mode==='task1'?' · target 150–180':mode==='task2'?' · target 250+':''}</span><div><button className="btn ghost" onClick={newTask} disabled={generating||busy}>New challenge</button><button className="btn" disabled={!answer.trim()||busy||generating} onClick={checkWriting}>{busy?'Analysing…':'Check my writing'}</button></div></div>
   </>}
   {error&&task&&<p className="error" role="alert">{error}</p>}
   {feedback&&<div className={feedback.correct?'writing-feedback good':'writing-feedback'}><div className="feedback-title"><b>{feedback.correct?'Strong work':'Feedback and improvements'}</b><span>{feedback.correct?'✓ Accurate':'Review suggestions'}</span></div><div className="feedback-correction"><small>YOUR RESPONSE</small><p>{answer}</p><small>IMPROVED VERSION / KEY CORRECTION</small><p>{feedback.corrected}</p></div><p>{feedback.explanation}</p>{feedback.errors?.length>0&&<ul>{feedback.errors.map((e,i)=><li key={i}><b>{e.type}:</b> {e.detail}</li>)}</ul>}{feedback.alternatives?.length>0&&<div><b>Alternative expressions</b>{feedback.alternatives.map((a,i)=><p className="alternative" key={i}>{a}</p>)}</div>}{feedback.recommendedPhrases?.length>0&&<div className="phrase-advice"><b>Useful phrases — use only where they fit</b>{feedback.recommendedPhrases.map((p,i)=><p className="alternative" key={i}>{p}</p>)}</div>}{feedback.grammarTargets?.length>0&&<div className="phrase-advice"><b>Grammar structures to consider</b>{feedback.grammarTargets.map((g,i)=><p className="alternative" key={i}>{g}</p>)}</div>}{feedback.vocabulary?.length>0&&<div className="vocab-list">{feedback.vocabulary.map((v,i)=><span key={i}><b>{v.word}</b> — {v.meaning}</span>)}</div>}{feedback.nextStep&&<p className="note"><b>Next step:</b> {feedback.nextStep}</p>}</div>}
  </section>
  <section className="writing-session"><div><b>Adaptive learning</b><p className="muted">{modeAttempts.length<3?'Complete '+(3-modeAttempts.length)+' more '+(3-modeAttempts.length===1?'practice':'practices')+' in this mode before Fluenty starts targeting repeated weaknesses.':personalised?'Fluenty is now using your recurring error patterns to shape new challenges.':'Keep practising to build a useful learning profile.'}</p></div><button className="link" onClick={()=>setHistory([])}>Reset session</button></section>
 </div>;
}
