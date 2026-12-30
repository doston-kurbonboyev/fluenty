import { useMemo, useState } from 'react';
import { api } from '../lib/api';

type Mode = 'translate' | 'paragraph' | 'task1' | 'task2';
type Level = 'intermediate' | 'advanced' | 'c2';
type Feedback = {
 correct:boolean; corrected:string; explanation:string;
 errors:{type:string;detail:string}[]; alternatives:string[];
 vocabulary:{word:string;meaning:string}[];
 recommendedPhrases?:string[]; grammarTargets?:string[]; nextStep?:string;
};
const topics = ["Education","Technology","Artificial intelligence","Social media","Remote work","Public transport","Climate change","Renewable energy","Wildlife conservation","Fast fashion","Tourism","Cultural heritage","Public health","Food security","Mental health","Sports","Arts funding","Libraries","Online privacy","Advertising","Economic inequality","Urban planning","Housing affordability","Migration","International cooperation","Crime prevention","Freedom of speech","News media","Scientific research","Space exploration","Ocean conservation","Water scarcity","Waste management","Sustainable agriculture","Animal welfare","Work-life balance","Career changes","University education","Vocational training","Examinations","Language learning","Digital literacy","Online shopping","Cashless societies","Museums","Green spaces","Road safety","Electric vehicles","Energy conservation","Natural disasters","Corporate responsibility","Entrepreneurship","Automation","Gig economy","Minimum wage","Taxation","International trade","Workplace diversity","Volunteering","Family structures","Parenting","Youth unemployment","Retirement","Celebrity influence","Professional sport","Music education","Film","Digital entertainment","Video games","Screen time","Robotics","Biotechnology","Genetic engineering","Personal finance","Consumer debt","Food waste","Urban farming","Public spaces","Disaster preparedness","Trust in institutions","Community service","Child development","School uniforms","Homework","Class sizes","Teacher training","Online learning","Public parks","Traffic congestion","Rural development","Water pollution","Air quality","Plastic reduction","Green buildings","Sustainable transport","Globalisation","Cultural identity","Digital skills","Workplace automation","Ethical consumption","Local businesses","Public safety","Democracy","Research ethics"];
const levelNames:Record<Level,string>={intermediate:'Intermediate · B1–B2',advanced:'Advanced · C1',c2:'C2 · Proficient'};
const modeNames:Record<Mode,string>={translate:'Translation',paragraph:'Paragraph builder',task1:'IELTS Task 1',task2:'IELTS Task 2'};
const uzbekPrompts:Record<Level,string[]> = {
 intermediate:['So‘nggi yillarda masofaviy ta’lim tobora ommalashib bormoqda.','Ko‘pchilik odamlar katta shaharlarda yashashni afzal ko‘radi, chunki u yerda imkoniyatlar ko‘proq.','Agar hukumat jamoat transportiga ko‘proq mablag‘ ajratsa, tirbandlikni kamaytirish mumkin.','Ushbu tajriba menga vaqtni to‘g‘ri boshqarish qanchalik muhimligini anglatdi.'],
 advanced:['Texnologiyaning jadal rivojlanishi mehnat bozoridagi an’anaviy kasblarning qayta shakllanishiga sabab bo‘lmoqda.','Garchi iqtisodiy o‘sish turmush darajasini yaxshilashi mumkin bo‘lsa-da, uning ekologik oqibatlarini e’tiborsiz qoldirib bo‘lmaydi.','Ta’lim tizimi nafaqat nazariy bilimlarni, balki mustaqil fikrlash va muammolarni hal qilish ko‘nikmalarini ham rivojlantirishi lozim.','Ayrim mutaxassislar sun’iy intellekt inson mehnatini to‘liq almashtirishi mumkinligini ta’kidlasa-da, bu qarash hali isbotlanmagan.'],
 c2:['Garchi texnologik taraqqiyot samaradorlikni oshirsa-da, uning ijtimoiy tengsizlikni chuqurlashtirish ehtimoli jiddiy muhokamani talab etadi.','Davlat siyosati qisqa muddatli iqtisodiy manfaatlar bilan uzoq muddatli ekologik barqarorlik o‘rtasida muvozanat topishi lozim.','Muayyan islohotlarning muvaffaqiyati nafaqat ularning nazariy asoslanganligiga, balki institutsional sharoit va ijro mexanizmlariga ham bog‘liq.']
};
const ideas=['State the central claim clearly.','Explain why the issue matters.','Give a specific, realistic example.','Acknowledge a limitation or counterargument.','End by linking the evidence to the main point.'];
const chart={title:'Average monthly visitors to a city museum',years:['2019','2020','2021','2022','2023'],values:[32,18,25,41,56]};
export function Writing(){
 const [mode,setMode]=useState<Mode>('translate');
 const [level,setLevel]=useState<Level>('intermediate');
 const [topic,setTopic]=useState(topics[0]);
 const [index,setIndex]=useState(0);
 const [answer,setAnswer]=useState('');
 const [feedback,setFeedback]=useState<Feedback|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [history,setHistory]=useState<{mode:Mode;correct:boolean}[]>([]);
 const [showTopics,setShowTopics]=useState(false);
 const [graphFile,setGraphFile]=useState<File|null>(null);
 const [customSource,setCustomSource]=useState('');
 const accuracy=history.length?Math.round(history.filter(x=>x.correct).length/history.length*100):0;
 const wordCount=useMemo(()=>answer.trim()?answer.trim().split(/\s+/).length:0,[answer]);
 const source=customSource||uzbekPrompts[level][index%uzbekPrompts[level].length];
 const taskTitle=mode==='translate'?'Translate the sentence':mode==='paragraph'?'Build a coherent paragraph':mode==='task1'?'Describe the chart':'Develop your essay';
 function changeMode(next:Mode){setMode(next);setAnswer('');setFeedback(null);setError('');setCustomSource('');setIndex(0);}
 function newTask(){setIndex(i=>i+1);setAnswer('');setFeedback(null);setError('');setCustomSource('');}
 async function checkWriting(){
  if(!answer.trim()||busy)return;
  setBusy(true);setError('');setFeedback(null);
  try{
   const result=await api<Feedback>('writing-check',JSON.stringify({answer:answer.trim(),source:mode==='translate'?source:mode==='paragraph'?'Build a cohesive paragraph about '+topic:mode==='task1'?'Describe the provided IELTS Academic Task 1 chart. '+chart.title:'IELTS Writing Task 2: '+topic,topic,level,mode}));
   setFeedback(result);setHistory(old=>[...old,{mode,correct:result.correct}]);
  }catch(e){setError(e instanceof Error?e.message:'Writing feedback could not be generated. Please try again.');}
  finally{setBusy(false);}
 }
 return <div className="writing-page">
  <header className="writing-heading"><div><span className="eyebrow">FLUENTY · WRITING LAB</span><h1>Write with purpose.</h1><p className="muted">Build accuracy, structure and range through deliberate practice.</p></div><div className="writing-score"><strong>{accuracy}%</strong><span>session accuracy</span><small>{history.length} assessed</small></div></header>
  <div className="writing-toolbar"><label>Level<select value={level} onChange={e=>{setLevel(e.target.value as Level);setIndex(0);setAnswer('');setFeedback(null);setCustomSource('');}}>{Object.entries(levelNames).map(([v,n])=><option value={v} key={v}>{n}</option>)}</select></label><button className="btn ghost" onClick={()=>setShowTopics(v=>!v)}>{showTopics?'Hide':'Browse'} topics</button></div>
  {showTopics&&<section className="writing-workspace topic-browser"><div className="writing-task-top"><div><span className="eyebrow">TOPIC LIBRARY · {modeNames[mode].toUpperCase()}</span><h2>100 topic ideas</h2></div><span className="pill">{topics.length} topics</span></div><p className="muted">Choose a theme. The selected practice mode determines the task format.</p><div className="topic-grid">{topics.map((t,i)=><button key={t} className={topic===t?'topic active':'topic'} onClick={()=>{setTopic(t);setShowTopics(false);setAnswer('');setFeedback(null);setCustomSource('');}}><small>{String(i+1).padStart(2,'0')}</small>{t}</button>)}</div></section>}
  <div className="writing-modes">
   {(['translate','paragraph','task1','task2'] as Mode[]).map((m,i)=><button key={m} className={mode===m?'active':''} onClick={()=>changeMode(m)}><span>{String(i+1).padStart(2,'0')}</span><b>{modeNames[m]}</b><small>{['Sentence-by-sentence','Flow and cohesion','Charts and reports','Essays and arguments'][i]}</small></button>)}
  </div>
  <section className="writing-workspace">
   <div className="writing-task-top"><div><span className="eyebrow">{modeNames[mode].toUpperCase()} · {levelNames[level].toUpperCase()}</span><h2>{taskTitle}</h2></div><span className="pill">#{index+1}</span></div>
   {mode==='translate'&&<><div className="source-sentence"><span>UZBEK SOURCE</span><p>{source}</p></div><label className="writing-input-label" htmlFor="writing-answer">YOUR ENGLISH TRANSLATION</label></>}
   {mode==='paragraph'&&<><p className="muted">Turn these ideas into one unified paragraph about <b>{topic}</b>. Use a clear topic sentence, explanation, an example and a logical closing sentence.</p><ol className="idea-list">{ideas.map(x=><li key={x}>{x}</li>)}</ol><label className="writing-input-label" htmlFor="writing-answer">YOUR PARAGRAPH</label></>}
   {mode==='task1'&&<><p className="muted">Summarise the main features, select relevant figures and make comparisons. Do not list every number.</p><div className="sample-chart"><div className="chart-caption"><b>{chart.title}</b><span>Visitors (thousands)</span></div><div className="chart-bars">{chart.values.map((v,i)=><div key={chart.years[i]}><span>{v}</span><i style={{height:(v/60*145)+'px'}}/><small>{chart.years[i]}</small></div>)}</div></div><label className="upload-chart"><span>＋ Upload a chart image</span><input type="file" accept="image/*" onChange={e=>setGraphFile(e.target.files?.[0]??null)}/></label>{graphFile&&<p className="muted small">Selected: {graphFile.name}. Image interpretation is not yet connected; this upload is not analysed.</p>}<p className="note">Recommended structure: Introduction → Overview → Key comparisons. Target: 150–180 words.</p><label className="writing-input-label" htmlFor="writing-answer">YOUR REPORT</label></>}
   {mode==='task2'&&<><p className="task-prompt">Some people argue that {topic.toLowerCase()} is becoming increasingly important in modern society. To what extent do you agree or disagree? Give reasons and relevant examples.</p><div className="task-instructions"><b>Essay checklist</b><ul><li>Answer the exact question and state a consistent position.</li><li>Develop each main idea with explanation and a relevant example.</li><li>Use cohesive devices naturally rather than mechanically.</li><li>Use precise vocabulary and varied sentence structures where appropriate.</li></ul><p>Target: at least 250 words.</p></div><label className="writing-input-label" htmlFor="writing-answer">YOUR ESSAY</label></>}
   <textarea id="writing-answer" className="writing-editor" value={answer} onChange={e=>{setAnswer(e.target.value);setFeedback(null);}} placeholder={mode==='translate'?'Write your English translation…':mode==='paragraph'?'Write one coherent paragraph…':mode==='task1'?'Write a 150–180 word report…':'Write your essay (250+ words)…'}/>
   <div className="writing-actions"><span className="muted">{wordCount} words{mode==='task1'?' · target 150–180':mode==='task2'?' · target 250+':''}</span><div><button className="btn ghost" onClick={newTask}>New task</button><button className="btn" disabled={!answer.trim()||busy} onClick={checkWriting}>{busy?'Analysing…':'Check my writing'}</button></div></div>
   {error&&<p className="error" role="alert">{error}</p>}
   {feedback&&<div className={feedback.correct?'writing-feedback good':'writing-feedback'}><div className="feedback-title"><b>{feedback.correct?'Strong work':'Feedback and improvements'}</b><span>{feedback.correct?'✓ Accurate':'Review suggestions'}</span></div><div className="feedback-correction"><small>YOUR RESPONSE</small><p>{answer}</p><small>IMPROVED VERSION / KEY CORRECTION</small><p>{feedback.corrected}</p></div><p>{feedback.explanation}</p>{feedback.errors?.length>0&&<ul>{feedback.errors.map((e,i)=><li key={i}><b>{e.type}:</b> {e.detail}</li>)}</ul>}{feedback.alternatives?.length>0&&<div><b>Alternative expressions</b>{feedback.alternatives.map((a,i)=><p className="alternative" key={i}>{a}</p>)}</div>}{feedback.recommendedPhrases?.length>0&&<div className="phrase-advice"><b>Useful phrases — use only where they fit</b>{feedback.recommendedPhrases.map((p,i)=><p className="alternative" key={i}>{p}</p>)}</div>}{feedback.grammarTargets?.length>0&&<div className="phrase-advice"><b>Grammar structures to consider</b>{feedback.grammarTargets.map((g,i)=><p className="alternative" key={i}>{g}</p>)}</div>}{feedback.vocabulary?.length>0&&<div className="vocab-list">{feedback.vocabulary.map((v,i)=><span key={i}><b>{v.word}</b> — {v.meaning}</span>)}</div>}{feedback.nextStep&&<p className="note"><b>Next step:</b> {feedback.nextStep}</p>}</div>}
  </section>
  <section className="writing-session"><div><b>Session progress</b><p className="muted">{history.length} activities assessed · {history.filter(x=>x.correct).length} accurate</p></div><button className="link" onClick={()=>setHistory([])}>Reset session</button></section>
 </div>;
}
