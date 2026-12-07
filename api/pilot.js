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
 const primary=process.env.GEMINI_MODEL||'gemini-3.6-flash';
 const fallback='gemini-3.5-flash-lite';
 const models=[primary, fallback];
 let upstream, model, attempts=[];
 const deadline=Date.now()+105000;
 for(let i=0;i<models.length;i++){
   model=models[i];
   const remaining=deadline-Date.now();
   if(remaining<1000)break;
   try{
     upstream=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({model,store:false,input:[{type:'video',uri:video},{type:'text',text:prompt}]}),signal:AbortSignal.timeout(Math.min(remaining, i===0?45000:60000))});
     attempts.push(model+' HTTP '+upstream.status);
     if(upstream.ok)break;
     if(![500,502,503,504].includes(upstream.status))break;
   }catch(e){upstream=undefined;attempts.push(model+' request timed out or failed');}
   if(i+1<models.length)await new Promise(resolve=>setTimeout(resolve,1000+Math.floor(Math.random()*500)));
 }
 if(!upstream||!upstream.ok)return res.status(502).json({error:'Gemini did not complete the analysis. '+attempts.join('; ')+'. No tactical findings were generated.'});
 const result=await upstream.json();
 const report=(result.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(p=>p.type==='text').map(p=>p.text).join('\n')||result.output_text||'';
 if(result.status!=='completed'||!report)return res.status(502).json({error:'No completed analysis returned.'});
 return res.status(200).json({report,model,source:video,verification:'unreviewed'});
 }catch(e){return res.status(502).json({error:'Video analysis did not complete. Check service access or processing time.'});}
};
