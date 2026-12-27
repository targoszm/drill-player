importScripts('./vendor/lame.min.js');
onmessage=async e=>{
 try{
  const encoder=new lamejs.Mp3Encoder(1,22050,96),out=[];let last=Date.now();
  for(let n=0;n<e.data.parts.length;n++){
   const part=e.data.parts[n];const length=part.pcm?part.pcm.length:part.silence;
   for(let p=0;p<length;p+=1152){const pcm=part.pcm?part.pcm.subarray(p,p+1152):new Int16Array(Math.min(1152,length-p));const bytes=encoder.encodeBuffer(pcm);if(bytes.length)out.push(new Uint8Array(bytes));if(Date.now()-last>250){postMessage({progress:Math.round((n+p/length)/e.data.parts.length*100)});last=Date.now()}}
  }
  const tail=encoder.flush();if(tail.length)out.push(new Uint8Array(tail));postMessage({chunks:out},out.map(x=>x.buffer));
 }catch(error){postMessage({error:'MP3 encoding failed: '+error.message})}
};
