(()=>{
'use strict';
const E=DrillEngine,$g=id=>document.getElementById(id);let busy=false,controller=null,resultFile=null,resultUrl=null,cached=new Map(),voices=[],preview=new Audio();
const status=(text)=>{$g('genStatus').textContent=text};
function refresh(){const pitch=$g('genMode').value==='pitch';$g('pauseField').hidden=pitch;$g('formatHint').textContent=pitch?'Paste your speech. Separate parts with a blank line.':'Use Q: followed by a question and A: followed by its answer. Repeat for each question.';updateCount()}
function updateCount(){const len=$g('genText').value.length;$g('genCount').textContent=len.toLocaleString()+' / 6,000 characters';$g('reviewPlan').textContent=''}
function getKey(){const key=$g('elevenKey').value.trim();if(!key)throw Error('Enter your ElevenLabs API key for this session, then load voices.');return key}
async function request(path,body,signal){
 const response=await fetch('https://api.elevenlabs.io'+path,{method:body?'POST':'GET',headers:{'xi-api-key':getKey(),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok){if(response.status===401||response.status===403)throw Error('ElevenLabs rejected this key or its permissions. Enable Voices read and Text to Speech permissions.');if(response.status===429)throw Error('ElevenLabs rate limit or credit limit reached. No automatic retry was made.');throw Error('ElevenLabs returned HTTP '+response.status+'. Check your account and the selected voice. No automatic retry was made.')}
 return response.json();
}
$g('loadVoices').onclick=async()=>{
 if(busy)return;$g('loadVoices').disabled=true;status('Loading voices from your ElevenLabs account…');
 try{const data=await request('/v1/voices');voices=data.voices||[];if(!voices.length)throw Error('No voices are available on this key.');const select=$g('genVoice');select.replaceChildren();for(const voice of voices){const option=document.createElement('option');option.value=voice.voice_id;option.textContent=voice.name+(voice.labels?.accent?' · '+voice.labels.accent:'');select.appendChild(option)}status('Voices loaded. Choose a voice, preview it, then review your drill.');$g('previewVoice').disabled=false}
 catch(error){status(error instanceof TypeError?'Could not reach ElevenLabs. Check your connection or browser access to api.elevenlabs.io.':error.message)}finally{$g('loadVoices').disabled=false}
};
$g('forgetKey').onclick=()=>{if(busy)return;$g('elevenKey').value='';cached.clear();voices=[];$g('genVoice').replaceChildren(new Option('Load voices first',''));$g('previewVoice').disabled=true;preview.pause();status('Key cleared. It was never saved to browser storage.');};
$g('previewVoice').onclick=async()=>{const voice=voices.find(v=>v.voice_id===$g('genVoice').value);if(!voice?.preview_url){status('This voice has no preview. Select another voice or generate your drill.');return}try{preview.src=voice.preview_url;await preview.play()}catch{status('The voice preview could not play. You can still select this voice.')}};
function plan(){const sections=E.parse($g('genText').value,$g('genMode').value),calls=sections.reduce((n,s)=>n+(s.kind==='q'?2:1),0),chars=sections.reduce((n,s)=>n+(s.speech||s.q+s.a).length,0);$g('reviewPlan').textContent=sections.length+' '+($g('genMode').value==='pitch'?'parts':'questions')+' · '+calls+' speech requests · '+chars.toLocaleString()+' spoken characters. Generate uses your ElevenLabs credits.';return sections}
$g('reviewDrill').onclick=()=>{try{plan();status('Review complete. Choose Generate when ready.')}catch(error){status(error.message)}};
function encode(parts){return new Promise((resolve,reject)=>{const worker=new Worker('./encode-worker.js');const done=()=>worker.terminate();const cancel=()=>{done();reject(new DOMException('Cancelled','AbortError'))};controller.signal.addEventListener('abort',cancel,{once:true});worker.onmessage=e=>{if(e.data.error){done();reject(Error(e.data.error))}else if(e.data.chunks){done();controller.signal.removeEventListener('abort',cancel);resolve(e.data.chunks)}else status('Building your MP3 locally… '+e.data.progress+'%')};worker.onerror=()=>{done();reject(Error('The MP3 encoder could not load. Deploy all files, including the vendor folder.'))};worker.postMessage({parts})})}
$g('generateDrill').onclick=async()=>{
 if(busy)return;
 try{
  getKey();const sections=plan(),voice=$g('genVoice').value;if(!voice)throw Error('Load voices and choose one first.');
  const title=$g('genTitle').value.trim()||'My drill';const pause=Number($g('genPause').value);if(!Number.isFinite(pause)||pause<1||pause>15)throw Error('Answer pause must be between 1 and 15 seconds.');
  busy=true;controller=new AbortController();$g('cancelGenerate').hidden=false;$g('generateDrill').disabled=true;preview.pause();$g('generatorFields').disabled=true;
  const clips=[];let current=0,total=sections.reduce((n,s)=>n+(s.kind==='q'?2:1),0);
  for(const section of sections){const pair=[];for(const text of section.kind==='p'?[section.speech]:[section.q,section.a]){
   if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');const cacheKey=JSON.stringify([voice,text]);let clip=cached.get(cacheKey);
   status('Generating speech '+(++current)+' of '+total+(clip?' (reusing completed audio)…':'…'));
   if(!clip){const data=await request('/v1/text-to-speech/'+encodeURIComponent(voice)+'/with-timestamps?output_format=pcm_22050',{text,model_id:'eleven_multilingual_v2'},controller.signal);clip=E.fromResponse(data);cached.set(cacheKey,clip)}pair.push(clip);
  }clips.push(pair)}
  const assembled=E.assemble(sections,clips,title,pause),tag=E.id3(assembled.meta),chunks=await encode(assembled.parts);resultFile=new File([tag,...chunks],title.replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,70).replace(/\s+/g,'_')+'_with_markers.mp3',{type:'audio/mpeg'});
  if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl=URL.createObjectURL(resultFile);$g('downloadDrill').href=resultUrl;$g('downloadDrill').download=resultFile.name;$g('genResult').hidden=false;
  status('Ready: '+sections.length+' '+(sections[0].kind==='p'?'parts':'questions')+', '+Math.round(assembled.meta.total)+' seconds. Download the MP3 or load it into the player.');cached.clear();
 }catch(error){status(error.name==='AbortError'?'Stopped. A request already sent may still use credits. Completed clips remain available until you close this page.':(error instanceof TypeError?'Could not reach ElevenLabs. Check your connection. No automatic retry was made.':error.message)+(cached.size?' Completed clips are kept for a manual retry with the same voice and text.':''))}
 finally{busy=false;$g('generatorFields').disabled=false;$g('generateDrill').disabled=false;$g('cancelGenerate').hidden=true}
};
$g('cancelGenerate').onclick=()=>controller?.abort();
$g('loadGenerated').onclick=async()=>{if(!resultFile)return;try{if(await addFile(resultFile)){const m=await readMarkers(resultFile);select(m.id);$g('generator').open=false;window.scrollTo(0,0)}}catch{status('Could not load the generated audio. Download it and choose it with Choose audio file.')}};
$g('genMode').onchange=refresh;$g('genText').oninput=updateCount;refresh();
})();
