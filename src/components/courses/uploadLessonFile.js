import api from '../../services/api';

const limits={'video/mp4':200,'video/webm':200,'image/png':5,'image/jpeg':5,'image/webp':5,'application/pdf':20};
const MB=1024*1024;
const invalid=()=>{throw Error('invalid');};

async function optimize(file) {
  if(!file.type.startsWith('image/') || file.size<256*1024 || !window.createImageBitmap) return file;
  let image;
  try {
    image=await createImageBitmap(file);
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,2560/Math.max(image.width,image.height));
    canvas.width=Math.round(image.width*scale);
    canvas.height=Math.round(image.height*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.9));
    return blob?.type==='image/webp' && blob.size>0 && blob.size<file.size ? blob : file;
  } catch { return file; }
  finally { image?.close(); }
}

// Digest fixed-size blocks so a phone never needs a 200 MiB ArrayBuffer.
async function fingerprint(file,signal) {
  const blocks=[];
  for(let offset=0;offset<file.size;offset+=4*MB) {
    signal.throwIfAborted();
    blocks.push(await crypto.subtle.digest('SHA-256',await file.slice(offset,offset+4*MB).arrayBuffer()));
  }
  const hash=await crypto.subtle.digest('SHA-256',await new Blob(blocks).arrayBuffer());
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}

async function checkVideo(file) {
  const video=document.createElement('video');
  const src=URL.createObjectURL(file);
  try {
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('invalid')),20000);
      video.onloadedmetadata=()=>{clearTimeout(timeout);video.videoWidth?resolve():reject(Error('invalid'));};
      video.onerror=()=>{clearTimeout(timeout);reject(Error('invalid'));};
      video.preload='metadata';
      video.src=src;
    });
  } finally { URL.revokeObjectURL(src); }
}

export async function uploadLessonFile(base,file,report,signal) {
  if(!Object.hasOwn(limits,file.type)||file.size<12||file.size>limits[file.type]*MB) invalid();
  if(file.type.startsWith('video/')) await checkVideo(file);
  const blob=await optimize(file);
  const digest=await fingerprint(blob,signal);
  const post=async(path,data)=>(await api.post(base+path,data,{signal})).data;
  const {id,ready,partSize,completed,finalize}=await post('',{
    label:file.name.slice(0,200),mime:blob.type,bytes:blob.size,fingerprint:digest
  });
  if(ready) return;
  if(!finalize) {
    for(let offset=0,number=1;offset<blob.size;offset+=partSize,number++) {
      const end=Math.min(blob.size,offset+partSize);
      if(!completed.includes(number)) {
        for(let attempt=0;attempt<3;attempt++) {
          const {url}=await post('/'+id+'/part',{number});
          try {
            const response=await fetch(url,{method:'PUT',body:blob.slice(offset,end),credentials:'omit',
              referrerPolicy:'no-referrer',signal,redirect:'error'});
            if(!response.ok) throw Error('upload');
            break;
          } catch(err) {
            if(signal.aborted || attempt===2) throw err;
            await new Promise(resolve=>setTimeout(resolve,750*(attempt+1)));
          }
        }
      }
      report(Math.floor(end/blob.size*99));
    }
  }
  await post('/'+id+'/complete',{});
}
