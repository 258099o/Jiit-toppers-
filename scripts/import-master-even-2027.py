"""Import the supplied compilation. Requires PyMuPDF. Run from repository root."""
import base64
import collections
import hashlib
import json
import re
import sys
from pathlib import Path
import fitz

ROOT = Path('public/timetables/even-2027')
ROOT.mkdir(parents=True, exist_ok=True)
src = Path(sys.argv[1])
pdf = fitz.open(src)
assert len(pdf) == 424
DAYS = ['MON','TUE','WED','THU','FRI','SAT','SUN']
ROMAN = {'II':2,'IV':4,'VI':6,'VIII':8}

def lines_of(page):
    return [(fitz.Rect(l['bbox']), ''.join(s['text'] for s in l['spans']).strip())
            for b in page.get_text('dict')['blocks'] if 'lines' in b for l in b['lines']]

def center(r):
    return fitz.Point((r.x0+r.x1)/2,(r.y0+r.y1)/2)

def clock(s, previous):
    m = re.fullmatch(r'\s*(\d{1,2})(?:[:.](\d{2}))?\s*(AM|PM|NOON)?\s*', s, re.I)
    assert m, s
    h, minute, mer = int(m[1]), int(m[2] or 0), (m[3] or '').upper()
    if mer == 'AM': h %= 12
    elif mer in ('PM','NOON'): h = h%12+12
    else:
        if h < 8: h += 12
        if h*60+minute < previous: h += 12
    assert h < 24 and minute < 60, s
    return h*60+minute

def hhmm(m): return f'{m//60:02}:{m%60:02}'

def metadata(n, t):
    title, subtitle = t[:2]
    campus = '62' if n < 307 else '128'
    match = re.search(r'\bSEM(?:ESTER)?\s+(VIII|VI|IV|II|[2468])\b',title+' '+subtitle,re.I)
    sem = (ROMAN.get(match[1].upper()) or int(match[1])) if match and match[1].isdigit() else ROMAN.get(match[1].upper()) if match else None
    if title.startswith('BATCH '):
        programme = re.split(r'\s+(?:Year|\|)',subtitle)[0].strip()
        batch = title[6:]
    elif title.startswith('ELECTIVE SECTION '):
        programme = 'B.Tech'
        batch = title
    elif ' | ' in title:
        programme = title.split('|')[0].strip()
        batch = subtitle.split('•')[0].strip()
    elif ' / ' in title and n <= 255:
        programme, batch = map(str.strip,title.split(' / ',1))
    elif title in ('ALL / Backlog','Common offerings'):
        programme = subtitle.split(' Year')[0]
        batch = title
    else:
        programme = title
        batch = re.search(r'Batch (.*?)\s*\|',subtitle).group(1).strip() if 'Batch ' in subtitle else 'ALL'
    if programme.startswith('B.Tech'): programme = 'B.Tech'
    return dict(page=n,campus=campus,programme=programme,semester=sem,batch=batch,title=title,subtitle=subtitle)

