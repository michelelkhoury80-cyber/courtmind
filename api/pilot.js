const {timingSafeEqual}=require('node:crypto');
const video='https://www.youtube.com/watch?v=ayuFpS4Y0Es';
const prompt='Experimental basketball scouting pilot. Verify that the video actually depicts Sagesse vs Antonine. If unavailable or unrelated, state that and stop. Inspect visible gameplay, not merely commentary. Identify up to 10 clearly visible sequences with video timestamps, team, defensive scheme (man-to-man, zone, box-and-one, rover, press or unknown), offensive action, observed outcome, evidence and uncertainty. Distinguish observations from hypotheses. Do not extrapolate possession counts or efficiency to the full match. Do not infer coaching intention or invent timestamps. Note camera cuts, replays, missing coverage and uncertain player identities. Finish with what needs independent review. Label the entire report unverified AI output.';
function authorized(header, secret){if(typeof header!=='string'||!secret)return false;const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);return a.length===b.length&&timingSafeEqual(a,b);}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST required'});}
 if(!process.env.COURTMIND_TEST_TOKEN||!process.env.GEMINI_API_KEY)return res.status(503).json({error:'Pilot is not configured.'});
 if(!authorized(req.headers.authorization,process.env.COURTMIND_TEST_TOKEN))return res.status(401).json({error:'Invalid test access token.'});
 const raw=req.query?.start;
 const start=raw===undefined?900:Number(raw);
 if(Array.isArray(raw)||!Number.isInteger(start)||start<0||start>21600)return res.status(400).json({error:'Start time must be a whole number of seconds from 0 to 21600.'});
 const end=start+180;
 const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 const interval=fmt(start)+'–'+fmt(end);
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
 let sample;
 const instructions=prompt+' Analyze only the requested three-minute segment at original video time '+interval+'. Distinguish original video timestamps from segment-relative time; use the displayed game clock and score when legible. For each complete visible possession, state observed defensive alignment and assignment changes, offensive action, ball pressure, help rotations, physicality and outcome. Do not label a single static frame as box-and-one or rover: explain repeated chaser/zone or roaming help behavior; use unknown if insufficient evidence. Separate observed pressure from subjective labels such as nastiness. Identify whether the possession begins or ends outside the segment, and avoid counting replays twice. Report only observed outcomes; no team-wide efficiency or full-match conclusion. If no gameplay is visible, state that clearly.';
 try{sample=await generate([{fileData:{fileUri:video},videoMetadata:{startOffset:start+'s',endOffset:end+'s',fps:2}},{text:instructions}],75000,4096)}catch(e){return res.status(502).json({error:'Video request '+(e?.name==='TimeoutError'?'timed out':'failed')+'. No tactical report generated.'});}
 if(!sample.ok||!sample.output)return res.status(502).json({error:'Video sample failed (HTTP '+sample.code+' '+sample.status+'). No tactical report generated.'});
 return res.status(200).json({report:'Requested video interval: '+interval+' only. Model: '+model+'.\\n\\n'+sample.output,model,source:video,start,end,verification:'unreviewed'});
 }catch(e){return res.status(502).json({error:'Pilot diagnostic did not complete. No tactical report generated.'});}
};
