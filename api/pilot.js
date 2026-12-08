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

// Manually transcribed scoring-only reference supplied by the project owner.
// Source: OrcaScore match scoring timeline, 5 Dec 2026; not independently authenticated.
// It is not a full possession log and does not validate defense, missed shots or turnovers.
const scoringReference=[{"q":1,"clock":"9:26","team":"CAS","player":"Tyler Bey","points":2,"before":"0-0","after":"0-2"},{"q":1,"clock":"9:11","team":"SAG","player":"Youssef Khayat","points":2,"before":"0-2","after":"2-2"},{"q":1,"clock":"8:45","team":"CAS","player":"Jaiden Delaire","points":2,"before":"2-2","after":"2-4"},{"q":1,"clock":"7:14","team":"CAS","player":"Jeremiah Gambrell","points":3,"before":"2-4","after":"2-7"},{"q":1,"clock":"6:55","team":"SAG","player":"Youssef Khayat","points":2,"before":"2-7","after":"4-7"},{"q":1,"clock":"6:16","team":"SAG","player":"Karim Ezzeddine","points":2,"before":"4-7","after":"6-7"},{"q":1,"clock":"5:48","team":"SAG","player":"Youssef Khayat","points":2,"before":"6-7","after":"8-7"},{"q":1,"clock":"4:40","team":"CAS","player":"Tyler Bey","points":2,"before":"8-7","after":"8-9"},{"q":1,"clock":"4:12","team":"SAG","player":"Karim Ezzeddine","points":2,"before":"8-9","after":"10-9"},{"q":1,"clock":"3:38","team":"CAS","player":"Tyler Bey","points":2,"before":"10-9","after":"10-11"},{"q":1,"clock":"2:38","team":"SAG","player":"Gerard Hadidian","points":2,"before":"10-11","after":"12-11"},{"q":1,"clock":"1:48","team":"CAS","player":"Omar Al Jamal","points":1,"before":"12-11","after":"12-12"},{"q":1,"clock":"1:48","team":"CAS","player":"Omar Al Jamal","points":1,"before":"12-12","after":"12-13"},{"q":1,"clock":"1:24","team":"CAS","player":"Jeremiah Gambrell","points":1,"before":"12-13","after":"12-14"},{"q":1,"clock":"1:02","team":"SAG","player":"Jamal Jones","points":2,"before":"12-14","after":"14-14"},{"q":1,"clock":"0:45","team":"CAS","player":"Elie Chamoun","points":2,"before":"14-14","after":"14-16"},{"q":1,"clock":"0:29","team":"SAG","player":"Youssef Khayat","points":2,"before":"14-16","after":"16-16"},{"q":2,"clock":"9:43","team":"CAS","player":"Tyler Bey","points":1,"before":"16-16","after":"16-17"},{"q":2,"clock":"9:22","team":"CAS","player":"Tyler Bey","points":2,"before":"16-17","after":"16-19"},{"q":2,"clock":"8:58","team":"SAG","player":"Elijah Thomas","points":2,"before":"16-19","after":"18-19"},{"q":2,"clock":"7:57","team":"SAG","player":"Gerard Hadidian","points":2,"before":"18-19","after":"20-19"},{"q":2,"clock":"7:41","team":"SAG","player":"Youssef Khayat","points":2,"before":"20-19","after":"22-19"},{"q":2,"clock":"7:16","team":"SAG","player":"Youssef Khayat","points":2,"before":"22-19","after":"24-19"},{"q":2,"clock":"6:39","team":"SAG","player":"Elijah Thomas","points":2,"before":"24-19","after":"26-19"},{"q":2,"clock":"6:16","team":"CAS","player":"Elie Chamoun","points":3,"before":"26-19","after":"26-22"},{"q":2,"clock":"5:58","team":"SAG","player":"Jamal Jones","points":2,"before":"26-22","after":"28-22"},{"q":2,"clock":"5:29","team":"SAG","player":"Elijah Thomas","points":2,"before":"28-22","after":"30-22"},{"q":2,"clock":"4:42","team":"CAS","player":"Jaiden Delaire","points":2,"before":"30-22","after":"30-24"},{"q":2,"clock":"4:36","team":"SAG","player":"Jamal Jones","points":2,"before":"30-24","after":"32-24"},{"q":2,"clock":"4:18","team":"CAS","player":"Jimmy Salem","points":3,"before":"32-24","after":"32-27"},{"q":2,"clock":"3:28","team":"SAG","player":"Elijah Thomas","points":2,"before":"32-27","after":"34-27"},{"q":2,"clock":"2:47","team":"CAS","player":"Tyler Bey","points":2,"before":"34-27","after":"34-29"},{"q":2,"clock":"1:24","team":"SAG","player":"Youssef Khayat","points":2,"before":"34-29","after":"36-29"},{"q":2,"clock":"1:09","team":"SAG","player":"Youssef Khayat","points":1,"before":"36-29","after":"37-29"},{"q":2,"clock":"1:09","team":"SAG","player":"Youssef Khayat","points":1,"before":"37-29","after":"38-29"},{"q":2,"clock":"0:11","team":"CAS","player":"Tyler Bey","points":1,"before":"38-29","after":"38-30"},{"q":3,"clock":"9:31","team":"SAG","player":"Gerard Hadidian","points":2,"before":"38-30","after":"40-30"},{"q":3,"clock":"8:13","team":"CAS","player":"Jeremiah Gambrell","points":1,"before":"40-30","after":"40-31"},{"q":3,"clock":"8:13","team":"CAS","player":"Jeremiah Gambrell","points":1,"before":"40-31","after":"40-32"},{"q":3,"clock":"7:50","team":"SAG","player":"Ali Mezher","points":3,"before":"40-32","after":"43-32"},{"q":3,"clock":"7:31","team":"CAS","player":"Tyler Bey","points":1,"before":"43-32","after":"43-33"},{"q":3,"clock":"7:13","team":"SAG","player":"Jamal Jones","points":1,"before":"43-33","after":"44-33"},{"q":3,"clock":"6:39","team":"CAS","player":"Jimmy Salem","points":2,"before":"44-33","after":"44-35"},{"q":3,"clock":"6:16","team":"SAG","player":"Youssef Khayat","points":2,"before":"44-35","after":"46-35"},{"q":3,"clock":"6:06","team":"CAS","player":"Jeremiah Gambrell","points":1,"before":"46-35","after":"46-36"},{"q":3,"clock":"6:06","team":"CAS","player":"Jeremiah Gambrell","points":1,"before":"46-36","after":"46-37"},{"q":3,"clock":"5:42","team":"CAS","player":"Jaiden Delaire","points":1,"before":"46-37","after":"46-38"},{"q":3,"clock":"5:42","team":"CAS","player":"Jaiden Delaire","points":1,"before":"46-38","after":"46-39"},{"q":3,"clock":"5:29","team":"SAG","player":"Jamal Jones","points":1,"before":"46-39","after":"47-39"},{"q":3,"clock":"5:18","team":"CAS","player":"Tyler Bey","points":2,"before":"47-39","after":"47-41"},{"q":3,"clock":"5:17","team":"CAS","player":"Jimmy Salem","points":2,"before":"47-41","after":"47-43"},{"q":3,"clock":"5:06","team":"SAG","player":"Gerard Hadidian","points":1,"before":"47-43","after":"48-43"},{"q":3,"clock":"5:06","team":"SAG","player":"Gerard Hadidian","points":1,"before":"48-43","after":"49-43"},{"q":3,"clock":"4:33","team":"CAS","player":"Tyler Bey","points":2,"before":"49-43","after":"49-45"},{"q":3,"clock":"4:33","team":"CAS","player":"Jeremiah Gambrell","points":1,"before":"49-45","after":"49-46"},{"q":3,"clock":"4:20","team":"SAG","player":"Gerard Hadidian","points":1,"before":"49-46","after":"50-46"},{"q":3,"clock":"4:20","team":"SAG","player":"Gerard Hadidian","points":1,"before":"50-46","after":"51-46"},{"q":3,"clock":"3:45","team":"SAG","player":"Gerard Hadidian","points":2,"before":"51-46","after":"53-46"},{"q":3,"clock":"3:15","team":"SAG","player":"Youssef Khayat","points":2,"before":"53-46","after":"55-46"},{"q":3,"clock":"3:06","team":"CAS","player":"Tyler Bey","points":2,"before":"55-46","after":"55-48"},{"q":3,"clock":"3:06","team":"CAS","player":"Tyler Bey","points":1,"before":"55-48","after":"55-49"},{"q":3,"clock":"2:43","team":"CAS","player":"Jeremiah Gambrell","points":2,"before":"55-49","after":"55-51"},{"q":3,"clock":"2:10","team":"SAG","player":"Youssef Khayat","points":2,"before":"55-51","after":"57-51"},{"q":3,"clock":"1:52","team":"CAS","player":"Jeremiah Gambrell","points":2,"before":"57-51","after":"57-53"},{"q":3,"clock":"1:23","team":"CAS","player":"Jeremiah Gambrell","points":2,"before":"57-53","after":"57-55"},{"q":3,"clock":"0:56","team":"SAG","player":"Ali Mezher","points":2,"before":"57-55","after":"59-55"},{"q":3,"clock":"0:38","team":"CAS","player":"Omar Al Jamal","points":1,"before":"59-55","after":"59-56"},{"q":3,"clock":"0:05","team":"SAG","player":"Youssef Khayat","points":2,"before":"59-56","after":"61-56"},{"q":4,"clock":"9:51","team":"SAG","player":"Ali Mezher","points":2,"before":"61-56","after":"63-56"},{"q":4,"clock":"9:02","team":"CAS","player":"Omar Al Jamal","points":3,"before":"63-56","after":"63-59"},{"q":4,"clock":"8:29","team":"SAG","player":"Marc Khoueiry","points":1,"before":"63-59","after":"64-59"},{"q":4,"clock":"8:29","team":"SAG","player":"Marc Khoueiry","points":1,"before":"64-59","after":"65-59"},{"q":4,"clock":"7:28","team":"CAS","player":"Tyler Bey","points":2,"before":"65-59","after":"65-61"},{"q":4,"clock":"7:25","team":"CAS","player":"Tyler Bey","points":1,"before":"65-61","after":"65-62"},{"q":4,"clock":"7:01","team":"SAG","player":"Ali Mezher","points":1,"before":"65-62","after":"66-62"},{"q":4,"clock":"6:40","team":"SAG","player":"Youssef Khayat","points":1,"before":"66-62","after":"67-62"},{"q":4,"clock":"6:34","team":"SAG","player":"Ali Mezher","points":2,"before":"67-62","after":"69-62"},{"q":4,"clock":"5:02","team":"SAG","player":"Youssef Khayat","points":2,"before":"69-62","after":"71-62"},{"q":4,"clock":"4:15","team":"CAS","player":"Tyler Bey","points":2,"before":"71-62","after":"71-64"},{"q":4,"clock":"3:55","team":"SAG","player":"Jamal Jones","points":2,"before":"71-64","after":"73-64"},{"q":4,"clock":"3:32","team":"SAG","player":"Youssef Khayat","points":1,"before":"73-64","after":"74-64"},{"q":4,"clock":"3:32","team":"SAG","player":"Youssef Khayat","points":1,"before":"74-64","after":"75-64"},{"q":4,"clock":"3:08","team":"CAS","player":"Jeremiah Gambrell","points":2,"before":"75-64","after":"75-66"},{"q":4,"clock":"2:23","team":"CAS","player":"Jeremiah Gambrell","points":2,"before":"75-66","after":"75-68"},{"q":4,"clock":"1:52","team":"SAG","player":"Youssef Khayat","points":2,"before":"75-68","after":"77-68"},{"q":4,"clock":"1:21","team":"SAG","player":"Ali Mezher","points":2,"before":"77-68","after":"79-68"},{"q":4,"clock":"0:55","team":"CAS","player":"Jeremiah Gambrell","points":2,"before":"79-68","after":"79-70"},{"q":4,"clock":"0:46","team":"SAG","player":"Ali Mezher","points":2,"before":"79-70","after":"81-70"},{"q":4,"clock":"0:35","team":"CAS","player":"Tyler Bey","points":3,"before":"81-70","after":"81-73"},{"q":4,"clock":"0:20","team":"SAG","player":"Youssef Khayat","points":1,"before":"81-73","after":"82-73"},{"q":4,"clock":"0:02","team":"SAG","player":"Youssef Khayat","points":2,"before":"82-73","after":"84-73"}];
const quarterOpening=['0-0','16-16','38-30','61-56'];
function clockSeconds(v){const m=typeof v==='string'&&v.trim().match(/^(\d{1,2}):([0-5]\d)(?:\.\d+)?$/);if(!m)return null;const n=60*Number(m[1])+Number(m[2]);return n<=600?n:null;}
function quarterNumber(v){const m=String(v).trim().match(/^(?:Q\s*)?([1-4])(?:st|nd|rd|th)?$/i);return m?Number(m[1]):null;}
const clockTolerance=3;
function possibleScores(q,clock){
 const rows=scoringReference.filter(e=>e.q===q);
 const possible=new Set();
 let state=quarterOpening[q-1];
 for(const e of rows){const t=clockSeconds(e.clock);if(t>clock+clockTolerance)state=e.after;else if(t>=clock-clockTolerance){possible.add(state);state=e.after;}else break;}
 possible.add(state);return possible;
}
function referenceCheck(s){
 const q=quarterNumber(s.quarter),a=clockSeconds(s.gameClockStart),b=clockSeconds(s.gameClockEnd);
 const before=score(s.scoreStart),after=score(s.scoreEnd),issues=[];
 if(!q||a===null||b===null||a<b||!before||!after)return {status:'unassessable',issues:['Scoring reference requires readable quarter, descending game clock and both score states.'],matches:[]};
 const first=before.join('-'),last=after.join('-');
 if(!possibleScores(q,a).has(first))issues.push('Start score '+first+' conflicts with scoring reference near Q'+q+' '+s.gameClockStart);
 if(!possibleScores(q,b).has(last))issues.push('End score '+last+' conflicts with scoring reference near Q'+q+' '+s.gameClockEnd);
 let matches=[];
 if(s.outcome==='made-shot'&&s.kind==='live'){
  matches=scoringReference.filter(e=>e.q===q&&e.team===s.offense&&e.before===first&&e.after===last&&clockSeconds(e.clock)<=a+clockTolerance&&clockSeconds(e.clock)>=b-clockTolerance&&e.points>=2);
  if(matches.length!==1)issues.push('No unique matching field goal in supplied scoring timeline');
 }
 return {status:issues.length?'conflict':matches.length?'scoring-event-matched':'score-states-compatible',issues,matches};
}
function validate(v){
 const issues=[],eligible=[],referenceResults=[];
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
  if(s.kind==='live'){const ref=referenceCheck(s);referenceResults.push({row:n,status:ref.status,matches:ref.matches});local.push(...ref.issues);}
  if(s.kind==='live'&&(s.outcome==='free-throws'||/\bfree[ -]?throw\b/i.test(s.action||'')))local.push('Free throw setup is not a defensive possession; exclude from tactical comparison');
  if(s.kind==='live'&&(s.offense==='UNKNOWN'||s.defense==='UNKNOWN'||s.scheme==='unknown'||s.outcome==='unknown'||s.outcome==='not-applicable'))local.push('Live sequence not fully classified');
 }
 if(local.length)issues.push('Row '+n+': '+[...new Set(local)].join('; ')+'.');
 if(!local.length&&s.kind==='live'&&s.scheme!=='not-applicable'&&s.offense!==s.defense&&teams.slice(0,2).includes(s.offense)&&teams.slice(0,2).includes(s.defense))eligible.push({row:n,...s});
 });
 return {issues,eligible,referenceResults};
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
function statisticsReport(){
 const totals={SAG:{},CAS:{}},quarters=[];
 for(let q=1;q<=4;q++){
  const rows=scoringReference.filter(e=>e.q===q);
  const points=team=>rows.filter(e=>e.team===team).reduce((n,e)=>n+e.points,0);
  quarters.push('Q'+q+': '+points('SAG')+'–'+points('CAS'));
  for(const e of rows)totals[e.team][e.player]=(totals[e.team][e.player]||0)+e.points;
 }
 const leaders=team=>Object.entries(totals[team]).sort((a,b)=>b[1]-a[1]).map(([name,n])=>name+': '+n).join('\n');
 return 'RECORDED MATCH STATISTICS — FULL GAME ONLY\nSource: user-supplied OrcaScore scoring timeline, 5 December 2026; manually transcribed, not independently authenticated.\nSagesse 84–73 Antonine\n'+quarters.join('\n')+'\nScoring events: '+scoringReference.length+'\n\nSAGESSE POINTS\n'+leaders('SAG')+'\n\nANTONINE POINTS\n'+leaders('CAS')+'\n\nNo tactical or possession findings can be inferred from scoring events alone.';
}
async function runPaced(generate,pause,budget=85000,now=Date.now){
 const deadline=now()+budget;
 const attempt=async(extra)=>{const remaining=deadline-now();if(remaining<12000)return null;try{return await generate(extra,Math.min(45000,remaining-1500));}catch{return null;}};
 const primaryPrompt='Focus on tactical alignment and possession outcomes.';
 const reviewPrompt='Focus on replay exclusions, team attribution and visible score changes. Make a fresh observation.';
 let p=await attempt(primaryPrompt),q=null,retries=0;
 if([500,502,503,504].includes(p?.code)&&deadline-now()>16000){await pause(2000);p=await attempt(primaryPrompt);retries++;}
 if(p?.parsed){await pause(1000);q=await attempt(reviewPrompt);}
 return {p,q,retries};
}
function authorized(header, secret){if(typeof header!=='string'||!secret)return false;const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);return a.length===b.length&&timingSafeEqual(a,b);}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST required'});}
 if(!process.env.COURTMIND_TEST_TOKEN)return res.status(503).json({error:'Pilot is not configured.'});
 if(!authorized(req.headers.authorization,process.env.COURTMIND_TEST_TOKEN))return res.status(401).json({error:'Invalid test access token.'});
 if(req.query?.mode==='coach')return res.status(200).json({match:{home:'Sagesse',away:'Antonine',date:'2026-12-05',source:video,reference:'User-supplied OrcaScore scoring timeline; manually transcribed, not independently authenticated.'},events:scoringReference,videoScope:'Opening 3:47 recording only',verification:'scoring-reference-only'});
 if(req.query?.mode==='statistics')return res.status(200).json({report:statisticsReport(),verification:'statistics-only',videoStatus:'not-requested'});
 if(!process.env.GEMINI_API_KEY)return res.status(503).json({error:'Video engine is not configured.'});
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
 async function generate(extra,timeout){
 const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({contents:[{parts:[media,{text:instructions+' '+extra}]}],generationConfig:{maxOutputTokens:8192,thinkingConfig:{thinkingLevel:'MINIMAL'},responseMimeType:'application/json',responseJsonSchema:schema}}),signal:AbortSignal.timeout(timeout)});
 let data={};try{data=await r.json()}catch{}
 const c=data.candidates?.[0];
 const output=(c?.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n');
 return {ok:r.ok,code:r.status,finish:typeof c?.finishReason==='string'?c.finishReason:'UNKNOWN',status:typeof data.error?.status==='string'?data.error.status:'',parsed:r.ok&&c?.finishReason!=='MAX_TOKENS'?parsePass(output):null};
 }
 const {p,q,retries}=await runPaced(generate,ms=>new Promise(resolve=>setTimeout(resolve,ms)));
 const failure=x=>x?'HTTP '+x.code+'; finish '+x.finish+(x.status?'; '+x.status:''):'not completed within request budget';
 if(!p?.parsed&&!q?.parsed)return res.status(200).json({report:'CourtMind V11 — VIDEO UNAVAILABLE\nPrimary: '+failure(p)+'; automatic retries: '+retries+'. No video scouting findings generated.\n\n'+statisticsReport(),verification:'statistics-only',videoStatus:'unavailable',retries});
 const issues=[];
 const vp=p?.parsed?validate(p.parsed):{eligible:[],issues:['Pass unavailable or invalid JSON ('+failure(p)+').']};
 const vq=q?.parsed?validate(q.parsed):{eligible:[],issues:['Pass unavailable or invalid JSON ('+failure(q)+').']};
 issues.push(...vp.issues.map(x=>'Primary: '+x),...vq.issues.map(x=>'Review: '+x));
 const comparison=compare(vp.eligible,vq.eligible);
 issues.push(...comparison.issues);
 if(!comparison.pairs.length)issues.push('No eligible live sequences matched.');
 const matches=comparison.pairs.filter(x=>x.agreement).length;
 const status=issues.length?'FLAGGED — not for scouting':'STRUCTURALLY CONSISTENT — video accuracy unverified';
 const refSummary=(label,v)=>label+': '+(v.referenceResults||[]).map(x=>'row '+x.row+' '+x.status+(x.matches.length?' ('+x.matches.map(e=>e.player+' +'+e.points+' at Q'+e.q+' '+e.clock).join(', ')+')':'')).join('; ');
 const report='CourtMind V11 | '+interval+' | '+model+'\n'+status+'\nAutomatic retries: '+retries+'\n\nEligible live candidates: '+vp.eligible.length+' primary / '+vq.eligible.length+' review.\nOne-to-one matched sequences: '+comparison.pairs.length+'. Agreements on team, defense and outcome: '+matches+'. Agreement is not measured accuracy. Replays, partials and stoppages are excluded from these counts.\n\n'+(issues.length?issues.map(x=>'- '+x).join('\n'):'No automated structural conflict detected.')+'\n\nSCORING REFERENCE (user-supplied OrcaScore timeline; 3-second clock tolerance; scoring events only)\n'+refSummary('Primary',vp)+'\n'+refSummary('Review',vq)+'\nScore compatibility is not verification of defense or non-scoring actions.\n\nPRIMARY PASS\n'+(p?.parsed?render(p.parsed,start):'Unavailable')+'\n\nREVIEW PASS\n'+(q?.parsed?render(q.parsed,start):'Unavailable')+'\n\nBoth passes use the same model; independent footage review remains required.';
 return res.status(200).json({report,model,source:video,start,end,verification:issues.length?'flagged':'unreviewed',issues});
 }catch(e){return res.status(502).json({error:'Structured diagnostic failed. No tactical report generated.'});}
};
