(function(root){
'use strict';
const RATE=22050;
const ENCODER_DELAY=1105/RATE;
function parse(text,mode){
 text=String(text||'').trim();
 if(!text)throw Error('Paste your text first.');
 if(text.length>6000)throw Error('Use up to 6,000 characters per drill. Split longer text into separate drills.');
 if(mode==='pitch'){
  const sections=text.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  return sections.map((speech,i)=>({kind:'p',title:'Part '+(i+1),speech}));
 }
 const pairs=[];let current=null,field=null;
 for(const line of text.split(/\r?\n/)){
  const q=line.match(/^\s*(?:Q|Question)\s*:\s*(.*)$/i),a=line.match(/^\s*(?:A|Answer)\s*:\s*(.*)$/i);
  if(q){if(current)pairs.push(current);current={kind:'q',q:q[1].trim(),a:''};field='q'}
  else if(a){if(!current||field==='a')throw Error('Each answer needs one question above it. Use Q: and A:.');current.a=a[1].trim();field='a'}
  else if(line.trim()){if(!current)throw Error('Use Q: for each question and A: for its answer, or choose Speech practice.');current[field]+=' '+line.trim()}
 }
 if(current)pairs.push(current);
 if(!pairs.length||pairs.some(p=>!p.q.trim()||!p.a.trim()))throw Error('Every question needs both Q: and A: text.');
 if(pairs.length>25)throw Error('Use up to 25 questions per drill.');
 return pairs;
}
function wordsFromAlignment(a){
 if(!a||!Array.isArray(a.characters)||!Array.isArray(a.character_start_times_seconds)||!Array.isArray(a.character_end_times_seconds)||a.characters.length!==a.character_start_times_seconds.length||a.characters.length!==a.character_end_times_seconds.length)throw Error('ElevenLabs did not return valid word timings. The audio cannot be exported with accurate markers.');
 const words=[];let word='',start=0,previous=-1;
 a.characters.forEach((c,i)=>{const t=a.character_start_times_seconds[i],end=a.character_end_times_seconds[i];if(typeof c!=='string'||!Number.isFinite(t)||t<0||t<previous||!Number.isFinite(end)||end<t)throw Error('Speech timestamps are invalid.');previous=t;
  for(const ch of c){if(/\s/u.test(ch)){if(word){words.push([word,start]);word=''}}else{if(!word)start=t;word+=ch}}
 });if(word)words.push([word,start]);if(!words.length)throw Error('No speech timestamps were returned.');return words;
}
function fromResponse(result){
 if(typeof result.audio_base64!=='string')throw Error('ElevenLabs returned no audio.');
 const raw=atob(result.audio_base64);if(!raw.length||raw.length%2)throw Error('ElevenLabs returned invalid PCM audio.');
 const pcm=new Int16Array(raw.length/2);for(let i=0;i<pcm.length;i++){const v=raw.charCodeAt(2*i)|(raw.charCodeAt(2*i+1)<<8);pcm[i]=v>32767?v-65536:v}
 const alignment=result.normalized_alignment||result.alignment;const words=wordsFromAlignment(alignment);
 if(words[words.length-1][1]>pcm.length/RATE+.1)throw Error('Word timestamps exceed the audio duration.');
 return {pcm,words,duration:pcm.length/RATE};
}
function assemble(sections,clips,title,pause){
 const parts=[],b=[],k=[];let samples=0;const gap=Math.round(Number(pause)*RATE),round=n=>Math.round(n*1e5)/1e5;
 function silence(n){parts.push({silence:n});samples+=n}
 function speech(clip){const offset=samples/RATE+ENCODER_DELAY;for(const w of clip.words)k.push([w[0],round(offset+w[1])]);parts.push({pcm:clip.pcm});samples+=clip.pcm.length}
 sections.forEach((s,i)=>{const start=samples/RATE;
  if(s.kind==='p'){speech(clips[i][0]);silence(Math.round(RATE*.5));b.push(['p',round(start),null,null,round(samples/RATE),s.title,''])}
  else{speech(clips[i][0]);silence(gap);const answer=samples/RATE;speech(clips[i][1]);silence(Math.round(RATE*1));b.push(['q',round(start),round(answer+ENCODER_DELAY),null,round(samples/RATE),s.q,s.a])}
 });
 return {parts,meta:{v:1,id:'drill-'+(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)),title,sub:sections[0].kind==='p'?'Speech practice':sections.length+' questions',total:round(samples/RATE+ENCODER_DELAY),unit:'Part',b,k,timing_source:'elevenlabs_character_alignment',sample_rate:RATE,mp3_delay_seconds:ENCODER_DELAY}};
}
function int32(n){return new Uint8Array([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255])}
function id3(meta){
 const enc=new TextEncoder(),json=enc.encode(JSON.stringify(meta)),desc=enc.encode('drill_markers');
 const frameLength=1+desc.length+1+json.length;
 const size=10+frameLength;if(size>390000)throw Error('Too many markers for this player. Split your text into shorter drills.');
 const tag=new Uint8Array(10+size);tag.set(enc.encode('ID3'));tag[3]=3;
 tag.set([(size>>>21)&127,(size>>>14)&127,(size>>>7)&127,size&127],6);
 tag.set(enc.encode('TXXX'),10);tag.set(int32(frameLength),14);tag[20]=3;tag.set(desc,21);tag.set(json,22+desc.length);return tag;
}
const api={RATE,ENCODER_DELAY,parse,wordsFromAlignment,fromResponse,assemble,id3};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DrillEngine=api;
})(typeof self!=='undefined'?self:globalThis);
