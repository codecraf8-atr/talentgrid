const MAX_JOBS=15, TIMEOUT=45000;
function clean(v,max=500){return String(v??'').replace(/[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]/g,' ').trim().slice(0,max)}
function trimOrigin(value){let s=String(value||'');while(s.endsWith('/'))s=s.slice(0,-1);return s}
function originAllowed(req){const configured=trimOrigin(process.env.ALLOWED_ORIGIN||'https://talentgrid-five.vercel.app');const origin=trimOrigin(req.headers?.origin||'');if(!origin)return true;if(origin===configured)return true;try{const u=new URL(origin),host=u.hostname.toLowerCase();return u.protocol==='https:'&&u.origin===origin&&(host==='talentgrid-at-s-prototypes.vercel.app'||(host.startsWith('talentgrid-')&&host.endsWith('-at-s-prototypes.vercel.app')))}catch{return false}}
function parseJson(text){const raw=String(text||'').trim();try{return JSON.parse(raw)}catch{const a=raw.indexOf('{'),b=raw.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(raw.slice(a,b+1));throw new Error('Research model returned an unreadable response')}}
const SCORE_FACTORS=[
 {key:'hiring',label:'Current relevant technical hiring',max:30},
 {key:'growth',label:'Recent funding, expansion or product-growth signal',max:20},
 {key:'fit',label:'Fit with confirmed YouHired capabilities',max:20},
 {key:'abilityToPay',label:'Credible ability-to-pay evidence',max:15},
 {key:'decisionMaker',label:'Relevant decision-maker identified',max:10},
 {key:'personalisation',label:'Specific verifiable personalisation angle',max:5}
];
function points(value,max){return Math.max(0,Math.min(max,Number(value)||0))}
function isHttpsUrl(value){try{return new URL(String(value||'')).protocol==='https:'}catch{return false}}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private, max-age=0');
 if(!originAllowed(req))return res.status(403).json({error:'Origin not allowed'});
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const key=process.env.GEMINI_API_KEY;if(!key)return res.status(503).json({error:'Gemini research is not configured. Add GEMINI_API_KEY in Vercel server-side environment variables.'});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{body={}}}
 if(!body||typeof body!=='object'||Array.isArray(body))body={};
 const company=clean(body.company,160),jobs=(Array.isArray(body.jobs)?body.jobs:[]).slice(0,MAX_JOBS).map(j=>({title:clean(j.title,160),location:clean(j.location,100),department:clean(j.department,80),postedAt:clean(j.postedAt,40),url:clean(j.url,500)})).filter(j=>j.title);
 if(!company)return res.status(400).json({error:'Company is required'});
 const prompt=`You are YouHired's India Startup Account Intelligence and staffing sales-prospecting research analyst inside TalentGrid. Your task is to discover and qualify a genuine potential client for recruitment and technical talent-sourcing support, not to sell software by default.

BUSINESS POSITIONING
YouHired is an AI-powered Candidate Intelligence and Talent Discovery Platform. For this workflow, position it primarily as a recruitment and technical talent-sourcing partner that can identify relevant technical candidates, review suitability, prepare shortlists and support recruitment coordination. Candidates are hired directly by the client. Do not imply staff augmentation, payroll, employee deployment, guaranteed hiring, or automated technical assessment. Mention SaaS only when the prospect's need specifically concerns candidate intelligence/talent discovery software. Unknown commercial terms, fees, SLAs, replacement policy, delivery capacity, candidate network size, clients and placement history must remain unknown. Never invent proof.

IDEAL CUSTOMER PROFILE
Geography: Pan-India, including smaller cities.
Primary vintage: founded/incorporated 2023–2026. Secondary: 2021–2022 only where recent funding, expansion or active hiring makes the account relevant. Distinguish incorporation from product launch.
Priority sectors: AI/ML and AI infrastructure; SaaS, enterprise software and developer tools; cloud, DevOps, cybersecurity and platform engineering; fintech/software-led financial technology; data engineering and analytics; selected deep-tech and industrial software; IT services only with contracts, expansion or hiring evidence.
Potential role families for research: AI/ML and AI infrastructure, backend/full-stack engineering, cloud/DevOps, cybersecurity/platform engineering, data engineering and analytics. These are research categories, not promises of delivery.

ACCOUNT TO RESEARCH
Company: ${company}
Known public job signals: ${JSON.stringify(jobs)}

RESEARCH WORKFLOW
1. Discover and verify the real operating company, official website, Indian location(s), sector/product, founding/incorporation vintage and backing. Backing can include VC/angel/PE/strategic investment, documented government grant/seed award, or identified incubator/accelerator programme. Do not conflate funding, incubation, DPIIT/government recognition and incorporation. Incubation alone is not funding.
2. Verify current relevant vacancies and hiring signals from primary sources where possible: official career pages, specific job URLs, official announcements, investor portfolios, government programme pages. Check publication dates and current status. Stale/closed roles are not current hiring evidence.
3. Look for expansion, new product/business unit, market entry, project wins, delivery commitments, technology initiatives and public vendor/procurement/staffing signals. Funding alone is not proof of hiring budget or willingness to outsource.
4. Assess whether external recruitment/talent sourcing could plausibly help. Explicitly say if there is no evidence of external vendor demand.
5. Map up to 8 relevant public professional decision-makers. Prioritise founder/co-founder for small firms; CTO/engineering leadership where technical hiring is central; Head of Talent Acquisition/recruitment/HR leaders in structured firms; relevant business-unit leaders or procurement/vendor leaders only when evidence supports relevance. Verify current title and company association. Do not scrape LinkedIn or restricted/logged-in services. Do not infer email addresses, phone numbers or private contact data.
6. Draft individually researched, low-volume first-touch outreach only if a specific company fact, role/hiring evidence, service relevance, sender identity and contact relevance are sufficiently supported. First email 70–110 words, natural professional English, one verified observation, cautious talent-need hypothesis, truthful YouHired positioning, one low-friction question. No fake familiarity, urgency, referrals, claims or promises. Draft only, never send.

EVIDENCE LABELS
Use exactly: Verified (credible source), Corroborated (multiple suitable sources), Inferred (clearly labelled interpretation), Unknown (insufficient evidence), Conflicting (sources disagree). Every material claim needs a direct URL, source title/type, publication date if available and date checked. Search snippets alone are not verification. Preserve uncertainty; do not force a score if identity/backing materially conflicts.

100-POINT PILOT QUALIFICATION MODEL
Award points only with evidence and provide a reason for every component:
- Current relevant technical hiring evidence: 0–30
- Recent funding / expansion / product-growth signal: 0–20 (funding alone is not proof of hiring budget)
- Fit with confirmed YouHired capabilities: 0–20 (do not assume unconfirmed service capability)
- Credible ability-to-pay evidence: 0–15 (do not equate funding with willingness to outsource)
- Relevant decision-maker identified: 0–10
- Specific verifiable personalisation angle: 0–5
Total must equal the component sum and stay 0–100. Tiers: A 80–100; B 65–79; C below 65. These are pilot bands, not conversion probabilities.

RETURN ONLY VALID JSON
{
 "company":"...",
 "officialWebsite":"...",
 "headquarters":"...",
 "indiaLocations":["..."],
 "sector":"...",
 "productSummary":"...",
 "foundedYear":"...",
 "incorporationDate":"...",
 "vintageBasis":"...",
 "backing":{"type":"...","investorOrProgramme":"...","amount":"...","date":"...","evidenceLabel":"Verified|Corroborated|Inferred|Unknown|Conflicting"},
 "employeeEstimate":{"range":"...","sourceUrl":"...","evidenceLabel":"..."},
 "opportunitySummary":"...",
 "hiringSignals":[{"signal":"...","role":"...","location":"...","status":"current|stale|unclear","publicationDate":"...","checkedDate":"...","sourceTitle":"...","sourceUrl":"...","evidenceLabel":"Verified|Corroborated|Inferred|Unknown|Conflicting"}],
 "staffingDemandEvidence":[{"signal":"...","detail":"...","date":"...","sourceTitle":"...","sourceType":"...","sourceUrl":"...","evidenceLabel":"Verified|Corroborated|Inferred|Unknown|Conflicting"}],
 "potentialRoles":[{"role":"...","location":"...","reason":"...","capabilityStatus":"confirmed|unconfirmed"}],
 "potentialPeople":[{"name":"...","designation":"...","companyAssociation":"...","relevance":"...","reason":"...","sourceUrl":"...","checkedDate":"...","confidence":"high|medium|low"}],
 "scoreBreakdown":[{"factor":"Current relevant technical hiring evidence","points":0,"maxPoints":30,"reason":"...","evidenceLabel":"..."},
 {"factor":"Recent funding / expansion / product-growth signal","points":0,"maxPoints":20,"reason":"...","evidenceLabel":"..."},
 {"factor":"Fit with confirmed YouHired capabilities","points":0,"maxPoints":20,"reason":"...","evidenceLabel":"..."},
 {"factor":"Credible ability-to-pay evidence","points":0,"maxPoints":15,"reason":"...","evidenceLabel":"..."},
 {"factor":"Relevant decision-maker identified","points":0,"maxPoints":10,"reason":"...","evidenceLabel":"..."},
 {"factor":"Specific verifiable personalisation angle","points":0,"maxPoints":5,"reason":"...","evidenceLabel":"..."}],
 "riskFlags":["..."],
 "unknowns":["..."],
 "conflicts":["..."],
 "outreachDraft":{"readyForHumanReview":false,"subject":"...","body":"...","personalisationFact":"...","inference":"...","contactName":"...","contactTitle":"...","contactSourceUrl":"...","blockers":["..."]},
 "recommendedNextStep":"...",
 "researchAsOf":"YYYY-MM-DD"
}
Use only actual public web research and grounded source URLs. If a fact cannot be verified, label it Unknown or omit it. Do not fabricate any company, funding, vacancy, person, title, contact route, client history, placement, fee, capability or result. Do not send messages or claim outreach was sent.`;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),TIMEOUT);
 try{
  const configuredModel=clean(process.env.GEMINI_MODEL||'gemini-3.5-flash-lite',120).replace(/^models\//i,'').replace(/:generateContent$/i,'').trim();const normalizedModel=/^gemini-[a-z0-9.-]+$/i.test(configuredModel)?configuredModel:'gemini-3.5-flash-lite';const model=/^gemini-2\.5-(?:flash|flash-lite)$/i.test(normalizedModel)?'gemini-3.5-flash-lite':normalizedModel;
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],tools:[{google_search:{}}],generationConfig:{temperature:0.15,maxOutputTokens:8500}}),signal:controller.signal});
  const raw=await response.text();let payload;try{payload=JSON.parse(raw)}catch{throw new Error('Gemini returned an invalid response (HTTP '+response.status+')')}
  if(!response.ok){
   const googleError=payload.error||{},detail=clean(googleError.message||'Gemini research request failed (HTTP '+response.status+')',1800),errorDetails=Array.isArray(googleError.details)?googleError.details:[];
   console.error('TalentGrid Gemini request failed:',{status:response.status,model,message:detail,details:errorDetails});
   if(response.status===429){
    const hasFreeTierQuota=detail.toLowerCase().includes('free_tier')||JSON.stringify(errorDetails).toLowerCase().includes('free_tier');
    const isGemini3Plus=/^gemini-(?:3|4)\\./i.test(model)||/^gemini-(?:3|4)-/i.test(model);
    const groundingMessage=isGemini3Plus?'Google Search grounding for Gemini 3+ is not available on the Gemini API Free Tier. This research endpoint requires Google Search grounding. Upgrade this AI Studio project to a Paid Tier, then retry. If the project is already Paid, inspect the full quota details in AI Studio Rate Limits and Billing.':'Gemini rejected the request with HTTP 429 (RESOURCE_EXHAUSTED). Check the exact quota metric, model limit, project tier, billing/spend cap and grounding limits in AI Studio.';
    return res.status(429).json({code:hasFreeTierQuota?'GEMINI_FREE_TIER_QUOTA_EXHAUSTED':'GEMINI_RESOURCE_EXHAUSTED',error:groundingMessage,model,googleMessage:detail,quotaDetails:errorDetails});
   }
   throw new Error(detail+' [model: '+model+']')
  }
  const candidate=payload.candidates?.[0],modelText=(candidate?.content?.parts||[]).map(p=>p.text||'').join('\\n');if(!modelText)throw new Error('Gemini returned no research content');
   const data=parseJson(modelText),chunks=candidate?.groundingMetadata?.groundingChunks||[],grounding=chunks.map(c=>c.web?{title:clean(c.web.title,180),url:clean(c.web.uri,800)}:null).filter(x=>x?.url&&isHttpsUrl(x.url));
   const safePeople=(Array.isArray(data.potentialPeople)?data.potentialPeople:[]).slice(0,8).map(p=>({name:clean(p.name,120),designation:clean(p.designation,140),companyAssociation:clean(p.companyAssociation,140),relevance:clean(p.relevance,220),reason:clean(p.reason,320),sourceUrl:clean(p.sourceUrl,800),checkedDate:clean(p.checkedDate,30),confidence:['high','medium','low'].includes(p.confidence)?p.confidence:'low'})).filter(p=>p.name&&p.designation&&isHttpsUrl(p.sourceUrl));
   const evidence=(Array.isArray(data.staffingDemandEvidence)?data.staffingDemandEvidence:[]).slice(0,12).map(x=>({signal:clean(x.signal,160),detail:clean(x.detail,400),date:clean(x.date,50),sourceTitle:clean(x.sourceTitle,180),sourceType:clean(x.sourceType,80),sourceUrl:clean(x.sourceUrl,800),evidenceLabel:['Verified','Corroborated','Inferred','Unknown','Conflicting'].includes(x.evidenceLabel)?x.evidenceLabel:'Unknown'})).filter(x=>x.signal&&isHttpsUrl(x.sourceUrl));
  const rawScores=Array.isArray(data.scoreBreakdown)?data.scoreBreakdown:[],scoreBreakdown=SCORE_FACTORS.map(f=>{const x=rawScores.find(y=>String(y.factor||'').toLowerCase()===f.label.toLowerCase())||{};return{factor:f.label,points:points(x.points,f.max),maxPoints:f.max,reason:clean(x.reason,260),evidenceLabel:clean(x.evidenceLabel,40)||'Unknown'}}),score=scoreBreakdown.reduce((n,x)=>n+x.points,0),tier=score>=80?'A':score>=65?'B':'C';
  const draft=data.outreachDraft&&typeof data.outreachDraft==='object'?data.outreachDraft:{};
   const outreachDraft={readyForHumanReview:!!draft.readyForHumanReview&&!!clean(draft.personalisationFact,300)&&!!clean(draft.contactName,120)&&!!clean(draft.contactTitle,140)&&isHttpsUrl(clean(draft.contactSourceUrl,800))&&!((Array.isArray(draft.blockers)?draft.blockers:[]).length),subject:clean(draft.subject,180),body:clean(draft.body,1400),personalisationFact:clean(draft.personalisationFact,300),inference:clean(draft.inference,300),contactName:clean(draft.contactName,120),contactTitle:clean(draft.contactTitle,140),contactSourceUrl:clean(draft.contactSourceUrl,800),blockers:(Array.isArray(draft.blockers)?draft.blockers:[]).slice(0,8).map(x=>clean(x,220))};
  return res.status(200).json({company,officialWebsite:clean(data.officialWebsite,500),headquarters:clean(data.headquarters,160),indiaLocations:(Array.isArray(data.indiaLocations)?data.indiaLocations:[]).slice(0,12).map(x=>clean(x,100)),sector:clean(data.sector,140),productSummary:clean(data.productSummary,500),foundedYear:clean(data.foundedYear,20),incorporationDate:clean(data.incorporationDate,40),vintageBasis:clean(data.vintageBasis,160),backing:data.backing||{type:'Unknown'},employeeEstimate:data.employeeEstimate||{range:'Unknown'},opportunitySummary:clean(data.opportunitySummary,1400),hiringSignals:(Array.isArray(data.hiringSignals)?data.hiringSignals:[]).slice(0,15).map(x=>({signal:clean(x.signal,180),role:clean(x.role,140),location:clean(x.location,100),status:['current','stale','unclear'].includes(x.status)?x.status:'unclear',publicationDate:clean(x.publicationDate,40),checkedDate:clean(x.checkedDate,40),sourceTitle:clean(x.sourceTitle,180),sourceUrl:clean(x.sourceUrl,800),evidenceLabel:clean(x.evidenceLabel,40)})).filter(x=>x.signal&&isHttpsUrl(x.sourceUrl)),staffingDemandEvidence:evidence,potentialRoles:(Array.isArray(data.potentialRoles)?data.potentialRoles:[]).slice(0,10).map(x=>({role:clean(x.role,140),location:clean(x.location,100),reason:clean(x.reason,260),capabilityStatus:x.capabilityStatus==='confirmed'?'confirmed':'unconfirmed'})).filter(x=>x.role),potentialPeople:safePeople,score,scoreBreakdown,tier,riskFlags:(Array.isArray(data.riskFlags)?data.riskFlags:[]).slice(0,10).map(x=>clean(x,240)),unknowns:(Array.isArray(data.unknowns)?data.unknowns:[]).slice(0,12).map(x=>clean(x,240)),conflicts:(Array.isArray(data.conflicts)?data.conflicts:[]).slice(0,8).map(x=>clean(x,240)),outreachDraft,recommendedNextStep:clean(data.recommendedNextStep,500),researchAsOf:clean(data.researchAsOf,30),groundingSources:grounding,fetchedAt:new Date().toISOString()});
 }catch(e){const message=e.name==='AbortError'?'Research timed out. Try again later.':clean(e.message||'Research failed',260);return res.status(502).json({error:message})}finally{clearTimeout(timer)}
};