def extract(n,p,t):
    ls=lines_of(p)
    dr=[(d['rect'],d['fill']) for d in p.get_drawings() if d['fill']]
    day_header=next(r for r,s in ls if s=='DAY')
    header=next(r for r,f in dr if r.contains(center(day_header)) and r.width>p.rect.width*.7)
    day_lines=[(r,s[:3]) for r,s in ls if s.upper()[:3] in DAYS and s.upper() in DAYS+['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'] and r.x0<header.x0+120 and r.y0>header.y1]
    rows=[]
    for r,s in day_lines:
        rr=next(q for q,f in dr if abs(q.x0-header.x0)<1 and q.width<150 and q.contains(center(r)))
        rows.append((rr,DAYS.index(s)+1))
    assert rows,(n,'rows')
    first=rows[0][0]
    base=sorted([q for q,f in dr if abs(q.y0-first.y0)<.1 and abs(q.y1-first.y1)<.1 and q.x0>=first.x1-.1],key=lambda q:q.x0)
    # Original header cells, not their overlaid class rectangles.
    assert base and abs(base[-1].x1-header.x1)<1,(n,'columns')
    labels=[]
    for q in base:
        text=' '.join(s for r,s in ls if header.contains(center(r)) and q.x0<=center(r).x<=q.x1)
        a,b=re.split(r'[–-]',text,maxsplit=1)
        start=clock(a,labels[-1][1] if labels else 0)
        end=clock(b,start)
        assert end>start,(n,text,start,end)
        labels.append((start,end,text))
    out=[]; notes=[]
    pattern=re.compile(r'^(LECTURE|TUTORIAL|PRACTICAL|BLOCK|OTHER|SEMINAR|PROJECT)\b',re.I)
    for r,f in dr:
        if r.width<20 or r.height<10 or r.x0<first.x1+.15 or r.y0<header.y1: continue
        row=next(((q,d) for q,d in rows if r.y0>=q.y0-.1 and r.y1<=q.y1+.1),None)
        if not row: continue
        # Class overlays inset by 0.3-0.4 points; exact base-grid cells are not overlays.
        if not any(abs(r.x0-q.x0-.3)<.25 for q in base): continue
        if min(f)>.985: continue
        raw=[s for b,s in ls if r.contains(center(b))]
        if not raw: continue
        startcol=min(range(len(base)),key=lambda i:abs(base[i].x0-r.x0))
        endcol=min(range(len(base)),key=lambda i:abs(base[i].x1-r.x1))
        assert abs(base[startcol].x0-r.x0)<1 and abs(base[endcol].x1-r.x1)<1,(n,r)
        start,end=labels[startcol][0],labels[endcol][1]
        day=row[1]
        kindmatch=pattern.match(raw[0])
        if not kindmatch:
            notes.append(dict(day=day,start=hhmm(start),end=hhmm(end),text='\n'.join(raw)))
            continue
        k=kindmatch[1].upper()
        if k not in ('LECTURE','TUTORIAL','PRACTICAL'):
            notes.append(dict(day=day,start=hhmm(start),end=hhmm(end),text='\n'.join(raw)))
            continue
        body=raw[1:]
        code,room,teacher,subject='','','',''
        if body:
            code_line=body.pop(0)
            if ' • ' in code_line or ' | ' in code_line:
                code,room=re.split(r'\s+[•|]\s+',code_line,maxsplit=1)
                if body: teacher=body.pop()
            else:
                code=code_line
                # Some programmes include original cell wording in the last line.
                if body and re.match(r'^[LPT][A-Z0-9 *(]',body[-1]): body.pop()
                if body:
                    info=body.pop()
                    if ' | ' in info: room,teacher=info.split(' | ',1)
                    elif '/' in info:
                        # Original source layout differs; retain unsplit string rather than guessing.
                        parts=info.split('/')
                        if 285<=n<=306:
                            teacher,room=parts[0],'/'.join(parts[1:])
                        elif 256<=n<=284:
                            room,teacher=parts[0],'/'.join(parts[1:])
                        else: teacher=info
                    else: teacher=info
            suffix=re.sub(r'^(LECTURE|PRACTICAL|TUTORIAL)\s*[•|]?\s*','',raw[0],flags=re.I)
            subject=' '.join(body).strip() or (suffix if not re.fullmatch(r'[A-Z0-9, /-]+',suffix) else '') or code
        if not subject: subject=raw[0]
        opt=bool(re.search(r'\b(?:OPTION|ELECTIVE|BACKLOG|ALL|SHARED|UNLABELLED)\b',' '.join(raw),re.I)) or re.search(r'BATCH|COHORT',raw[0],re.I) is not None
        out.append(dict(id=f'p{n}-{len(out)+1}',day=day,start=hhmm(start),end=hhmm(end),kind={'LECTURE':'lecture','TUTORIAL':'tutorial','PRACTICAL':'lab'}[k],code=code,room=room,teacher=teacher,subject=subject,optional=opt,raw='\n'.join(raw)))
    # Mark all overlapping alternatives, even if not explicitly called electives.
    for a in out:
        if any(a is not b and a['day']==b['day'] and a['start']<b['end'] and b['start']<a['end'] for b in out): a['optional']=True
    bottom=max(q.y1 for q,d in rows)
    footer='\n'.join(s for r,s in ls if r.y0>=bottom-.1)
    return dict(slots=out,blocks=notes,footer=footer,headers=[x[2] for x in labels])

