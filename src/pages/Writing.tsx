import { useMemo, useState } from 'react';
import { api } from '../lib/api';

type Mode = 'translate' | 'paragraph' | 'task1';
type Level = 'beginner' | 'intermediate' | 'advanced';
type Check = { correct: boolean; corrected: string; explanation: string; errors: { type: string; detail: string }[]; alternatives: string[]; vocabulary: { word: string; meaning: string }[] };

const tasks: Record<Level, string[]> = {
  beginner: ['Men har kuni ingliz tilini o‘rganaman.', 'U kecha do‘konga bordi.', 'Biz hozir yangi loyiha ustida ishlayapmiz.', 'Agar vaqtim bo‘lsa, senga yordam beraman.'],
  intermediate: ['So‘nggi yillarda masofaviy ta’lim tobora ommalashib bormoqda.', 'Ko‘pchilik odamlar katta shaharlarda yashashni afzal ko‘radi, chunki u yerda imkoniyatlar ko‘proq.', 'Agar hukumat jamoat transportiga ko‘proq mablag‘ ajratsa, tirbandlikni kamaytirish mumkin.', 'Ushbu tajriba menga vaqtni to‘g‘ri boshqarish qanchalik muhimligini anglatdi.'],
  advanced: ['Texnologiyaning jadal rivojlanishi mehnat bozoridagi an’anaviy kasblarning qayta shakllanishiga sabab bo‘lmoqda.', 'Garchi iqtisodiy o‘sish turmush darajasini yaxshilashi mumkin bo‘lsa-da, uning ekologik oqibatlarini e’tiborsiz qoldirib bo‘lmaydi.', 'Ta’lim tizimi nafaqat nazariy bilimlarni, balki mustaqil fikrlash va muammolarni hal qilish ko‘nikmalarini ham rivojlantirishi lozim.', 'Ayrim mutaxassislar sun’iy intellekt inson mehnatini to‘liq almashtirishi mumkinligini ta’kidlasa-da, bu qarash hali isbotlanmagan.'],
};
const sampleGraph = { title: 'Average monthly visitors to a city museum', years: ['2019','2020','2021','2022','2023'], values: [32,18,25,41,56] };

