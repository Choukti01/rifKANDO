const s3 = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const storage = require('./storageService');

const PART = 8 * 1024 * 1024;
const formats = {
  'video/mp4': ['mp4',200,b=>b.toString('ascii',4,8)==='ftyp'],
  'video/webm': ['webm',200,b=>b.toString('hex',0,4)==='1a45dfa3' && b.includes('webm')],
  'image/jpeg': ['jpg',5,b=>b.toString('hex',0,3)==='ffd8ff'],
  'image/png': ['png',5,b=>b.toString('hex',0,8)==='89504e470d0a1a0a'],
  'image/webp': ['webp',5,b=>b.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP'],
  'application/pdf': ['pdf',20,b=>b.toString('ascii',0,5)==='%PDF-'],
};

function createMediaStore(service=storage) {
  let signer;
  function params(row) {
    if (!row.object_key?.startsWith('private/course-files/') || !service.privateBucket ||
        service.publicBucket===service.privateBucket || !service.client) throw Error('Private storage required');
    return {Bucket:service.privateBucket, Key:row.object_key};
  }
  const send=(Command,options)=>service.client.send(new Command(options));
  const multipart=row=>({...params(row),UploadId:row.upload_id});
  const expected=(row,n)=>Math.min(PART,Number(row.bytes)-(n-1)*PART);
  const missing=e=>e.$metadata?.httpStatusCode===404;
  return {
    key:mime=>service.createKey('private','course-files',formats[mime][0]),
    async start(row) {
      const {UploadId}=await send(s3.CreateMultipartUploadCommand,{...params(row),ContentType:row.mime,
        CacheControl:'private, no-store',ContentDisposition:row.mime==='application/pdf'?'attachment':'inline'});
      return UploadId;
    },
    async parts(row) {
      const result=await send(s3.ListPartsCommand,multipart(row));
      return (result.Parts||[]).filter(p=>p.Size===expected(row,p.PartNumber))
        .map(({PartNumber,ETag})=>({PartNumber,ETag})).sort((a,b)=>a.PartNumber-b.PartNumber);
    },
    async sign(row,n) {
      const command=new s3.UploadPartCommand({...multipart(row),PartNumber:n,ContentLength:expected(row,n)});
      // The body is supplied later by the browser. Never sign the CRC of an empty body.
      const {credentials,endpoint,region,forcePathStyle}=service.client.config;
      signer ||= new s3.S3Client({credentials,endpoint,region,forcePathStyle,requestChecksumCalculation:'WHEN_REQUIRED'});
      const url=await getSignedUrl(signer,command,{expiresIn:600,signableHeaders:new Set(['content-length'])});
      if(!new URL(url).searchParams.get('X-Amz-SignedHeaders')?.split(';').includes('content-length')) throw Error('Missing size binding');
      return url;
    },
    async finish(row) {
      try {
        const Parts=await this.parts(row);
        if(Parts.length!==Math.ceil(row.bytes/PART) || Parts.some((p,i)=>p.PartNumber!==i+1)) return false;
        await send(s3.CompleteMultipartUploadCommand,{...multipart(row),MultipartUpload:{Parts}});
      } catch(e) {
        if(!missing(e)) throw e; // Retry after a completed upload whose response was lost.
      }
      const result=await send(s3.GetObjectCommand,{...params(row),Range:'bytes=0-511'});
      const header=Buffer.from(await result.Body.transformToByteArray());
      return Number(result.ContentRange?.split('/')[1])===Number(row.bytes) && formats[row.mime][2](header);
    },
    read(row) {
      return getSignedUrl(service.client,new s3.GetObjectCommand(params(row)),{expiresIn:row.mime.startsWith('video/')?3600:300});
    },
    async remove(row) {
      if(!row.object_key) return;
      if(row.upload_id) {
        try { await send(s3.AbortMultipartUploadCommand,multipart(row)); }
        catch(e) { if(!missing(e)) throw e; }
      }
      await send(s3.DeleteObjectCommand,params(row));
    }
  };
}
module.exports={createMediaStore,formats,PART};
