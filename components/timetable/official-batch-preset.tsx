'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck2, ChevronDown, Download, Layers3, Share2, X } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';
import { detectClashes, MAX_SLOTS, normaliseSlot, toCsv, type TimetableSlot } from '@/lib/timetable/timetable.mjs';
import { masterPdfFilename as filename } from '@/lib/timetable/master-filename';
import { useTimetable } from './use-timetable';

const ROOT = '/timetables/even-2027';
type Campus = '62' | '128';
type Entry = { page: number; campus: Campus; programme: string; semester: number | null; batch: string; title: string; subtitle: string; footer: string };
type SourceSlot = TimetableSlot & { optional: boolean; raw: string };
type Schedule = Entry & { slots: SourceSlot[]; blocks: { day: number; start: string; end: string; text: string }[] };
const isCampus = (v: unknown): v is Campus => v === '62' || v === '128';
const DAYS = ['','Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const download = (url: string, name: string) => {
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
};
const json = async <T,>(url: string, signal: AbortSignal): Promise<T> => {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Could not load timetable');
  return res.json();
};

export function OfficialBatchModalButton({ initialBatch }: { initialBatch?: string | null }) {
  const toast = useToast();
  const [slots, setSlots] = useTimetable();
  const [campus, setCampus] = useLocalStorageState<Campus>(CAMPUS_STORAGE_KEY, '62', isCampus);
  const [savedPage, setSavedPage] = useLocalStorageState<number>('jiit-toppers:master-timetable-page:v1', 0, (v): v is number => typeof v === 'number' && Number.isInteger(v));
  const [catalog, setCatalog] = useState<Entry[]>([]);
  const [open, setOpen] = useState(false);
  const [filterCampus,setFilterCampus] = useState<Campus>(campus);
  const [programme,setProgramme] = useState('B.Tech');
  const [semester,setSemester] = useState<string>('2');
  const [page,setPage] = useState(0);
  const [schedule,setSchedule] = useState<Schedule | null>(null);
  const [shared,setShared] = useState<SourceSlot[]>([]);
  const [checked,setChecked] = useState<Set<string>>(new Set());
  const [ack,setAck] = useState(false);
  const [error,setError] = useState('');
  const [query,setQuery] = useState('');
  const [previous,setPrevious] = useLocalStorageState<TimetableSlot[]>('jiit-toppers:previous-timetable:v1', [], (v): v is TimetableSlot[] => Array.isArray(v) && v.every(x=>normaliseSlot(x).ok));
  const saved = catalog.find(e=>e.page===savedPage);
  const programmes = [...new Set(catalog.filter(e=>e.campus===filterCampus).map(e=>e.programme))];
  const semesters = [...new Set(catalog.filter(e=>e.campus===filterCampus && e.programme===programme).map(e=>String(e.semester ?? 'unspecified')))];
  const entries = catalog.filter(e=>e.campus===filterCampus && e.programme===programme && String(e.semester ?? 'unspecified')===semester);
  const choice = entries.find(e=>e.page===page) ?? entries.find(e=>e.batch===initialBatch) ?? entries[0];
  const selected = schedule?.page===choice?.page ? schedule : null;

  useEffect(()=>{
    if((!open && !savedPage) || catalog.length) return;
    const controller = new AbortController();
    json<Entry[]>(`${ROOT}/catalog.json`,controller.signal).then(data=>{
      setCatalog(data);
      const match=data.find(e=>e.page===savedPage);
      if(open && match){setFilterCampus(match.campus);setProgramme(match.programme);setSemester(String(match.semester ?? 'unspecified'));setPage(match.page);}
    }).catch(e=>{if(e.name!=='AbortError')setError('Could not load timetable catalog. Please retry.');});
    return ()=>controller.abort();
  },[open,savedPage,catalog.length]);

  useEffect(()=>{
    if(!open) return;
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[open]);

  useEffect(()=>{
    if(!open || !choice) return;
    const controller=new AbortController();
    const sharedPage = entries.filter(e=>e.page!==choice.page && /^(ALL \/ Backlog|Common offerings|ELECTIVE SECTION)/i.test(e.batch));
    const sharedFile = choice.programme==='B.Tech' && choice.semester && choice.semester!==2 ? [json<SourceSlot[]>(`${ROOT}/shared-${choice.campus}-${choice.semester}.json`,controller.signal)] : [];
    Promise.all([
      json<Schedule>(`${ROOT}/${choice.page}.json`,controller.signal),
      Promise.all([...sharedFile,...sharedPage.map(e=>json<Schedule>(`${ROOT}/${e.page}.json`,controller.signal).then(s=>s.slots))]),
    ]).then(([data,options])=>{
      setSchedule(data);setShared(options.flat().map(s=>({...s,optional:true})));setChecked(new Set());setAck(false);setError('');
    }).catch(e=>{if(e.name!=='AbortError')setError('Timetable or shared offerings could not be loaded. Please retry.');});
    return ()=>controller.abort();
    // The page uniquely identifies the campus, programme and semester.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[open,choice?.page]);

  const all = selected ? [...selected.slots,...shared] : [];
  const optional = all.filter(s=>s.optional);
  const active = all.filter(s=>!s.optional || checked.has(s.id)).flatMap(s=>{const v=normaliseSlot(s);return v.ok?[v.slot]:[];});
  const clashes = detectClashes(active);
  function apply() {
    if(!choice || !selected || !ack || !active.length || active.length>MAX_SLOTS || clashes.length) return;
    if(slots.length) {
      try {
        const key='jiit-toppers:timetable-history:v1';
        const history=JSON.parse(window.localStorage.getItem(key)??'[]');
        if(!Array.isArray(history)) throw new Error('Invalid history');
        window.localStorage.setItem(key,JSON.stringify([...history,{savedAt:new Date().toISOString(),page:savedPage,slots}]));
      } catch {
        toast.error('Could not preserve previous timetable','Export your current CSV before trying again. No classes were replaced.');
        return;
      }
      setPrevious(slots);
    }
    setSlots(active.map(s=>({...s,id:typeof crypto.randomUUID==='function'?crypto.randomUUID():s.id})));
    setSavedPage(choice.page);setCampus(choice.campus);setOpen(false);
    toast.success('Timetable loaded',`${active.length} weekly sessions. Calendar export is available in Edit.`);
  }
  async function share() {
    if(!choice) return;
    const url=`${ROOT}/${choice.page}.pdf`;
    try {
      const res=await fetch(url);if(!res.ok)throw new Error();
      const file=new File([await res.blob()],filename(choice),{type:'application/pdf'});
      if(navigator.share && navigator.canShare?.({files:[file]})) await navigator.share({files:[file],title:filename(choice)});
      else download(url,filename(choice));
    } catch(e){if((e as Error).name!=='AbortError')download(url,filename(choice));}
  }
  function backup() {
    const url=URL.createObjectURL(new Blob([toCsv(previous)],{type:'text/csv'}));
    download(url,'JIIT-previous-timetable.csv');setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <>
    <button type="button" className="tt-batch-pill" aria-haspopup="dialog" aria-expanded={open} onClick={()=>{setError('');if(saved){setFilterCampus(saved.campus);setProgramme(saved.programme);setSemester(String(saved.semester ?? 'unspecified'));setPage(saved.page);}setOpen(true);}}>
      <Layers3 size={13} aria-hidden="true"/><span>{saved ? `Sem ${saved.semester ?? '—'} · ${saved.batch}` : 'Pick Batch'}</span><ChevronDown size={13} aria-hidden="true"/>
    </button>
    {open && <div className="tt-modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
      <div className="tt-modal" role="dialog" aria-modal="true" aria-labelledby="tt-batch-modal-title" style={{overflowY:'auto'}}>
        <div className="tt-modal-head"><div className="tt-modal-title-wrap"><span className="tt-modal-icon"><CalendarCheck2 size={18}/></span><div><h2 id="tt-batch-modal-title" className="tt-modal-title">Select Your Timetable</h2><p className="tt-modal-sub">Even 2027 · all available programmes</p></div></div><button type="button" className="tt-modal-close" aria-label="Close" onClick={()=>setOpen(false)}><X size={16}/></button></div>
        {error && <p role="alert">{error}</p>}
        {!catalog.length && !error && <p role="status">Loading timetables…</p>}
        <div className="tt-modal-form">
          <label className="field"><span className="field-label">Campus</span><select className="input" value={filterCampus} onChange={e=>{setFilterCampus(e.target.value as Campus);setProgramme('B.Tech');setSemester('2');setPage(0);}}><option value="62">Sector 62</option><option value="128">Sector 128</option></select></label>
          <label className="field"><span className="field-label">Programme</span><select className="input" value={programme} onChange={e=>{const p=e.target.value;setProgramme(p);setSemester(String(catalog.find(x=>x.campus===filterCampus&&x.programme===p)?.semester??'unspecified'));setPage(0);}}>{programmes.map(p=><option key={p}>{p}</option>)}</select></label>
          <label className="field"><span className="field-label">Semester</span><select className="input" value={semester} onChange={e=>{setSemester(e.target.value);setPage(0);}}>{semesters.map(s=><option key={s} value={s}>{s==='unspecified'?'Not specified':s}</option>)}</select></label>
          <label className="field"><span className="field-label">Batch / section</span><select className="input" value={choice?.page??''} onChange={e=>setPage(Number(e.target.value))}>{entries.map(e=><option key={e.page} value={e.page}>{e.batch}</option>)}</select></label>
        </div>
        {!choice && catalog.length>0 && <p>No timetable was published for this selection.</p>}
        <p className="small"><a href={`${ROOT}/master.pdf`} target="_blank" rel="noreferrer">Master PDF and source warnings</a>{choice && <> · <a href={`${ROOT}/master.pdf#page=${choice.page}`} target="_blank" rel="noreferrer">Source page {choice.page}</a></>}</p>
        {choice && <div className="row" style={{flexWrap:'wrap',gap:8}}><Button size="sm" onClick={()=>download(`${ROOT}/${choice.page}.pdf`,filename(choice))}><Download size={15}/> Download PDF</Button><Button size="sm" onClick={()=>void share()}><Share2 size={15}/> Share PDF</Button></div>}
        {selected && <>
          <details open={/CAUTION|conflict|not a complete|ODD 2027|overlap/i.test(selected.footer)}><summary>Source notes and non-class blocks</summary><p className="small" style={{whiteSpace:'pre-wrap'}}>{selected.footer}</p>{selected.blocks.map((b,i)=><p className="small" key={i}>{DAYS[b.day]} {b.start}–{b.end}: {b.text}</p>)}</details>
          <p className="small">{selected.slots.filter(s=>!s.optional).length} regular sessions · {optional.length} elective/shared/conflicting options (not automatically included).</p>
          {!!optional.length && <><label className="field"><span className="field-label">Find registered course / elective</span><input className="input" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Course name or code"/></label><div style={{maxHeight:180,overflowY:'auto'}}>{optional.filter(s=>s.raw.toLowerCase().includes(query.toLowerCase())).map(s=><label key={s.id} style={{display:'flex',gap:8,alignItems:'start',padding:4}}><input type="checkbox" checked={checked.has(s.id)} onChange={e=>setChecked(old=>{const next=new Set(old);if(e.target.checked)next.add(s.id);else next.delete(s.id);return next;})}/><span className="small">{DAYS[s.day]} {s.start}–{s.end} · {s.subject} · {s.code} {s.room}<details><summary>Source wording</summary><span style={{whiteSpace:'pre-wrap'}}>{s.raw}</span></details></span></label>)}</div></>}
          {!!clashes.length && <p role="alert">Selected classes overlap. Deselect conflicting alternatives before importing.</p>}
          <label className="small" style={{display:'flex',gap:8}}><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>I checked source warnings and selected only my registered sessions. Loading replaces my active timetable; the previous copy is backed up (and synced when signed in).</label>
        </>}
        {previous.length>0 && <Button size="sm" onClick={backup}>Download previous timetable CSV</Button>}
        <div className="tt-modal-foot"><Button variant="ghost" size="sm" onClick={()=>setOpen(false)}>Cancel</Button><Button variant="brand" disabled={!selected || !ack || !active.length || active.length>MAX_SLOTS || !!clashes.length} onClick={apply}>Load {active.length} classes</Button></div>
      </div>
    </div>}
  </>;
}

export function OfficialBatchPreset({compact=false,initialBatch}:{compact?:boolean;initialBatch?:string|null}) {
  if(compact) return <div className="batch-offer is-ready"><p className="batch-offer-title"><Layers3 size={16}/><strong>Official Even 2027 timetables</strong></p><a className="btn btn-brand" href="/timetable">Choose campus, programme and batch</a></div>;
  return <OfficialBatchModalButton initialBatch={initialBatch}/>;
}
