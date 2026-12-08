const {timingSafeEqual}=require('node:crypto');
const video='https://www.youtube.com/watch?v=ayuFpS4Y0Es';
const prompt='Experimental basketball scouting pilot. Verify that the video actually depicts Sagesse vs Antonine. If unavailable or unrelated, state that and stop. Inspect visible gameplay, not merely commentary. Identify up to 10 clearly visible sequences with video timestamps, team, defensive scheme (man-to-man, zone, box-and-one, rover, press or unknown), offensive action, observed outcome, evidence and uncertainty. Distinguish observations from hypotheses. Do not extrapolate possession counts or efficiency to the full match. Do not infer coaching intention or invent timestamps. Note camera cuts, replays, missing coverage and uncertain player identities. Finish with what needs independent review. Label the entire report unverified AI output.';
function authorized(header, secret){if(typeof header!=='string'||!secret)return false;const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);return a.length===b.length&&timingSafeEqual(a,b);}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST required'});}
 if(!process.env.COURTMIND_TEST_TOKEN||!process.env.GEMINI_API_KEY)return res.status(503).json({error:'Pilot is not configured.'});
 if(!authorized(req.headers.authorization,process.env.COURTMIND_TEST_TOKEN))return res.status(401).json({error:'Invalid test access token.'});
 try{
 const model='gemini-3.5-flash-lite'; // diagnostic: same model as the successful AI Studio test
 const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent';
 const headers={'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY};
 async function generate(parts,timeout,maxOutputTokens){
   const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({contents:[{parts}],generationConfig:{maxOutputTokens,thinkingConfig:{thinkingLevel:'MINIMAL'}}}),signal:AbortSignal.timeout(timeout)});
   let data={};try{data=await r.json()}catch{}
   const status=typeof data.error?.status==='string'&&/^[A-Z_]{1,50}$/.test(data.error.status)?data.error.status:'';
   const output=(data.candidates||[]).flatMap(c=>c.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n');
   return {ok:r.ok,code:r.status,status,output};
 }
 let check;
 try{check=await generate([{text:'Reply with the single word READY.'}],30000,256)}catch(e){const kind=e?.name==='TimeoutError'?'request timed out':'network or request failure';return res.status(502).json({error:'Stage 1: '+model+' '+kind+'. Video was not requested.'});}
 if(!check.ok||!check.output)return res.status(502).json({error:'Stage 1: basic text generation failed (HTTP '+check.code+' '+check.status+'). Video was not requested. Model: '+model+'.'});
 let sample;
 try{sample=await generate([{fileData:{fileUri:video},videoMetadata:{startOffset:'0s',endOffset:'180s',fps:2}},{text:prompt+' Analyze only the requested opening 0:00–3:00 video sample, not the whole game. If there is no visible gameplay in this sample, state that clearly. Do not make a claim that the full match was reviewed.'}],60000,4096)}catch{return res.status(502).json({error:'Stage 1: text generation passed. Stage 2: video request timed out or failed. No tactical report generated.'});}
 if(!sample.ok||!sample.output)return res.status(502).json({error:'Stage 1: text generation passed. Stage 2: video sample failed (HTTP '+sample.code+' '+sample.status+'). No tactical report generated.'});
 return res.status(200).json({report:'Stage 1: text generation passed. Stage 2: video sample returned a response. Requested interval: 0:00–3:00 only.\n\n'+sample.output,model,source:video,verification:'unreviewed'});
 }catch(e){return res.status(502).json({error:'Pilot diagnostic did not complete. No tactical report generated.'});}
};
