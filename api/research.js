const MAX_JOBS = 15;
const TIMEOUT = 25000;
function clean(v, max = 500) {
  return String(v ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, " ").trim().slice(0, max);
}
function originAllowed(req) {
  const configured = String(process.env.ALLOWED_ORIGIN || "https://talentgrid-five.vercel.app").replace(/\/+$/, "");
  const origin = String(req.headers?.origin || "").replace(/\/+$/, "");
  if (!origin) return false;
  if (origin === configured) return true;
  try {
    const u = new URL(origin), host = u.hostname.toLowerCase();
    return u.protocol === "https:" && u.origin === origin &&
      (host === "talentgrid-at-s-prototypes.vercel.app" ||
       (host.startsWith("talentgrid-") && host.endsWith("-at-s-prototypes.vercel.app")));
  } catch { return false; }
}
function parseJson(text) {
  let raw = String(text || "").trim();
  if (!raw) throw new Error("Research model returned an empty response");
  raw = raw.replace(/^\uFEFF/, "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a JSON object");
    return value;
  } catch (firstError) {
    // Recover only a complete JSON object. Never silently accept a truncated payload.
    const start = raw.indexOf("{");
    if (start >= 0) {
      let depth = 0, quoted = false, escaped = false;
      for (let i = start; i < raw.length; i++) {
        const ch = raw[i];
        if (quoted) {
          if (escaped) escaped = false;
          else if (ch === "\\\\") escaped = true;
          else if (ch === '"') quoted = false;
          continue;
        }
        if (ch === '"') quoted = true;
        else if (ch === "{") depth++;
        else if (ch === "}" && --depth === 0) {
          const candidate = JSON.parse(raw.slice(start, i + 1));
          if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) break;
          return candidate;
        }
      }
    }
    throw new Error("Research model returned invalid or truncated JSON");
  }
}
function validateResearchPayload(data) {
  const requiredArrays = ["hiringSignals", "staffingDemandEvidence", "potentialRoles", "potentialPeople", "scoreBreakdown", "riskFlags", "unknowns", "conflicts"];
  const missing = requiredArrays.filter(key => !Array.isArray(data[key]));
  if (missing.length) throw new Error("Research model response is missing required sections: " + missing.join(", "));
  if (!data.outreachDraft || typeof data.outreachDraft !== "object" || Array.isArray(data.outreachDraft)) {
    throw new Error("Research model response is missing the outreachDraft object");
  }
  if (data.scoreBreakdown.length > 20 || data.hiringSignals.length > 100 || data.potentialPeople.length > 50) {
    throw new Error("Research model response exceeded section limits");
  }
  return data;
}
function isHttpsUrl(v) {
  try { return new URL(String(v || "")).protocol === "https:"; } catch { return false; }
}
function points(v, max) { return Math.max(0, Math.min(max, Number(v) || 0)); }
const SCORE_FACTORS = [
  { label: "Current relevant technical hiring", max: 30 },
  { label: "Recent funding, expansion or product-growth signal", max: 20 },
  { label: "Fit with confirmed YouHired capabilities", max: 20 },
  { label: "Credible ability-to-pay evidence", max: 15 },
  { label: "Relevant decision-maker identified", max: 10 },
  { label: "Specific verifiable personalisation angle", max: 5 }
];
async function requestJson(url, options, signal, label) {
  const response = await fetch(url, { ...options, signal });
  const raw = await response.text();
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error(label + " returned invalid JSON (HTTP " + response.status + ")"); }
  if (!response.ok) {
    const cloudflareErrors = Array.isArray(data?.errors) ? data.errors
      .map(x => [x?.code, x?.message].filter(Boolean).join(": "))
      .filter(Boolean).join("; ") : "";
    const detail = cloudflareErrors || data?.error?.message || data?.detail || data?.message ||
      label + " failed (HTTP " + response.status + ")";
    throw new Error(label + " failed (HTTP " + response.status + "): " + clean(detail, 700));
  }
  return data;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, private, max-age=0");
  if (!originAllowed(req)) return res.status(403).json({ error: "Origin not allowed" });
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const tavilyKey = process.env.TAVILY_API_KEY;
  const model = clean(process.env.CLOUDFLARE_MODEL || "@cf/openai/gpt-oss-20b", 160);
  if (!accountId || accountId.startsWith("REPLACE_WITH_") || !apiToken || apiToken.startsWith("REPLACE_WITH_")) {
    return res.status(503).json({ error: "Cloudflare Workers AI is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Vercel." });
  }
  if (!tavilyKey || tavilyKey.startsWith("REPLACE_WITH_")) {
    return res.status(503).json({ error: "Grounded research is not configured. Add TAVILY_API_KEY in Vercel." });
  }

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!body || typeof body !== "object" || Array.isArray(body)) body = {};
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 24000) return res.status(413).json({ error: "Research request is too large" });
  const company = clean(body.company, 160);
  const jobs = (Array.isArray(body.jobs) ? body.jobs : []).slice(0, MAX_JOBS).map(j => ({
    title: clean(j.title, 160), location: clean(j.location, 100), department: clean(j.department, 80),
    postedAt: clean(j.postedAt, 40), url: clean(j.url, 500)
  })).filter(j => j.title);
  if (!company) return res.status(400).json({ error: "Company is required" });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const queries = [
      company + " India company official website products founders leadership",
      company + " India hiring careers jobs funding expansion news"
    ];
    const searches = await Promise.all(queries.map(query => requestJson("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: tavilyKey, query, search_depth: "advanced", max_results: 8, include_answer: false, include_raw_content: false })
    }, controller.signal, "Tavily search")));
    const sources = searches.flatMap((s, i) => (Array.isArray(s.results) ? s.results : []).map(x => ({
      query: queries[i], title: clean(x.title, 180), url: clean(x.url, 800),
      content: clean(x.content, 1800), publishedDate: clean(x.published_date, 40)
    }))).filter(x => isHttpsUrl(x.url));
    if (!sources.length) throw new Error("Web search returned no usable sources. Research was not generated.");

    const prompt = [
      "You are YouHired's India startup account intelligence and technical staffing prospecting analyst inside TalentGrid.",
      "Use ONLY supplied web search evidence and supplied job signals. Search excerpts are leads, not definitive proof. Cite direct supplied source URLs for every material claim. If evidence is insufficient, use Unknown. Never fabricate people, titles, hiring, funding, contact details, clients, placements, fees or capabilities.",
      "YouHired is a recruitment and technical talent-sourcing partner that can identify relevant technical candidates, review suitability, prepare shortlists and support recruitment coordination. Candidates are hired directly by the client. Do not imply staff augmentation, payroll, guaranteed hiring or automated technical assessment.",
      "ICP: India; primary company vintage 2023–2026, secondary 2021–2022 only with recent funding, expansion or active hiring. Priority: AI/ML, SaaS, enterprise software, developer tools, cloud/DevOps, cybersecurity, fintech, data engineering and selected deep-tech. Funding alone does not prove hiring budget or willingness to outsource.",
      "Score out of 100: current relevant technical hiring 0–30; recent funding/expansion/product growth 0–20; fit with confirmed YouHired capabilities 0–20; credible ability to pay 0–15; relevant decision-maker identified 0–10; specific verifiable personalisation 0–5. Give a reason and evidence label for each. Tiers A >=80, B 65–79, C <65. Do not inflate scores.",
      "Known job signals: " + JSON.stringify(jobs),
      "Web search evidence: " + JSON.stringify(sources),
      "Return ONLY valid JSON with this shape:",
      JSON.stringify({
        company:"", officialWebsite:"", headquarters:"", indiaLocations:[], sector:"", productSummary:"",
        foundedYear:"", incorporationDate:"", vintageBasis:"",
        backing:{type:"Unknown",investorOrProgramme:"",amount:"",date:"",evidenceLabel:"Unknown"},
        employeeEstimate:{range:"Unknown",sourceUrl:"",evidenceLabel:"Unknown"},
        opportunitySummary:"",
        hiringSignals:[{signal:"",role:"",location:"",status:"current|stale|unclear",publicationDate:"",checkedDate:"",sourceTitle:"",sourceUrl:"",evidenceLabel:"Verified|Corroborated|Inferred|Unknown|Conflicting"}],
        staffingDemandEvidence:[{signal:"",detail:"",date:"",sourceTitle:"",sourceType:"",sourceUrl:"",evidenceLabel:"Verified|Corroborated|Inferred|Unknown|Conflicting"}],
        potentialRoles:[{role:"",location:"",reason:"",capabilityStatus:"confirmed|unconfirmed"}],
        potentialPeople:[{name:"",designation:"",companyAssociation:"",relevance:"",reason:"",sourceUrl:"",checkedDate:"",confidence:"high|medium|low"}],
        scoreBreakdown:SCORE_FACTORS.map(f=>({factor:f.label,points:0,reason:"",evidenceLabel:"Unknown"})),
        riskFlags:[], unknowns:[], conflicts:[],
        outreachDraft:{readyForHumanReview:false,subject:"",body:"",personalisationFact:"",inference:"",contactName:"",contactTitle:"",contactSourceUrl:"",blockers:[]},
        recommendedNextStep:"", researchAsOf:""
      }),
      "Every sourceUrl must be one of the supplied URLs. Do not send messages."
    ].join("\n\n");

    // Cloudflare's REST route uses the model ID as a path segment containing slashes
    // (for example @cf/openai/gpt-oss-20b). Do not encode the slashes as %2F.
    if (!/^@cf\/[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(model)) {
      throw new Error("Invalid CLOUDFLARE_MODEL format. Expected @cf/provider/model-name.");
    }
    const endpoint = "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(accountId) + "/ai/run/" + model;
    const cf = await requestJson(endpoint, {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiToken, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [
        { role: "system", content: "Return valid JSON only. Use only supplied search evidence." },
        { role: "user", content: prompt }
      ], max_tokens: 8000, temperature: 0.15 })
    }, controller.signal, "Cloudflare Workers AI");
    const modelText = cf?.result?.response || cf?.result?.output_text ||
      cf?.result?.choices?.[0]?.message?.content || cf?.choices?.[0]?.message?.content;
    if (!modelText) throw new Error("Cloudflare Workers AI returned no text response");
    const data = validateResearchPayload(parseJson(modelText));
    const safeSources = sources.map(s => ({ title:s.title, url:s.url, publishedDate:s.publishedDate, query:s.query }));
    const safePeople = (Array.isArray(data.potentialPeople) ? data.potentialPeople : []).slice(0, 8).map(p => ({
      name:clean(p.name,120), designation:clean(p.designation,140), companyAssociation:clean(p.companyAssociation,140),
      relevance:clean(p.relevance,220), reason:clean(p.reason,320), sourceUrl:clean(p.sourceUrl,800),
      checkedDate:clean(p.checkedDate,30), confidence:["high","medium","low"].includes(p.confidence) ? p.confidence : "low"
    })).filter(p => p.name && p.designation && safeSources.some(s => s.url === p.sourceUrl));
    const evidence = (Array.isArray(data.staffingDemandEvidence) ? data.staffingDemandEvidence : []).slice(0, 12).map(x => ({
      signal:clean(x.signal,160), detail:clean(x.detail,400), date:clean(x.date,50), sourceTitle:clean(x.sourceTitle,180),
      sourceType:clean(x.sourceType,80), sourceUrl:clean(x.sourceUrl,800),
      evidenceLabel:["Verified","Corroborated","Inferred","Unknown","Conflicting"].includes(x.evidenceLabel) ? x.evidenceLabel : "Unknown"
    })).filter(x => x.signal && safeSources.some(s => s.url === x.sourceUrl));
    const rawScores = Array.isArray(data.scoreBreakdown) ? data.scoreBreakdown : [];
    const scoreBreakdown = SCORE_FACTORS.map(f => {
      const x = rawScores.find(y => String(y.factor || "").toLowerCase() === f.label.toLowerCase()) || {};
      return { factor:f.label, points:points(x.points,f.max), maxPoints:f.max, reason:clean(x.reason,260), evidenceLabel:clean(x.evidenceLabel,40) || "Unknown" };
    });
    const score = scoreBreakdown.reduce((n,x) => n + x.points, 0);
    const tier = score >= 80 ? "A" : score >= 65 ? "B" : "C";
    const draft = data.outreachDraft && typeof data.outreachDraft === "object" ? data.outreachDraft : {};
    const outreachDraft = {
      readyForHumanReview:!!draft.readyForHumanReview && !!clean(draft.personalisationFact,300) &&
        !!clean(draft.contactName,120) && !!clean(draft.contactTitle,140) &&
        safeSources.some(s => s.url === draft.contactSourceUrl) && !(Array.isArray(draft.blockers) && draft.blockers.length),
      subject:clean(draft.subject,180), body:clean(draft.body,1400), personalisationFact:clean(draft.personalisationFact,300),
      inference:clean(draft.inference,300), contactName:clean(draft.contactName,120), contactTitle:clean(draft.contactTitle,140),
      contactSourceUrl:clean(draft.contactSourceUrl,800), blockers:(Array.isArray(draft.blockers) ? draft.blockers : []).slice(0,8).map(x => clean(x,220))
    };
    return res.status(200).json({
      company, officialWebsite:clean(data.officialWebsite,500), headquarters:clean(data.headquarters,160),
      indiaLocations:(Array.isArray(data.indiaLocations) ? data.indiaLocations : []).slice(0,12).map(x => clean(x,100)),
      sector:clean(data.sector,140), productSummary:clean(data.productSummary,500), foundedYear:clean(data.foundedYear,20),
      incorporationDate:clean(data.incorporationDate,40), vintageBasis:clean(data.vintageBasis,160),
      backing:data.backing || {type:"Unknown"}, employeeEstimate:data.employeeEstimate || {range:"Unknown"},
      opportunitySummary:clean(data.opportunitySummary,1400),
      hiringSignals:(Array.isArray(data.hiringSignals) ? data.hiringSignals : []).slice(0,15).map(x => ({
        signal:clean(x.signal,180), role:clean(x.role,140), location:clean(x.location,100),
        status:["current","stale","unclear"].includes(x.status) ? x.status : "unclear",
        publicationDate:clean(x.publicationDate,40), checkedDate:clean(x.checkedDate,40), sourceTitle:clean(x.sourceTitle,180),
        sourceUrl:safeSources.some(s => s.url === x.sourceUrl) ? x.sourceUrl : "", evidenceLabel:clean(x.evidenceLabel,40)
      })).filter(x => x.signal && isHttpsUrl(x.sourceUrl)),
      staffingDemandEvidence:evidence,
      potentialRoles:(Array.isArray(data.potentialRoles) ? data.potentialRoles : []).slice(0,10).map(x => ({
        role:clean(x.role,140), location:clean(x.location,100), reason:clean(x.reason,260),
        capabilityStatus:x.capabilityStatus === "confirmed" ? "confirmed" : "unconfirmed"
      })).filter(x => x.role),
      potentialPeople:safePeople, score, scoreBreakdown, tier,
      riskFlags:(Array.isArray(data.riskFlags) ? data.riskFlags : []).slice(0,10).map(x => clean(x,240)),
      unknowns:(Array.isArray(data.unknowns) ? data.unknowns : []).slice(0,12).map(x => clean(x,240)),
      conflicts:(Array.isArray(data.conflicts) ? data.conflicts : []).slice(0,8).map(x => clean(x,240)),
      outreachDraft, recommendedNextStep:clean(data.recommendedNextStep,500), researchAsOf:clean(data.researchAsOf,30),
      groundingSources:safeSources, fetchedAt:new Date().toISOString()
    });
  } catch (e) {
    const message = e.name === "AbortError" ? "Research timed out. Try again later." : clean(e.message || "Research failed",500);
    return res.status(e.name === "AbortError" ? 504 : 502).json({ error:message });
  } finally { clearTimeout(timer); }
};
