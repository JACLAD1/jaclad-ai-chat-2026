type SupportEnv = {
  DB: D1Database;
  SUPPORT_ADMIN_KEY?: string;
};

export async function supportDashboard(
  request: Request,
  env: SupportEnv
): Promise<Response> {
  const url = new URL(request.url);

  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  };

  const reply = (data: unknown, status = 200) =>
    Response.json(data, { status, headers });

  if (
    url.pathname === "/support-dashboard" &&
    request.method === "GET"
  ) {
    return new Response(dashboardHTML, {
      headers: {
        ...headers,
        "Content-Type": "text/html; charset=utf-8"
      }
    });
  }

  if (
    url.pathname !== "/api/support-admin" ||
    request.method !== "POST"
  ) {
    return reply({ error: "Request unavailable" }, 404);
  }

  if (
    request.headers.get("Origin") !== url.origin ||
    request.headers.get("Content-Type") !== "application/json"
  ) {
    return reply({ error: "Access denied" }, 403);
  }

  if (!env.SUPPORT_ADMIN_KEY ||
      env.SUPPORT_ADMIN_KEY.length < 32) {
    return reply({
      error: "Administrator access is not configured."
    }, 503);
  }

  const supplied = request.headers.get("Authorization");

  if (supplied !== "Bearer " + env.SUPPORT_ADMIN_KEY) {
    return reply({
      error: "Incorrect administrator key."
    }, 403);
  }

  try {
    const data = await request.json() as {
      action?: string;
      id?: number;
      status?: string;
      search?: string;
      filter?: string;
      offset?: number;
    };

    const statuses = [
      "pending",
      "contacted",
      "resolved"
    ];

    if (data.action === "list") {
      const search = typeof data.search === "string"
        ? data.search.trim().slice(0, 100)
        : "";

      const filter = data.filter || "all";
      const offset = data.offset ?? 0;

      if (
        !Number.isSafeInteger(offset) ||
        offset < 0 ||
        (filter !== "all" && !statuses.includes(filter))
      ) {
        return reply({ error: "Invalid search." }, 400);
      }

      const digits = search.replace(/\D/g, "");

      const records = await env.DB.prepare(`
        SELECT id, customer_name, phone_number,
               request_type, details, status, created_at
        FROM customer_requests
        WHERE (? = 'all' OR status = ?)
        AND (
          ? = ''
          OR instr(lower(customer_name), lower(?)) > 0
          OR (
            ? <> ''
            AND instr(
              replace(replace(replace(replace(replace(
                phone_number, '-', ''), '.', ''),
                ' ', ''), '(', ''), ')', ''),
              ?
            ) > 0
          )
        )
        ORDER BY id DESC
        LIMIT 26 OFFSET ?
      `).bind(
        filter, filter, search, search,
        digits, digits, offset
      ).all();

      const counts = await env.DB.prepare(`
        SELECT
          COUNT(*) AS total,
          COUNT(CASE WHEN status='pending'
            THEN 1 END) AS pending,
          COUNT(CASE WHEN status='contacted'
            THEN 1 END) AS contacted,
          COUNT(CASE WHEN status='resolved'
            THEN 1 END) AS resolved
        FROM customer_requests
      `).first();

      return reply({
        rows: records.results.slice(0, 25),
        more: records.results.length > 25,
        counts
      });
    }

    if (data.action === "update") {
      const id = data.id;
      const status = data.status;

      if (
        typeof id !== "number" ||
        !Number.isSafeInteger(id) ||
        id < 1 ||
        typeof status !== "string" ||
        !statuses.includes(status)
      ) {
        return reply({ error: "Invalid update." }, 400);
      }

      const saved = await env.DB.prepare(`
        UPDATE customer_requests
        SET status = ?
        WHERE id = ?
      `).bind(status, id).run();

      if (saved.meta.changes !== 1) {
        return reply({ error: "Record not found." }, 404);
      }

      return reply({ success: true });
    }

    return reply({ error: "Invalid action." }, 400);

  } catch {
    return reply({
      error: "Unable to complete database request."
    }, 500);
  }
}

const dashboardHTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport"
 content="width=device-width, initial-scale=1">