def shared_rows(n,t):
    if t[0] not in ('SHARED / PROGRAMME OFFERINGS','ALL-BATCH COURSE OFFERINGS'): return []
    out=[]
    indices=[i for i,x in enumerate(t) if x in DAYS]
    for i,j in zip(indices,indices[1:]+[len(t)]):
        r=t[i:j]
        if len(r)<4: continue
        parts=r[1].split(' to ')
        try:
            a=re.split('[–-]',parts[0],maxsplit=1)[0]
            b=re.split('[–-]',parts[-1],maxsplit=1)[1]
            start=clock(a,0); end=clock(b,start)
            assert end>start
        except (ValueError,AssertionError,IndexError):
            raise ValueError((n,r))
        match=re.search(r'\b(LECTURE|TUTORIAL|PRACTICAL)\b',r[2])
        if not match: continue
        code=r[3]; body=r[4:]
        room=teacher=''
        if t[0]=='ALL-BATCH COURSE OFFERINGS':
            subject=' '.join(body[:-2]) or code
            room,teacher=body[-2:] if len(body)>=2 else ('','')
        else:
            raw=' '.join(body)
            subject=raw.rsplit(' — ',1)[-1] if ' — ' in raw else code
            loc=re.search(r'\)\s*-\s*([^/]+)\s*/\s*(.*?)(?: — |$)',raw)
            if loc: room,teacher=loc[1].strip(),loc[2].strip()
        out.append(dict(id=f'a{n}-{len(out)+1}',day=DAYS.index(r[0])+1,start=hhmm(start),end=hhmm(end),kind={'LECTURE':'lecture','TUTORIAL':'tutorial','PRACTICAL':'lab'}[match[1]],code=code,room=room,teacher=teacher,subject=subject,optional=True,raw='\n'.join(r)))
    return out

pages=[]; schedules=[]; shared=collections.defaultdict(list); pdf_pages={}
for i,p in enumerate(pdf):
    n=i+1; t=p.get_text().splitlines()
    assert t,(n,'empty')
    if 'WEEKLY TIMETABLE' not in t:
        pages.append(dict(page=n,title=t[0],subtitle=t[1],kind='appendix' if n>1 else 'contents'))
        rows=shared_rows(n,t)
        if rows:
            mm=re.search(r'Semester (\d+)',t[1]); campus='62' if n<307 else '128'
            shared[f'{campus}-{mm[1]}'].extend(rows)
        continue
    m=metadata(n,t); m.update(extract(n,p,t)); m['kind']='weekly'
    assert len(m['slots']) == sum(bool(re.match(r'^(LECTURE|TUTORIAL|PRACTICAL)\b',x)) for x in t), (n,'printed class count mismatch')
    if re.search(r'ALL / Backlog|Common offerings|ELECTIVE SECTION',m['batch'],re.I):
        for s in m['slots']: s['optional']=True
    pages.append({k:m[k] for k in ('page','title','subtitle','kind')})
    schedules.append(m)
    one=fitz.open();one.insert_pdf(pdf,from_page=i,to_page=i);pdf_pages[str(n)]=base64.b64encode(one.tobytes(garbage=4,deflate=True)).decode('ascii');one.close()
assert len(schedules)==327
(ROOT/'master.pdf').write_bytes(src.read_bytes())
catalog=[{k:v for k,v in s.items() if k not in ('slots','blocks','headers')} for s in schedules]
(ROOT/'catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+'\n')
Path('lib/timetable/master-schedules.json').write_text(json.dumps({str(s['page']):s for s in schedules},ensure_ascii=False,separators=(',',':'))+'\n')
Path('lib/timetable/master-pdf-pages.json').write_text(json.dumps(pdf_pages,separators=(',',':'))+'\n')
for key in ('62-4','62-6','62-8','128-4','128-6','128-8'):
    rows=shared[key]
    (ROOT/f'shared-{key}.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
report={'shared':{k:len(v) for k,v in shared.items()},'sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'pages':pages,'warnings':'\n'.join(pdf[0].get_text().splitlines()[pdf[0].get_text().splitlines().index('Read before relying on this compilation'):]),'weekly':len(schedules),'slots':sum(len(s['slots']) for s in schedules),'optional':sum(x['optional'] for s in schedules for x in s['slots']),'blocks':sum(len(s['blocks']) for s in schedules)}
(ROOT/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
# Existing semester-2 compatibility exports now come from the master PDF.
for campus,file,prefix in [('62','even-2027-data.mjs','EVEN_2027'),('128','even-2027-128-data.mjs','EVEN_2027_128')]:
    data={s['batch']:[{k:v for k,v in x.items() if k not in ('id','optional','raw')} for x in s['slots'] if not x['optional']] for s in schedules if s['campus']==campus and s['programme']=='B.Tech' and s['semester']==2}
    meta=dict(title='B.Tech II Semester (Even 2027)',campus=campus,semester=2,batchCount=len(data),slotCount=sum(map(len,data.values())),roomCount=len({x['room'] for a in data.values() for x in a if x['room']}),facultyLegendCount=0)
    Path('lib/timetable',file).write_text('// Generated from master PDF; do not edit.\nexport const '+prefix+'_SOURCE_META = '+json.dumps(meta)+';\nexport const '+prefix+'_BATCH_SLOTS = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
print({k:v for k,v in report.items() if k not in ('pages','warnings')})
print('empty',[(s['page'],s['title']) for s in schedules if not s['slots']])