export function Writing() {
  const [mode, setMode] = useState<Mode>('translate');
  const [level, setLevel] = useState<Level>('intermediate');
  const [exam, setExam] = useState<'IELTS' | 'Multilevel'>('IELTS');
  const [index, setIndex] = useState(0);\n  const [customSource, setCustomSource] = useState('');
  const [answer, setAnswer] = useState('');
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<{ source: string; answer: string; correct: boolean }[]>([]);
  const [paragraph, setParagraph] = useState('');
  const [graphText, setGraphText] = useState('');
  const [graphFile, setGraphFile] = useState<File | null>(null);
  const prompts = tasks[level];
  const source = customSource || prompts[index % prompts.length];
  const accuracy = history.length ? Math.round(history.filter(x => x.correct).length / history.length * 100) : 0;
  const words = useMemo(() => (mode === 'task1' ? graphText : answer).trim().split(/\s+/).filter(Boolean).length, [mode, graphText, answer]);

  async function checkSentence() {
    if (!answer.trim() || busy) return;
    setBusy(true); setError(''); setCheck(null);
    try {
      const result = await api<Check>('writing-check', JSON.stringify({ sentence: answer.trim(), source, level, exam }));
      setCheck(result);
      setHistory(old => [...old, { source, answer: answer.trim(), correct: result.correct }]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not check this sentence.'); }
    finally { setBusy(false); }
  }
  function next() { setIndex(i => (i + 1) % prompts.length); setCustomSource(''); setAnswer(''); setCheck(null); setError(''); }
  function reset() { setHistory([]); setIndex(0); setCustomSource(''); setAnswer(''); setCheck(null); }

  return <div className="writing-page">
    <header className="writing-heading"><div><span className="eyebrow">FLUENTY · WRITING LAB</span><h1>Write with purpose.</h1><p className="muted">Build accuracy sentence by sentence, then turn it into confident writing.</p></div><div className="writing-score"><strong>{accuracy}%</strong><span>session accuracy</span><small>{history.length} checked</small></div></header>
    <div className="writing-toolbar">
      <div className="segmented"><button className={exam === 'IELTS' ? 'selected' : ''} onClick={() => setExam('IELTS')}>IELTS</button><button className={exam === 'Multilevel' ? 'selected' : ''} onClick={() => setExam('Multilevel')}>Multilevel</button></div>
      <label>Level<select value={level} onChange={e => {setLevel(e.target.value as Level);setIndex(0);setCheck(null);setAnswer('');}}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
    </div>
    <div className="writing-modes">
      <button className={mode === 'translate' ? 'active' : ''} onClick={() => setMode('translate')}><span>01</span><b>Translate</b><small>Sentence-by-sentence</small></button>
      <button className={mode === 'paragraph' ? 'active' : ''} onClick={() => setMode('paragraph')}><span>02</span><b>Paragraph builder</b><small>Flow and cohesion</small></button>
      <button className={mode === 'task1' ? 'active' : ''} onClick={() => setMode('task1')}><span>03</span><b>IELTS Task 1</b><small>Charts and reports</small></button>
    </div>

    {mode === 'translate' && <section className="writing-workspace">
      <div className="writing-task-top"><div><span className="eyebrow">TRANSLATION PRACTICE</span><h2>Translate the sentence</h2></div><span className="pill">{index + 1} / {prompts.length}</span></div>
      <div className="source-sentence"><span>UZBEK SOURCE</span><p>{source}</p></div>
      <label className="writing-input-label" htmlFor="translation">YOUR ENGLISH TRANSLATION</label>
      <textarea id="translation" className="writing-editor" value={answer} onChange={e => {setAnswer(e.target.value);setCheck(null);}} placeholder="Write your English translation here…" />
      <div className="writing-actions"><span className="muted">{words} words</span><div><button className="btn ghost" onClick={next}>Skip sentence</button><button className="btn" onClick={checkSentence} disabled={!answer.trim() || busy}>{busy ? 'Checking…' : 'Check sentence'}</button></div></div>
      {error && <p className="error" role="alert">{error}</p>}
      {check && <div className={check.correct ? 'writing-feedback good' : 'writing-feedback'}>
        <div className="feedback-title"><b>{check.correct ? 'Good work — sentence looks accurate' : 'Let’s improve this sentence'}</b><span>{check.correct ? '✓ Accurate' : 'Needs revision'}</span></div>
        <div className="feedback-correction"><small>YOUR SENTENCE</small><p>{answer}</p><small>SUGGESTED VERSION</small><p>{check.corrected}</p></div>
        <p>{check.explanation}</p>
        {check.errors?.length > 0 && <ul>{check.errors.map((e,i) => <li key={i}><b>{e.type}:</b> {e.detail}</li>)}</ul>}
        {check.alternatives?.length > 0 && <div><b>Other natural options</b>{check.alternatives.map((a,i)=><p className="alternative" key={i}>{a}</p>)}</div>}
        {check.vocabulary?.length > 0 && <div><b>Useful vocabulary</b><div className="vocab-list">{check.vocabulary.map((v,i)=><span key={i}><b>{v.word}</b> — {v.meaning}</span>)}</div></div>}
        <button className="btn" onClick={next}>Next sentence →</button>
      </div>}
    </section>}

    {mode === 'paragraph' && <section className="writing-workspace"><span className="eyebrow">PARAGRAPH BUILDER</span><h2>Build a coherent paragraph</h2><p className="muted">Combine the ideas below into one paragraph. Focus on logical order, linking and clear progression.</p><ol className="idea-list"><li>Online education has become more accessible.</li><li>Students can study at their own pace.</li><li>However, some learners struggle to stay motivated.</li><li>Teachers need to provide regular guidance and feedback.</li><li>As a result, online learning works best with a clear structure.</li></ol><textarea className="writing-editor" value={paragraph} onChange={e=>setParagraph(e.target.value)} placeholder="Write one connected paragraph…" /><div className="writing-actions"><span className="muted">{paragraph.trim().split(/\s+/).filter(Boolean).length} words</span><button className="btn" onClick={()=>{setAnswer(paragraph);setCustomSource('Combine the five ideas into a coherent paragraph.');setMode('translate');setCheck(null);}}>Review paragraph →</button></div><p className="muted small">Paragraph-level AI feedback is the next integration step; this workspace currently lets you draft and send the paragraph through sentence review.</p></section>}

    {mode === 'task1' && <section className="writing-workspace"><span className="eyebrow">IELTS ACADEMIC TASK 1</span><h2>Describe the information</h2><p className="muted">Practise identifying the overall trend, highest and lowest points, and meaningful comparisons.</p><div className="sample-chart"><div className="chart-caption"><b>{sampleGraph.title}</b><span>Visitors (thousands)</span></div><div className="chart-bars">{sampleGraph.values.map((v,i)=><div key={sampleGraph.years[i]}><span>{v}</span><i style={{height:(v/60*145)+'px'}}/><small>{sampleGraph.years[i]}</small></div>)}</div></div><label className="upload-chart"> <span>＋ Upload your own chart image</span><input type="file" accept="image/*" onChange={e=>setGraphFile(e.target.files?.[0] ?? null)} /></label>{graphFile && <p className="muted small">Selected: {graphFile.name}. Image interpretation is not connected yet; use the sample chart for this first version.</p>}<textarea className="writing-editor" value={graphText} onChange={e=>setGraphText(e.target.value)} placeholder="Write your 150–180 word report. Include an introduction, overview and key comparisons…" /><div className="writing-actions"><span className="muted">{words} words · target 150–180</span><button className="btn" disabled={words===0} onClick={()=>{setAnswer(graphText);setCustomSource('Write an IELTS Academic Task 1 report describing the chart above.');setMode('translate');setCheck(null);}}>Review writing →</button></div><p className="muted small">The chart is a practice dataset. Automated chart-image reading and full IELTS criterion scoring are not enabled yet.</p></section>}

    <section className="writing-session"><div><b>Session progress</b><p className="muted">{history.length} sentences checked · {history.filter(x=>x.correct).length} accurate</p></div><button className="link" onClick={reset}>Reset session</button></section>
  </div>;
}
