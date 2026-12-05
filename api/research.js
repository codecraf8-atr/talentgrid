const MAX_JOBS=15, TIMEOUT=45000;
function clean(v,max=500){return String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,' ').trim().slice(0,max)}
function originAllowed(req){const allowed=(process.env.ALLOWED_ORIGIN||'https://talentgrid-five.vercel.app').replace(/\/$/,'');const origin=String(req.headers?.origin||'');return !origin||origin===allowed}
function parseJson(text){const raw=String(text||'').trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');try{return JSON.parse(raw)}catch{const a=raw.indexOf('{'),b=raw.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(raw.slice(a,b+1));throw new Error('Research model returned an unreadable response')}}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private, max-age=0');
 if(!originAllowed(req))return res.status(403).json({error:'Origin not allowed'});
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const key=process.env.GEMINI_API_KEY;if(!key)return res.status(503).json({error:'Gemini research is not configured. Add GEMINI_API_KEY in Vercel server-side environment variables.'});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{body={}}}
 if(!body||typeof body!=='object'||Array.isArray(body))body={};
 const company=clean(body.company,160),jobs=(Array.isArray(body.jobs)?body.jobs:[]).slice(0,MAX_JOBS).map(j=>({title:clean(j.title,160),location:clean(j.location,100),department:clean(j.department,80),postedAt:clean(j.postedAt,40),url:clean(j.url,500)})).filter(j=>j.title);
 if(!company)return res.status(400).json({error:'Company is required'});
 const prompt=`You are TalentGrid's B2B staffing opportunity research analyst. Conduct rigorous, current web research for the company named below. Use public web sources only. Do not infer that a company needs an external staffing vendor merely because it has vacancies. Distinguish verified evidence from hypotheses.

Company: ${company}
Known public job signals: ${JSON.stringify(jobs)}

Research objectives:
1. Identify current staffing/technology hiring signals, hiring surges, new teams, expansion, projects, acquisitions, funding, delivery commitments, technology initiatives, vendor/staffing procurement signals, and other evidence that could create a legitimate IT staffing or recruitment BD opportunity.
2. Assess opportunity fit for an IT staffing provider. Identify likely role families, locations, urgency and why now. State clearly when evidence of vendor demand is absent.
3. Identify up to 8 publicly verifiable people who may be relevant to this specific opportunity: name, current designation, company association, relevance to contact, concise reason, public source URL. Prioritize talent acquisition/recruiting leadership, HR leadership, engineering/technology leadership, delivery/program leaders, procurement/vendor management only where evidence supports relevance. Do not invent people, titles, affiliations, email addresses or phone numbers. Do not use private/sensitive personal data. If no credible people are found, return an empty list.
4. Provide an evidence-backed opportunity score from 0 to 100 with component explanations. Do not use fabricated conversion probabilities.

Return ONLY valid JSON with this schema:
{
 "company":"...",
 "opportunitySummary":"...",
 "staffingDemandEvidence":[{"signal":"...","detail":"...","date":"...","sourceTitle":"...","sourceUrl":"...","evidenceType":"verified|inferred"}],
 "potentialRoles":[{"role":"...","location":"...","reason":"..."}],
 "potentialPeople":[{"name":"...","designation":"...","companyAssociation":"...","relevance":"...","reason":"...","sourceUrl":"...","confidence":"high|medium|low"}],
 "score":0,
 "scoreBreakdown":[{"factor":"...","points":0,"reason":"..."}],
 "riskFlags":["..."],
 "recommendedNextStep":"...",
 "researchAsOf":"YYYY-MM-DD"
}
Use source URLs from actual grounding/search results. No unsupported claims. Keep concise but specific.`;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),TIMEOUT);
 try{
  const model=clean(process.env.GEMINI_MODEL||'gemini-2.5-flash',80);
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],tools:[{google_search:{}}],generationConfig:{temperature:0.2,maxOutputTokens:7000}}),signal:controller.signal});
  const raw=await response.text();let payload;try{payload=JSON.parse(raw)}catch{throw new Error('Gemini returned an invalid response (HTTP '+response.status+')')}
  if(!response.ok)throw new Error(clean(payload.error?.message||'Gemini research request failed (HTTP '+response.status+')',240));
  const candidate=payload.candidates?.[0];const text=(candidate?.content?.parts||[]).map(p=>p.text||'').join('\n');if(!text)throw new Error('Gemini returned no research content');
  const data=parseJson(text);const chunks=candidate?.groundingMetadata?.groundingChunks||[];const grounding=chunks.map(c=>c.web?{title:clean(c.web.title,180),url:clean(c.web.uri,800)}:null).filter(x=>x?.url&&/^https:\/\//i.test(x.url));
  const safePeople=(Array.isArray(data.potentialPeople)?data.potentialPeople:[]).slice(0,8).map(p=>({name:clean(p.name,120),designation:clean(p.designation,140),companyAssociation:clean(p.companyAssociation,140),relevance:clean(p.relevance,220),reason:clean(p.reason,320),sourceUrl:clean(p.sourceUrl,800),confidence:['high','medium','low'].includes(p.confidence)?p.confidence:'low'})).filter(p=>p.name&&p.designation&&/^https:\/\//i.test(p.sourceUrl));
  const evidence=(Array.isArray(data.staffingDemandEvidence)?data.staffingDemandEvidence:[]).slice(0,12).map(x=>({signal:clean(x.signal,160),detail:clean(x.detail,400),date:clean(x.date,50),sourceTitle:clean(x.sourceTitle,180),sourceUrl:clean(x.sourceUrl,800),evidenceType:x.evidenceType==='verified'?'verified':'inferred'})).filter(x=>x.signal&&/^https:\/\//i.test(x.sourceUrl));
  return res.status(200).json({company,opportunitySummary:clean(data.opportunitySummary,1400),staffingDemandEvidence:evidence,potentialRoles:(Array.isArray(data.potentialRoles)?data.potentialRoles:[]).slice(0,10).map(x=>({role:clean(x.role,140),location:clean(x.location,100),reason:clean(x.reason,260)})).filter(x=>x.role),potentialPeople:safePeople,score:Math.max(0,Math.min(100,Number(data.score)||0)),scoreBreakdown:(Array.isArray(data.scoreBreakdown)?data.scoreBreakdown:[]).slice(0,8).map(x=>({factor:clean(x.factor,100),points:Math.max(0,Math.min(100,Number(x.points)||0)),reason:clean(x.reason,240)})),riskFlags:(Array.isArray(data.riskFlags)?data.riskFlags:[]).slice(0,8).map(x=>clean(x,240)),recommendedNextStep:clean(data.recommendedNextStep,500),researchAsOf:clean(data.researchAsOf,30),groundingSources:grounding,fetchedAt:new Date().toISOString()});
 }catch(e){const message=e.name==='AbortError'?'Research timed out. Try again later.':clean(e.message||'Research failed',260);return res.status(502).json({error:message})}finally{clearTimeout(timer)}
};
