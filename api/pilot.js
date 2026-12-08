const {timingSafeEqual}=require('node:crypto');
const video='https://www.youtube.com/watch?v=ayuFpS4Y0Es';
const prompt='Experimental basketball scouting pilot. Verify that the video actually depicts Sagesse vs Antonine. If unavailable or unrelated, state that and stop. Inspect visible gameplay, not merely commentary. Identify up to 10 clearly visible sequences with video timestamps, team, defensive scheme (man-to-man, zone, box-and-one, rover, press or unknown), offensive action, observed outcome, evidence and uncertainty. Distinguish observations from hypotheses. Do not extrapolate possession counts or efficiency to the full match. Do not infer coaching intention or invent timestamps. Note camera cuts, replays, missing coverage and uncertain player identities. Finish with what needs independent review. Label the entire report unverified AI output.';
function sequences(output){
 return [...output.matchAll(/START_VIDEO_SEC\s*:\s*(\d+(?:\.\d+)?)\s*\**\s*(?:[-,;]\s*)?(?:\*\*)?\s*END_VIDEO_SEC\s*:\s*(\d+(?:\.\d+)?)/gi)].map(m=>({start:Number(m[1]),end:Number(m[2])}));
}
function assessReport(output,start,end){
 const issues=[];
 const code=output.match(/^\s*(?:\*\*)?SCOREBOARD_CODES(?:\*\*)?\s*:\s*(?:\*\*)?([A-Z]{2,6}|UNKNOWN)\s*(?:\/|vs\.?|,)\s*([A-Z]{2,6}|UNKNOWN)/im);
 if(!code||[code[1],code[2]].sort().join('/')!=='CAS/SAG')issues.push('Expected scoreboard identifiers SAG and CAS were not both reported.');
 if(/\b(?:al[- ]?riyadi|sporting al riyadi|RIY)\b/i.test(output))issues.push('Unexpected opponent identity in the report.');
 const seq=sequences(output);
 const stamps=[...output.matchAll(/(?:START_VIDEO_SEC|END_VIDEO_SEC)\s*:\s*(\d+(?:\.\d+)?)/gi)];
 if(!seq.length||stamps.length!==seq.length*2)issues.push('Missing or unpaired structured sequence timestamps.');
 if(seq.some(x=>x.start<start||x.end>end||x.end<=x.start))issues.push('Invalid or out-of-window sequence interval.');
 if(seq.some((x,i)=>i>0&&x.start<seq[i-1].end))issues.push('Overlapping or out-of-order sequence intervals.');
 for(const line of output.split(/\r?\n/)){
  if(/\breplay\b/i.test(line)){
   for(const m of line.matchAll(/(?<!\d)(\d{1,3}):([0-5]\d)(?!\d)/g)){
    const t=Number(m[1])*60+Number(m[2]);
    if(t<start||t>end){issues.push('Replay reference outside selected source interval: '+m[0]+'.');break;}
   }
  }
  if(/\b(?:white|blue)\b.*\b(?:sets?|setting)\b.*\bscreen\b.*\b(?:white|blue)\b/i.test(line)){
   const colors=[...line.matchAll(/\b(white|blue)\b/gi)].map(m=>m[1].toLowerCase());
   if(new Set(colors).size>1)issues.push('Possible opposing-team screen attribution; review the sequence.');
  }
  if(/(?:\bOutcome\b|\bResult\b).*?(?:turnover|held ball|foul).*(?:\/|\bor\b).*(?:turnover|held ball|foul)/i.test(line))issues.push('Ambiguous possession outcome: do not count as a confirmed stop or turnover.');
 }
 return [...new Set(issues)];
}
function comparePasses(first,second){
 const a=sequences(first),b=sequences(second),issues=[];
 if(a.length!==b.length)issues.push('Different sequence counts across the two passes: '+a.length+' vs '+b.length+'.');
 const overlap=(x,y)=>Math.max(0,Math.min(x.end,y.end)-Math.max(x.start,y.start));
 const unmatched=a.filter(x=>!b.some(y=>overlap(x,y)>=Math.min(x.end-x.start,y.end-y.start)*0.5&&Math.abs(x.start-y.start)<=8)).length;
 const unmatchedB=b.filter(x=>!a.some(y=>overlap(x,y)>=Math.min(x.end-x.start,y.end-y.start)*0.5&&Math.abs(x.start-y.start)<=8)).length;
 if(unmatched||unmatchedB)issues.push('Sequence timing disagreement: '+unmatched+' primary and '+unmatchedB+' review sequences without a close match.');
 return issues;
}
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
 const instructions=prompt+' Analyze only the requested three-minute segment at original video time '+interval+'. Distinguish original video timestamps from segment-relative time; use the displayed game clock and score when legible. For each complete visible possession, state observed defensive alignment and assignment changes, offensive action, ball pressure, help rotations, physicality and outcome. Do not label a single static frame as box-and-one or rover: explain repeated chaser/zone or roaming help behavior; use unknown if insufficient evidence. Separate observed pressure from subjective labels such as nastiness. Identify whether the possession begins or ends outside the segment, and avoid counting replays twice. Report only observed outcomes; no team-wide efficiency or full-match conclusion. Independent match metadata: the source listing is Sagesse vs Club Antonin Sportif on 5 Dec 2026. The expected scoreboard codes are SAG and CAS. CAS maps to Antonine, not Al Riyadi. Treat this mapping as reference metadata, not as evidence that you saw the scoreboard. Begin with SCOREBOARD_CODES: code / code using only the actual visible scoreboard letters, or UNKNOWN / UNKNOWN if not legible. Do not guess from team colors. For each sequence include START_VIDEO_SEC: integer and END_VIDEO_SEC: integer as absolute source seconds, followed by quarter, game clock at start/end when legible, visible score if legible, defense, action, outcome and specific evidence. Do not claim an entire possession when it is interrupted or only partially visible; distinguish deflection from turnover. Do not identify a player by name unless supported by visible evidence or a separately verified roster. If no gameplay is visible, state that clearly.';
 const media={fileData:{fileUri:video},videoMetadata:{startOffset:start+'s',endOffset:end+'s',fps:2}};
 const observerInstructions=instructions+' Perform a separate evidence-first review: prioritize continuous live-play boundaries, visible scoreboard changes and jersey-team consistency. Do not infer unobserved outcomes. If the play is incomplete, explicitly mark it partial. Keep all replay source references inside the selected interval, or state UNKNOWN. Do not use another report or assume the expected count.';
 const requests=await Promise.allSettled([generate([media,{text:instructions}],75000,4096),generate([media,{text:observerInstructions}],75000,4096)]);
 const primary=requests[0].status==='fulfilled'?requests[0].value:null;
 const audit=requests[1].status==='fulfilled'?requests[1].value:null;
 if(!primary?.ok||!primary.output)return res.status(502).json({error:'Primary video analysis failed'+(primary?' (HTTP '+primary.code+' '+primary.status+')':' or timed out')+'. No tactical report generated.'});
 const issues=assessReport(primary.output,start,end).map(x=>'Primary: '+x);
 if(audit?.ok&&audit.output){
  issues.push(...assessReport(audit.output,start,end).map(x=>'Review: '+x),...comparePasses(primary.output,audit.output));
 }else{issues.push('Second video review unavailable'+(audit?' (HTTP '+audit.code+' '+audit.status+')':'')+'; comparison incomplete.');}
 const review=issues.length?'AUTOMATED CONSISTENCY CHECK: FLAGGED — do not use for scouting.\n'+issues.map(x=>'- '+x).join('\n'):'AUTOMATED CONSISTENCY CHECK: No structural conflicts detected. Both passes use the same model; this is not independent verification.';
 return res.status(200).json({report:'Requested video interval: '+interval+' only. Model: '+model+'.\n\n'+review+'\n\nPRIMARY VIDEO PASS\n'+primary.output+'\n\nSECOND VIDEO PASS (same model, separate request)\n'+(audit?.ok&&audit.output?audit.output:'Unavailable'),model,source:video,start,end,verification:issues.length?'flagged':'unreviewed',issues});

 }catch(e){return res.status(502).json({error:'Pilot diagnostic did not complete. No tactical report generated.'});}
};
