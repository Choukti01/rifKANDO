import {useEffect,useState,useRef} from 'react';
import {useTranslation} from 'react-i18next';
import api from '../../services/api';
import {lessonText} from './lessonText';
import {uploadLessonFile} from './uploadLessonFile';
import './LessonMaterials.css';

function Material({item,base,text,remove,busy}) {
  const [src,setSrc]=useState('');
  const [error,setError]=useState(false);
  const [loading,setLoading]=useState(false);
  const video=item.mime.startsWith('video/');
  const image=item.mime.startsWith('image/');
  const open=async()=>{
    setError(false);
    setLoading(true);
    try {
      const {data}=await api.get(base+'/'+item.id+'/open');
      if(video||image) setSrc(data.url);
      else window.location.assign(data.url);
    } catch {setError(true);}
    finally {setLoading(false);}
  };
  return <li>
    <div className="lm-row"><strong dir="auto">{item.label}</strong>
      <small>{item.mime==='link'?new URL(item.url).hostname:(item.bytes/1048576).toFixed(1)+' MiB'}</small>
    </div>
    <div className="lm-row">
      {item.url?<a href={item.url} target="_blank" rel="noopener noreferrer">{text[16]} ↗</a>:
        !src && <button type="button" disabled={loading} onClick={open}>{error?text[17]:text[video?14:image?26:15]}</button>}
      {remove && <button type="button" className="lm-remove" disabled={busy} onClick={()=>remove(item.id)}>{text[4]}</button>}
    </div>
    {error && <span role="alert">{text[18]}</span>}
    {src && (video?<video controls playsInline autoPlay preload="metadata" aria-label={item.label} src={src}
      onError={()=>{setSrc('');setError(true);}}/>:<img loading="lazy" alt={item.label} src={src} onError={()=>{setSrc('');setError(true);}}/>)}
  </li>;
}

export default function LessonMaterials({courseId,lesson,edit=false}) {
  const {i18n}=useTranslation();
  const text=lessonText(i18n.language);
  const base='/courses/'+courseId+'/lessons/'+lesson.id+'/resources';
  const [data,setData]=useState(null);
  const [error,setError]=useState(null);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState(null);
  const [version,reload]=useState(0);
  const controller=useRef(null);
  useEffect(()=>{
    const abort=new AbortController();
    api.get(base,{signal:abort.signal}).then(r=>{if(!abort.signal.aborted)setData(r.data);})
      .catch(()=>{if(!abort.signal.aborted)setError(18);});
    return ()=>abort.abort();
  },[base,version]);
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function perform(task,upload=false) {
    setError(null);
    setBusy(true);
    controller.current=new AbortController();
    try {await task(controller.current.signal);}
    catch(e) {
      const code=e.response?.data?.code || e.message;
      setError(code==='quota'?7:code==='invalid'?6:code==='disabled'?8:upload?5:18);
    } finally {
      setBusy(false);setProgress(null);reload(v=>v+1);
    }
  }
  function select(e) {
    const files=Array.from(e.target.files);
    e.target.value='';
    perform(async signal=>{
      for(const file of files) {
        setProgress({name:file.name,value:0});
        await uploadLessonFile(base,file,value=>setProgress({name:file.name,value}),signal);
        reload(v=>v+1);
      }
    },true);
  }
  function addLink(e) {
    e.preventDefault();
    const form=e.currentTarget;
    perform(async()=>{
      await api.post(base,{mime:'link',label:form.elements.label.value,url:form.elements.url.value});
      form.reset();
    });
  }
  const remove=id=>{if(window.confirm(text[19])) perform(()=>api.delete(base+'/'+id));};
  if(!edit && !error && !data?.items?.length) return null;
  return <section className="rk-materials">
    <h4>{text[0]}</h4>
    {error && <div role="alert">{text[error]} <button type="button" onClick={()=>{setError(null);reload(v=>v+1);}}>{text[17]}</button></div>}
    {edit && data && <>
      <p>{text[lesson.is_preview?11:12]}</p>
      {data.enabled?<div className="lm-drop">
        <label>{text[1]}<input type="file" multiple disabled={busy} onChange={select}
          accept="video/mp4,video/webm,image/jpeg,image/png,image/webp,application/pdf"/></label>
        <small>MP4 / WebM ≤ 200 MiB · PDF ≤ 20 MiB · JPG / PNG / WebP ≤ 5 MiB</small>
        <small>{text[22]}</small>
        <small>{text[13]}: {(data.used/1048576).toFixed(1)} / {data.limit/1048576} MiB</small>
        {progress && <div role="status">{progress.name} · {progress.value}% <progress value={progress.value} max="100"/></div>}
      </div>:<p>{text[8]}</p>}
      <form onSubmit={addLink}>
        <input required name="label" maxLength={200} aria-label={text[3]} placeholder={text[3]}/>
        <input required type="url" name="url" maxLength={2048} dir="ltr" pattern="https://.+" placeholder="https://…" aria-label="URL"/>
        <button disabled={busy}>{text[2]}</button>
      </form>
    </>}
    <ul>{data?.items.map(item=><Material key={item.id} {...{item,base,text,busy}} remove={edit?remove:null}/>)}</ul>
  </section>;
}