<title>JACLAD LIVE TV Customer Service</title>
<style>
*{box-sizing:border-box}
body{
 margin:0;
 background:#091120;
 color:#f8fafc;
 font-family:Arial,sans-serif;
}
main{
 max-width:1000px;
 margin:auto;
 padding:24px 16px;
}
header{
 text-align:center;
 padding:20px 0;
}
h1{
 color:#ff941f;
 margin:10px 0;
 font-size:29px;
}
h2{font-size:20px}
small{color:#b8c5d8}
.panel{
 background:#142137;
 border:1px solid #2b405b;
 border-radius:15px;
 padding:20px;
 margin-bottom:18px;
}
input,select,button{
 font:inherit;
 padding:13px;
 border:0;
 border-radius:8px;
}
input,select{
 background:white;
 color:#111827;
 min-width:0;
}
button{
 background:#38bdf8;
 color:#071426;
 font-weight:bold;
 cursor:pointer;
}
button:hover{filter:brightness(1.1)}
button:disabled{opacity:.45;cursor:default}
#login{
 max-width:460px;
 margin:20px auto;
}
#login input,#login button{
 width:100%;
 margin-top:12px;
}
.stats{
 display:grid;
 grid-template-columns:repeat(4,1fr);
 gap:12px;
 margin-bottom:20px;
}
.stat{
 background:#142137;
 border-radius:12px;
 padding:17px;
 text-align:center;
}
.stat strong{
 display:block;
 font-size:30px;
 margin:8px 0;
}
.pending{color:#facc15}
.contacted{color:#38bdf8}
.resolved{color:#4ade80}
.tools,.actions{
 display:flex;
 gap:10px;
 flex-wrap:wrap;
 margin:12px 0;
}
.tools input{flex:1;min-width:170px}
.lock{background:#fb7185}
.green{background:#4ade80}
.yellow{background:#facc15}
.card{
 background:#142137;
 border:1px solid #2b405b;
 border-radius:14px;
 padding:20px;
 margin:15px 0;
 overflow-wrap:anywhere;
}
.card h3{margin:10px 0;font-size:22px}
.card p{line-height:1.6}
.details{
 background:#0b1629;
 border-radius:10px;
 padding:15px;
 white-space:pre-wrap;
}
#notice{
 color:#facc15;
 text-align:center;
 padding:10px;
}
[hidden]{display:none!important}
@media(max-width:600px){
 .stats{grid-template-columns:repeat(2,1fr)}
 h1{font-size:24px}
 .actions button{flex:1}
}
</style>
</head>
<body>
<main>
<header>
<h1>JACLAD LIVE TV</h1>
<h2>Customer Service Dashboard</h2>
<small>PRIVATE ADMINISTRATOR ACCESS</small>
</header>

<div id="login" class="panel">
<h2>Administrator Sign In</h2>
<label for="key">Private administrator key</label>
<input id="key" type="password"
 autocomplete="off" placeholder="Enter administrator key">
<button id="signin">Open Dashboard</button>
</div>

<div id="notice" role="status"></div>

<section id="dashboard" hidden>
<div class="stats">
<div class="stat">
Total Requests<strong id="total">0</strong>
</div>
<div class="stat pending">
Pending<strong id="pending">0</strong>
</div>
<div class="stat contacted">
Contacted<strong id="contacted">0</strong>
</div>
<div class="stat resolved">
Resolved<strong id="resolved">0</strong>
</div>
</div>

<div class="panel">
<div class="tools">
<input id="search" placeholder="Search name or phone"
 aria-label="Search name or phone">
<select id="filter" aria-label="Filter requests">
<option value="all">All Requests</option>
<option value="pending">Pending</option>
<option value="contacted">Contacted</option>
<option value="resolved">Resolved</option>
</select>
<button id="find">Search</button>
</div>
<div class="tools">
<button id="refresh">Refresh</button>
<button id="lock" class="lock">Lock Dashboard</button>
</div>
</div>

<div id="records"></div>
<div class="actions">
<button id="previous">Previous</button>
<button id="next">Next</button>
</div>
</section>

</main>
<script>
const el = id => document.getElementById(id);
let key = "";
let offset = 0;
let session = 0;
let timer;
let busy = false;

function lockDashboard(){
 session++;
 key = "";
 offset = 0;
 busy = false;
 clearTimeout(timer);
 el("key").value = "";
 el("records").replaceChildren();
 el("search").value = "";
 el("filter").value = "all";
 el("dashboard").hidden = true;
 el("login").hidden = false;
 el("notice").textContent = "Dashboard locked.";
}

function resetTimer(){
 clearTimeout(timer);
 if(key){
  timer = setTimeout(lockDashboard, 600000);
 }
}

async function api(body){
 const response = await fetch("/api/support-admin",{
  method:"POST",
  redirect:"error",
  cache:"no-store",
  headers:{
   "Content-Type":"application/json",
   "Authorization":"Bearer " + key
  },
  body:JSON.stringify(body)
 });

 const data = await response.json();

 if(!response.ok){
  throw new Error(data.error || "Request failed.");
 }

 return data;
}

function addText(parent,tag,text,style){
 const item = document.createElement(tag);
 item.textContent = text;
 if(style) item.className = style;
 parent.appendChild(item);
 return item;
}

function showRecords(data){
 const list = el("records");
 list.replaceChildren();

 for(const field of [
  "total","pending","contacted","resolved"
 ]){
  el(field).textContent = data.counts[field] || 0;
 }

 if(!data.rows.length){
  addText(list,"p","No matching customer requests.");
 }

 for(const row of data.rows){
  const card = document.createElement("article");
  card.className = "card";

  addText(card,"strong",
   "#" + row.id + " — " +
   String(row.status).toUpperCase(),row.status);

  addText(card,"h3",row.customer_name);
  addText(card,"p","Phone: " + row.phone_number);
  addText(card,"p","Request: " + row.request_type);
  addText(card,"small","Received (UTC): " + row.created_at);
  addText(card,"p",row.details,"details");

  const actions = document.createElement("div");
  actions.className = "actions";

  for(const option of [
   ["pending","Pending","yellow"],
   ["contacted","Contacted",""],
   ["resolved","Resolved","green"]
  ]){
   const button = addText(
    actions,"button",option[1],option[2]
   );
   button.disabled = row.status === option[0];
   button.onclick = () => update(row.id,option[0]);
  }

  card.appendChild(actions);
  list.appendChild(card);
 }

 el("previous").disabled = offset === 0;
 el("next").disabled = !data.more;
}

async function loadRecords(){
 if(busy || !key) return;
 busy = true;
 const current = session;
 el("notice").textContent = "Loading requests...";

 try{
  const data = await api({
   action:"list",
   search:el("search").value,
   filter:el("filter").value,
   offset
  });

  if(current !== session) return;
  showRecords(data);
  el("login").hidden = true;
  el("dashboard").hidden = false;
  el("notice").textContent = "";
  resetTimer();
 }catch(error){
  if(current !== session) return;
  lockDashboard();
  el("notice").textContent = error.message;
 }finally{
  if(current === session) busy = false;
 }
}

async function update(id,status){
 if(busy || !key) return;
 if(!confirm("Mark request #" + id + " as " + status + "?")){
  return;
 }

 const current = session;
 busy = true;

 try{
  await api({action:"update",id,status});
  if(current !== session) return;
  busy = false;
  await loadRecords();
 }catch(error){
  if(current !== session) return;
  busy = false;
  el("notice").textContent = error.message;
 }
}

function signIn(){
 if(busy) return;
 key = el("key").value.trim();
 el("key").value = "";
 if(!key){
  el("notice").textContent = "Enter your administrator key.";
  return;
 }
 offset = 0;
 loadRecords();
}

function search(){
 if(busy) return;
 offset = 0;
 loadRecords();
}

el("signin").onclick = signIn;
el("key").onkeydown = e => {
 if(e.key === "Enter") signIn();
};
el("find").onclick = search;
el("search").onkeydown = e => {
 if(e.key === "Enter") search();
};
el("filter").onchange = search;
el("refresh").onclick = loadRecords;
el("lock").onclick = lockDashboard;

el("previous").onclick = () => {
 if(busy) return;
 offset = Math.max(0,offset - 25);
 loadRecords();
};

el("next").onclick = () => {
 if(busy) return;
 offset += 25;
 loadRecords();
};

document.addEventListener("click",resetTimer);
document.addEventListener("keydown",resetTimer);
window.addEventListener("pagehide",lockDashboard);
</script>
</body>
</html>`;
