"""Local IndexTTS bridge. Run in the existing IndexTTS checkout with its Python."""
import argparse, hashlib, importlib, inspect, json, os, re, shutil, subprocess, sys, tempfile, time
from pathlib import Path

def digest(data):
    return hashlib.sha256(data).hexdigest()

def save(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf8')
    os.replace(tmp, path)

def parts(text):
    for line in text.splitlines():
        buf = ''
        for sentence in re.findall(r'[^。！？；!?]+[。！？；!?]*|[。！？；!?]+', line.strip()):
            if len(buf + sentence) > 108 and buf:
                yield buf
                buf = ''
            while len(sentence) > 108:
                split = max(sentence.rfind('，', 55, 108), sentence.rfind('、', 55, 108))
                end = split + 1 if split >= 55 else 108
                yield sentence[:end]
                sentence = sentence[end:]
            buf += sentence
        if buf:
            yield buf

def probe(path):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration',
                 '-of','default=nw=1:nk=1',str(path)], text=True).strip())

def synthesize(engine, text, voice, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        work = Path(tmp)
        ff = ['ffmpeg','-v','error','-nostdin','-y']
        with (work/'all.pcm').open('wb') as raw:
            for i, phrase in enumerate(parts(text)):
                segment = work/('seg%d.wav' % i)
                engine.infer(str(voice), phrase, str(segment))
                if not segment.is_file() or segment.stat().st_size < 64:
                    raise ValueError('Missing audio at segment %d' % i)
                subprocess.run(ff+['-i',str(segment),'-ac','1','-ar','24000','-f','s16le','pipe:1'],
                               stdout=raw, check=True)
                raw.write(bytes(2*24000*240//1000))
                raw.flush()
                segment.unlink()
        out = work/'complete.mp3'
        subprocess.run(ff+['-f','s16le','-ar','24000','-ac','1','-i',str(work/'all.pcm'),
                           '-b:a','64k',str(out)], check=True)
        seconds = probe(out)
        if not (0 < seconds < 24*3600):
            raise ValueError('Invalid audio')
        os.replace(out,path)
        return seconds

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',type=Path,default=Path('articles.json'))
    p.add_argument('--out',type=Path,default=Path('review'))
    p.add_argument('--volume',type=int,default=85)
    p.add_argument('--limit',type=int,default=1,help='0 for the entire selected issue')
    p.add_argument('--version',choices=['1.5','2','2.5'],default='2')
    p.add_argument('--model-dir',type=Path,default=Path('checkpoints'))
    p.add_argument('--voice',type=Path)
    p.add_argument('--fp16',action='store_true')
    mode=p.add_mutually_exclusive_group()
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--render',action='store_true')
    mode.add_argument('--approve',metavar='ARTICLE_ID')
    a=p.parse_args()
    items=[r for r in json.loads(a.source.read_text(encoding='utf8')) if r['volume']==a.volume
           and (not a.approve or r['id']==a.approve)]
    if not items or a.limit<0:
        p.error('Check volume, article ID or limit')
    if a.limit:
        items=items[:a.limit]
    for row in items:
        if not re.fullmatch(str(a.volume)+r':[a-zA-Z0-9_-]+_s',row['id']) or digest(row['text'].encode())!=row['text_sha256']:
            p.error('Invalid id or changed text. Export articles again.')
        print(row['id'],row['title'],len(list(parts(row['text']))),'segments')
    if not (a.check or a.render or a.approve):
        print('Plan only. No model or network used.')
        return
    state=a.out/'state.json'
    data=json.loads(state.read_text(encoding='utf8')) if state.exists() else {'done':{},'failed':{}}
    if not a.approve:
        if not all(shutil.which(s) for s in ['ffprobe','ffmpeg']):
            p.error('Add FFmpeg and ffprobe to PATH')
        config=a.model_dir/'config.yaml'
        if not config.is_file() or not any(f.suffix in ('.pth','.pt','.bin','.safetensors','.ckpt') for f in a.model_dir.rglob('*')):
            p.error('Check model directory, config.yaml and weights')
        if not a.voice or not a.voice.is_file() or probe(a.voice)<=0:
            p.error('Choose an authorized voice sample with --voice')
        sys.path.insert(0,str(Path.cwd()))
        modules={'1.5':('infer','IndexTTS'),'2':('infer_v2','IndexTTS2'),'2.5':('infer_v2_5','IndexTTS2')}
        mod,name=modules[a.version]
        cls=getattr(importlib.import_module('indextts.'+mod),name)
        kwargs={'model_dir':str(a.model_dir.resolve()),'cfg_path':str(config.resolve())}
        if a.fp16:
            kwargs['use_fp16']=True
        inspect.signature(cls).bind(**kwargs)
        inspect.signature(cls.infer).bind(None,'sample.wav','test','test.wav')
        import torch
        print('Interface:',mod,name,'CUDA:',torch.cuda.is_available())
        print('Model check is preliminary. Only rendering verifies the full weights.')
        if a.check:
            return
        voice=a.voice.resolve()
        setup=digest(a.version.encode()+config.read_bytes()+voice.read_bytes()+str(a.fp16).encode())
        engine=None
    for r in items:
        key=r['id']
        rel='volume_%d/%s.mp3' % (a.volume,key.split(':')[1])
        path=a.out/rel
        prev=data['done'].get(key,{})
        same=(path.is_file() and prev.get('text_sha256')==r['text_sha256'] and
              prev.get('sha256')==digest(path.read_bytes()) and prev.get('path')==rel)
        if a.approve:
            if not same or key in data['failed']:
                p.error('Render or re-check audio first')
            prev['approved']=True
            save(state,data)
            print('Approved locally:',key)
            return
        if same and prev.get('setup')==setup and key not in data['failed']:
            print('Skipping unchanged audio',key)
            continue
        if path.exists():
            p.error('Audio already exists or changed. Retain it and choose a new --out folder.')
        a.out.mkdir(parents=True,exist_ok=True)
        try:
            if engine is None:
                engine=cls(**kwargs)
            seconds=synthesize(engine,r['text'],voice,path)
            data['done'][key]=dict(path=rel, title=r['title'],duration_seconds=round(seconds,3),
                language='ZH',file_size=path.stat().st_size,completed_at=int(time.time()),
                sha256=digest(path.read_bytes()),text_sha256=r['text_sha256'],setup=setup,approved=False)
            data['failed'].pop(key,None)
        except Exception as e:
            data['failed'][key]=type(e).__name__
            raise
        finally:
            save(state,data)
        print('Ready for review:',path)

if __name__=='__main__':
    main()
