const {timingSafeEqual}=require('node:crypto');
const video='https://www.youtube.com/watch?v=ayuFpS4Y0Es';
const teams=['SAG','CAS','UNKNOWN'];
const kinds=['live','partial','replay','stoppage'];
const schemes=['man-to-man','zone','box-and-one','rover','press','transition','unknown','not-applicable'];
const outcomes=['made-shot','missed-shot','blocked-shot','turnover','foul','free-throws','retained','unknown','not-applicable'];
const enumOf=values=>({type:'string',enum:values});
const str={type:'string'};
const offset={type:'integer',minimum:0,maximum:180};
const fields={startOffset:offset,endOffset:offset,kind:enumOf(kinds),quarter:str,gameClockStart:str,gameClockEnd:str,scoreStart:str,scoreEnd:str,offense:enumOf(teams),defense:enumOf(teams),scheme:enumOf(schemes),screenerTeam:enumOf([...teams,'NONE']),ballHandlerTeam:enumOf(teams),shooterTeam:enumOf([...teams,'NONE']),blockerTeam:enumOf([...teams,'NONE']),outcome:enumOf(outcomes),action:str,evidence:str,uncertainty:str};
const schema={type:'object',properties:{scoreboardCodes:str,segments:{type:'array',items:{type:'object',properties:fields,required:Object.keys(fields)}},limitations:str},required:['scoreboardCodes','segments','limitations']};
const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
function parsePass(output){
 try{const v=JSON.parse(output);if(!v||!Array.isArray(v.segments)||typeof v.scoreboardCodes!=='string'||typeof v.limitations!=='string')return null;return v;}catch{return null;}
}
function scoreboardOK(v){return typeof v==='string'&&/^(?:SAG\s*[-/–—]\s*CAS|CAS\s*[-/–—]\s*SAG)$/i.test(v.trim());}
function score(v){const m=typeof v==='string'&&v.match(/^(\d{1,3})\s*-\s*(\d{1,3})$/);return m?[Number(m[1]),Number(m[2])]:null;}
function validate(v){
 const issues=[],eligible=[];
 if(!scoreboardOK(v.scoreboardCodes))issues.push('Scoreboard identity not confirmed by model.');
 let lastEnd=0;
 v.segments.forEach((s,i)=>{
 const n=i+1, local=[];
 if(!s||typeof s!=='object'){issues.push('Row '+n+': invalid record.');return;}
 for(const [k,t] of Object.entries(fields)){
  if(t.type==='integer'&&(!Number.isInteger(s[k])||s[k]<0||s[k]>180))local.push('Invalid '+k);
  if(t.type==='string'&&(typeof s[k]!=='string'||(t.enum&&!t.enum.includes(s[k]))))local.push('Invalid '+k);
 }
 const timeOk=Number.isInteger(s.startOffset)&&Number.isInteger(s.endOffset)&&s.startOffset>=0&&s.endOffset<=180&&s.startOffset<s.endOffset;
 if(!timeOk)local.push('Invalid clip interval');
 if(timeOk&&s.startOffset<lastEnd)local.push('Overlap or out of order');
 if(timeOk)lastEnd=Math.max(lastEnd,s.endOffset);
 if(['live','partial'].includes(s.kind)){
  if(teams.slice(0,2).includes(s.offense)&&s.offense===s.defense)local.push('Same team on offense and defense');
  if(teams.slice(0,2).includes(s.screenerTeam)&&teams.slice(0,2).includes(s.ballHandlerTeam)&&s.screenerTeam!==s.ballHandlerTeam)local.push('Opposing-team screen attribution');
  if(teams.slice(0,2).includes(s.shooterTeam)&&teams.slice(0,2).includes(s.blockerTeam)&&s.shooterTeam===s.blockerTeam)local.push('Same-team shot/block attribution');
  if(teams.slice(0,2).includes(s.offense)&&teams.slice(0,2).includes(s.shooterTeam)&&s.shooterTeam!==s.offense)local.push('Shooter/offense mismatch');
  if(teams.slice(0,2).includes(s.offense)&&teams.slice(0,2).includes(s.ballHandlerTeam)&&s.ballHandlerTeam!==s.offense)local.push('Ball handler/offense mismatch');
  if(teams.slice(0,2).includes(s.defense)&&teams.slice(0,2).includes(s.blockerTeam)&&s.blockerTeam!==s.defense)local.push('Blocker/defense mismatch');
  const before=score(s.scoreStart),after=score(s.scoreEnd);
  if(before&&after){const ds=[after[0]-before[0],after[1]-before[1]];const oi=teams.indexOf(s.offense);
   if(ds.some(x=>x<0)||ds[0]+ds[1]>4||ds.every(x=>x>0))local.push('Score change incompatible with a single live sequence');
   const freeThrow=/\bfree[ -]?throw\b/i.test(s.action||'');
   if(s.outcome==='made-shot'&&oi<2&&oi>=0&&(ds[oi]<(freeThrow?1:2)||ds[oi]>(freeThrow?1:3)||ds[1-oi]!==0))local.push('Made-shot outcome disagrees with visible score change or delayed scoreboard');
   if(['missed-shot','blocked-shot','turnover'].includes(s.outcome)&&ds[0]+ds[1]!==0)local.push('Non-scoring outcome conflicts with score change or delayed scoreboard');
  }
  if(s.kind==='live'&&(s.outcome==='free-throws'||/\bfree[ -]?throw\b/i.test(s.action||'')))local.push('Free throw setup is not a defensive possession; exclude from tactical comparison');
  if(s.kind==='live'&&(s.offense==='UNKNOWN'||s.defense==='UNKNOWN'||s.scheme==='unknown'||s.outcome==='unknown'||s.outcome==='not-applicable'))local.push('Live sequence not fully classified');
 }
 if(local.length)issues.push('Row '+n+': '+[...new Set(local)].join('; ')+'.');
 if(!local.length&&s.kind==='live'&&s.scheme!=='not-applicable'&&s.offense!==s.defense&&teams.slice(0,2).includes(s.offense)&&teams.slice(0,2).includes(s.defense))eligible.push({row:n,...s});
 });
 return {issues,eligible};
}
function compare(a,b){
 const pairs=[],used=new Set(),issues=[];
 for(const x of a){const matches=b.map((y,i)=>({y,i,overlap:Math.max(0,Math.min(x.endOffset,y.endOffset)-Math.max(x.startOffset,y.startOffset))})).filter(m=>!used.has(m.i)&&Math.abs(x.startOffset-m.y.startOffset)<=5&&m.overlap>=Math.min(x.endOffset-x.startOffset,m.y.endOffset-m.y.startOffset)*0.5).sort((p,q)=>q.overlap-p.overlap);
  if(!matches.length)continue;
  const {y,i}=matches[0];used.add(i);
  const conflict=['offense','defense','scheme','outcome'].filter(k=>x[k]!==y[k]);
  if(conflict.length)issues.push('Primary row '+x.row+' / review row '+y.row+': disagreement on '+conflict.join(', ')+'.');
  pairs.push({primary:x.row,review:y.row,agreement:!conflict.length,conflict});
 }
 if(a.length!==pairs.length||b.length!==used.size)issues.push('Unmatched eligible live sequences: '+(a.length-pairs.length)+' primary / '+(b.length-used.size)+' review.');
 return {pairs,issues};
}
function render(v,start){return 'Scoreboard: '+v.scoreboardCodes+'\n'+v.segments.map((s,i)=>{
 if(!s||typeof s!=='object')return (i+1)+'. Invalid record';
 const safeTime=n=>Number.isInteger(n)&&n>=0&&n<=180?fmt(start+n):'INVALID';
 return (i+1)+'. '+safeTime(s.startOffset)+'–'+safeTime(s.endOffset)+' | '+s.kind+'\nGame clock: Q'+s.quarter+' '+s.gameClockStart+'–'+s.gameClockEnd+' | SAG-CAS: '+s.scoreStart+' → '+s.scoreEnd+'\nOffense '+s.offense+' / Defense '+s.defense+' | '+s.scheme+' | '+s.outcome+'\nAction: '+s.action+'\nEvidence: '+s.evidence+'\nUncertainty: '+s.uncertainty;
 }).join('\n\n')+'\n\nLimitations: '+v.limitations;}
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
 const model='gemini-3.5-flash-lite';
 const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent';
 const headers={'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY};
 const media={fileData:{fileUri:video},videoMetadata:{startOffset:start+'s',endOffset:end+'s',fps:2}};
 const instructions='Observe Sagesse vs Club Antonin Sportif only. Expected codes SAG and CAS, but report actual visible scoreboard or UNKNOWN. You are receiving a three-minute video clip beginning at source '+interval.split('–')[0]+'. All startOffset and endOffset fields are INTEGER ELAPSED SECONDS WITHIN THIS CLIP (0 to 180). Example: the fifth second of the clip has offset 5, not an absolute video timestamp or MMSS. The scoreboard game clock is separate. Never guess timing. Mark segments as live only if one complete live possession is visible, partial if cut or unclear, replay if replay, stoppage if no play. Do not include multiple possessions in one row. Record SAG-CAS score before and after in that order as N-N, or UNKNOWN when unreadable. Use actual team codes or UNKNOWN for every player role, NONE when role not present. Never name players or invent jersey numbers. Distinguish transition from established half-court scheme. Only identify box-and-one or rover when repeated movement supports it. Describe observable ball pressure and help defense, not inferred intent. Use UNKNOWN or unknown for unclear evidence. Classify free throw setups as stoppage, with outcome free-throws, never as man-to-man or a live tactical possession. Use a slash between scoreboard codes. Do not force a count, do not count replays as live, and never extrapolate beyond the selected clip.';
 async function generate(extra){
 const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({contents:[{parts:[media,{text:instructions+' '+extra}]}],generationConfig:{maxOutputTokens:8192,thinkingConfig:{thinkingLevel:'MINIMAL'},responseMimeType:'application/json',responseJsonSchema:schema}}),signal:AbortSignal.timeout(75000)});
 let data={};try{data=await r.json()}catch{}
 const c=data.candidates?.[0];
 const output=(c?.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n');
 return {ok:r.ok,code:r.status,finish:typeof c?.finishReason==='string'?c.finishReason:'UNKNOWN',status:typeof data.error?.status==='string'?data.error.status:'',parsed:r.ok&&c?.finishReason!=='MAX_TOKENS'?parsePass(output):null};
 }
 const results=await Promise.allSettled([generate('Focus on tactical alignment and possession outcomes.'),generate('Focus on replay exclusions, team attribution and visible score changes. Make a fresh observation.')]);
 const p=results[0].status==='fulfilled'?results[0].value:null;
 const q=results[1].status==='fulfilled'?results[1].value:null;
 if(!p?.parsed&&!q?.parsed)return res.status(502).json({error:'Neither structured video pass completed. Primary: '+(p?'HTTP '+p.code+' / missing valid JSON':'request failed')+'; review: '+(q?'HTTP '+q.code+' / missing valid JSON':'request failed')+'. No scouting findings generated.'});
 const failure=x=>x?'HTTP '+x.code+'; finish '+x.finish+(x.status?'; '+x.status:''):'request failed or timed out';
 const issues=[];
 const vp=p?.parsed?validate(p.parsed):{eligible:[],issues:['Pass unavailable or invalid JSON ('+failure(p)+').']};
 const vq=q?.parsed?validate(q.parsed):{eligible:[],issues:['Pass unavailable or invalid JSON ('+failure(q)+').']};
 issues.push(...vp.issues.map(x=>'Primary: '+x),...vq.issues.map(x=>'Review: '+x));
 const comparison=compare(vp.eligible,vq.eligible);
 issues.push(...comparison.issues);
 if(!comparison.pairs.length)issues.push('No eligible live sequences matched.');
 const matches=comparison.pairs.filter(x=>x.agreement).length;
 const status=issues.length?'FLAGGED — not for scouting':'STRUCTURALLY CONSISTENT — video accuracy unverified';
 const report='CourtMind V9 | '+interval+' | '+model+'\n'+status+'\n\nEligible live candidates: '+vp.eligible.length+' primary / '+vq.eligible.length+' review.\nOne-to-one matched sequences: '+comparison.pairs.length+'. Agreements on team, defense and outcome: '+matches+'. Agreement is not measured accuracy. Replays, partials and stoppages are excluded from these counts.\n\n'+(issues.length?issues.map(x=>'- '+x).join('\n'):'No automated structural conflict detected.')+'\n\nPRIMARY PASS\n'+(p?.parsed?render(p.parsed,start):'Unavailable')+'\n\nREVIEW PASS\n'+(q?.parsed?render(q.parsed,start):'Unavailable')+'\n\nBoth passes use the same model; independent footage review remains required.';
 return res.status(200).json({report,model,source:video,start,end,verification:issues.length?'flagged':'unreviewed',issues});
 }catch(e){return res.status(502).json({error:'Structured diagnostic failed. No tactical report generated.'});}
};
