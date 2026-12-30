import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useProfile } from '../App';
type QType='true_false_not_given'|'yes_no_not_given'|'multiple_choice'|'matching_headings'|'matching_information'|'sentence_completion'|'summary_completion'|'short_answer';
type Question={number:number;type:QType;prompt:string;options:string[]};
type Passage={number:number;title:string;topic:string;text:string;paragraphs:{label:string;text:string}[];questions:Question[]};
type ReadingSet={mode:string;passages:Passage[];durationSeconds:number;generatedAt:string;answerToken:string};
type ReadingResult={correct:number;total:number;percent:number;details:{passage:number;number:number;given:string;answer:string;correct:boolean;explanation:string;evidence:string}[]};
const cards=[{id:'1',title:'Passage 1',sub:'Factual and descriptive reading practice',time:'20 minutes'},{id:'2',title:'Passage 2',sub:'Explanations, details and connected ideas',time:'20 minutes'},{id:'3',title:'Passage 3',sub:'Complex ideas and deeper analysis',time:'20 minutes'},{id:'full',title:'Full Reading Test',sub:'Three passages and 40 questions',time:'60 minutes'}];
function correct(g:string,a:string){const x=norm(g),y=norm(a);return !!x&&(x===y||y.split(/\s*\/\s*|\s+or\s+/).some(v=>v===x));}
function clock(n:number){return String(Math.floor(Math.max(0,n)/60)).padStart(2,'0')+':'+String(Math.max(0,n)%60).padStart(2,'0');}
export function Reading(){
 const {profile}=useProfile();
 const [mode,setMode]=useState<string|null>(null); const [reading,setReading]=useState<ReadingSet|null>(null);
 const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const [answers,setAnswers]=useState<Record<string,string>>({});
 const [notes,setNotes]=useState(''); const [active,setActive]=useState(1); const [deadline,setDeadline]=useState<number|null>(null); const [remaining,setRemaining]=useState(0);
 const [submitted,setSubmitted]=useState(false); const [submitting,setSubmitting]=useState(false); const [result,setResult]=useState<ReadingResult|null>(null); const [showNotes,setShowNotes]=useState(true); const [showText,setShowText]=useState(true);
 const total=useMemo(()=>reading?.passages.reduce((n,p)=>n+p.questions.length,0)??0,[reading]);
 const answered=Object.values(answers).filter(Boolean).length; const expired=deadline!==null&&remaining<=0;
 const noteKey='fluently-reading-notes-'+profile.id+'-'+(reading?.generatedAt??'');
 useEffect(()=>{if(!deadline||submitted)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000)));tick();const id=window.setInterval(tick,1000);return()=>window.clearInterval(id);},[deadline,submitted]);
 useEffect(()=>{if(reading){try{setNotes(localStorage.getItem(noteKey)??'');}catch{setNotes('');}}},[noteKey,reading]);
 async function start(next:string){setMode(next);setLoading(true);setError('');setReading(null);setAnswers({});setNotes('');setSubmitted(false);setResult(null);setDeadline(null);setRemaining(next==='full'?3600:1200);setActive(1);try{const r=await api<ReadingSet>('reading-task',JSON.stringify({mode:next}));setReading(r);setDeadline(Date.now()+r.durationSeconds*1000);setRemaining(r.durationSeconds);}catch(e){setError(e instanceof Error?e.message:'Could not create reading practice.');}finally{setLoading(false);}}
 function leave(){setMode(null);setReading(null);setDeadline(null);setAnswers({});setSubmitted(false);setError('');}
 function setAnswer(p:number,q:number,v:string){setAnswers(old=>({...old,[p+'-'+q]:v}));}
 function answerBox(p:Passage,q:Question){const v=answers[p.number+'-'+q.number]??'';if(q.options.length)return <select value={v} disabled={submitted||expired} aria-label={'Answer '+q.number} onChange={e=>setAnswer(p.number,q.number,e.target.value)}><option value=''>Choose an answer</option>{q.options.map((x,i)=><option key={i} value={x}>{x}</option>)}</select>;return <input value={v} disabled={submitted||expired} aria-label={'Answer '+q.number} placeholder='Your answer' onChange={e=>setAnswer(p.number,q.number,e.target.value)}/>;}
 async function submit(){if(!reading||submitted||submitting)return;setSubmitting(true);setError('');try{const checked=await api<ReadingResult>('reading-check',JSON.stringify({token:reading.answerToken,answers}));setResult(checked);setSubmitted(true);}catch(e){setError(e instanceof Error?e.message:'Your answers could not be checked. Try again.');}finally{setSubmitting(false);}}
 return <div className='reading-page'>
  <header className='reading-header'><div><span className='eyebrow'>FLUENTLY · READING ROOM</span><h1>Read with focus.</h1><p className='muted'>New passages every time. Varied questions. A space to think, read and improve.</p></div></header>
  {!mode&&<section className='reading-picker-wrap'><div className='reading-picker'><span className='eyebrow'>CHOOSE YOUR PRACTICE</span><h2>What would you like to read?</h2><p>Each selection creates an original passage with a different topic and a varied question order.</p><div className='reading-mode-grid'>{cards.map(c=><button key={c.id} className='reading-mode-card' onClick={()=>start(c.id)}><span>{c.time}</span><strong>{c.title}</strong><small>{c.sub}</small><i>Start practice →</i></button>)}</div></div></section>}
  {loading&&<section className='reading-loading'><span className='reading-spinner'/><h2>Creating your reading practice…</h2><p>Fluenty is writing an original passage and building your questions. Please wait a moment.</p></section>}
  {error&&!loading&&!reading&&<section className='reading-loading'><h2>We couldn't prepare that practice.</h2><p>{error}</p><button className='btn' onClick={()=>mode&&start(mode)}>Try again</button><button className='btn ghost' onClick={leave}>Back</button></section>}
  {reading&&!loading&&<div className='reading-work'>
   <div className='reading-session-bar'><button className='link' onClick={leave}>← Change practice</button><div className={'reading-timer'+(remaining<300?' urgent':'')}><span>TIME LEFT</span><strong>{clock(remaining)}</strong></div><span>{answered}/{total} answered</span></div>
   {expired&&!submitted&&<div className='reading-timeout'>Time is up. Your answers are locked. Submit to see your result.</div>}
   <div className='reading-layout'><section className='reading-main'>
    {reading.passages.length>1&&<div className='reading-passage-tabs'>{reading.passages.map(p=><button key={p.number} className={active===p.number?'active':''} onClick={()=>setActive(p.number)}>Passage {p.number}<small>{p.questions.length} questions</small></button>)}</div>}
    {reading.passages.filter(p=>reading.passages.length===1||p.number===active).map(p=><article className='reading-passage' key={p.number}>
     <div className='reading-passage-heading'><div><span className='eyebrow'>PASSAGE {p.number}</span><h2>{p.title}</h2><p>{p.topic}</p></div><span>{p.questions.length} questions</span></div>
     <div className='reading-text'><div className='reading-text-top'><b>Reading passage</b><button className='link' onClick={()=>setShowText(v=>!v)}>{showText?'Hide text':'Show text'}</button></div>{showText ? (p.paragraphs.length ? p.paragraphs.map(x => <p key={x.label}><b>{x.label}</b> {x.text}</p>) : <p>{p.text}</p>) : null}</div>
     <div className='reading-questions'><div className='reading-section-title'><h3>Questions</h3><span>Answer every question</span></div>{p.questions.map(q=><div className='reading-question' key={q.number}><div className='reading-question-meta'><b>{q.number}</b><span>{typeNames[q.type]??'QUESTION'}</span></div><p>{q.prompt}</p>{answerBox(p,q)}{submitted&&<div className={'reading-answer-review '+(result?.details.find(x=>x.passage===p.number&&x.number===q.number)?.correct?'correct':'incorrect')}><b>{result?.details.find(x=>x.passage===p.number&&x.number===q.number)?.correct?'Correct':'Correct answer: '+(result?.details.find(x=>x.passage===p.number&&x.number===q.number)?.answer??'')}</b><p>{result?.details.find(x=>x.passage===p.number&&x.number===q.number)?.explanation}</p><small>{result?.details.find(x=>x.passage===p.number&&x.number===q.number)?.evidence}</small></div>}</div>)}</div>
    </article>)}
    <div className='reading-submit-row'><span>{answered} of {total} answered</span><button className='btn' onClick={submit} disabled={submitted||submitting||(!expired&&answered===0)}>{submitting?'Checking…':submitted?'Submitted':'Submit answers'}</button></div>
    {submitted&&result&&<section className='reading-result'><span className='eyebrow'>YOUR RESULT</span><strong>{result.correct} / {result.total}</strong><b>{result.percent}% correct</b><p>Review the evidence and explanations for every question you missed.</p><button className='btn' onClick={()=>mode&&start(mode)}>Generate a new practice</button></section>}
   </section><aside className='reading-notes'><div className='reading-notes-head'><div><span className='eyebrow'>YOUR WORKSPACE</span><h3>Reading notes</h3></div><button className='link' onClick={()=>setShowNotes(v=>!v)}>{showNotes?'Hide':'Show'}</button></div>{showNotes&&<><p>Note key ideas, unfamiliar words and paragraph references.</p><textarea value={notes} onChange={e=>{setNotes(e.target.value);try{localStorage.setItem(noteKey,e.target.value);}catch{}}} placeholder='Write your notes here…'/><small>Saved automatically on this device.</small></>}</aside></div>
  </div>}
 </div>;
}