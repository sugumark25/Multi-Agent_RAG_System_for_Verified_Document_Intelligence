// Mock backend & GIS only for isolated frontend smoke testing. No runtime demo data.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const fs=require("node:fs");
const path=require("node:path");
const BASE="http://localhost:5173";
const now="2026-12-22T12:00:00Z";
const user={id:"u1",full_name:"Sugumar K",email:"test@example.com",role:"user",is_verified:true};
const document=(id,filename)=>({id,filename,status:"ready",verification_status:"pending",num_chunks:12,num_pages:8,created_at:now});
const summary={total_documents:2,total_questions:3,avg_response_time_ms:1242,avg_confidence:.82,verification_success_rate:.67,agent_success_rates:{"Query Rewriter":1,Retriever:1,Research:1,Verification:.67,Correction:1,Citation:.67},recent_verifications:[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 const server=spawn(process.execPath,[path.join(__dirname,"../node_modules/vite/bin/vite.js"),"--host","127.0.0.1","--strictPort"],{cwd:path.join(__dirname,".."),env:{...process.env,VITE_GOOGLE_CLIENT_ID:"test-client.apps.googleusercontent.com",VITE_API_URL:"http://localhost:8000"},stdio:"inherit"});
 let browser;
 try{
   for(let i=0;i<60;i++){try {if((await fetch(BASE)).ok)break;}catch{}if(i===59)throw new Error("Vite startup timed out");await sleep(300)}
   browser=await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
   let docs=[document("d1","Annual report.pdf"),document("d2","Research paper.pdf")],chats=[],messages=[],tasks=[{id:"t1",title:"Review citations",description:"Review source references",assigned_to_name:"Sugumar K",assigned_by_name:"Host",assigned_by_id:"h1",assigned_to_id:"u1",priority:"medium",status:"pending",due_date:now,email_status:"failed",created_at:now}],role="user";
   const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
   const page=await ctx.newPage(); const errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await ctx.route("https://accounts.google.com/gsi/client",r=>r.fulfill({contentType:"application/javascript",body:`window.google={accounts:{id:{initialize:o=>window.callback=o.callback,renderButton:(el)=>{const b=document.createElement("button");b.textContent="Test Google Sign-In";b.className="button primary full";b.onclick=()=>window.callback({credential:"mock-google-id-token-for-test"});el.append(b)},disableAutoSelect:()=>{}}}}`}));
   const apiCalls=[]; const cors={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"};
   await ctx.route("http://localhost:8000/api/**",async r=>{
     const req=r.request(),p=new URL(req.url()).pathname,m=req.method();
     if(m==="OPTIONS")return r.fulfill({status:204,headers:cors});
     apiCalls.push([m,p]); const json=(data,status=200)=>r.fulfill({status,headers:cors,contentType:"application/json",body:JSON.stringify(data)});
     if(p==="/api/health")return json({status:"running"});
     if(p==="/api/auth/google/challenge")return json({nonce:"test-nonce",expires_in:300});
     if(p==="/api/auth/google"){assert.equal(req.postDataJSON().credential,"mock-google-id-token-for-test");return json({access_token:"mock-token",token_type:"bearer",user:{...user,role}})}
     if(req.headers().authorization!=="Bearer mock-token")return json({detail:"Unauthenticated"},401);
     if(p==="/api/auth/me")return json({...user,role});
     if(p==="/api/analytics/summary")return json({...summary,total_documents:docs.length});
     if(p==="/api/documents"&&m==="GET")return json(docs);
     if(p==="/api/documents/upload"){assert.ok(req.headers()["content-type"].includes("multipart/form-data"));const d=document("d3","New upload.pdf");docs.push(d);return json(d,202)}
     if(p.endsWith("/verify-integrity")){const d=docs.find(d=>p.includes("/"+d.id+"/"));d.verification_status="integrity_verified";return json(d)}
     if(p.endsWith("/download"))return r.fulfill({status:200,headers:cors,contentType:"application/pdf",body:"%PDF-1.4"});
     if(p.startsWith("/api/documents/")&&m==="DELETE"){docs=docs.filter(d=>p!=="/api/documents/"+d.id);return json({message:"deleted"})}
     if(p==="/api/chat"&&m==="GET")return json(chats);
     if(p==="/api/chat/query"){
       const q=req.postDataJSON();const general=q.mode==="general";assert.ok(q.question);assert.deepEqual(q.document_ids,general?[]:["d1","d2"]);
       if(!chats.length)chats=[{id:"c1",title:q.question,created_at:now}];
       const id="a"+(messages.length+1);
       const trace=general?[{agent:"General Chat",status:"pass",latency_ms:120,detail:"No document verification"}]:["Query Rewriter","Retriever","Research","Verification","Correction","Verification","Citation"].map((agent,i)=>({agent,status:i===3?"fail":"pass",latency_ms:100+i*20,detail:"Test trace"}));
       const answer=general?"General answer.":"**The report** describes evidence-based retrieval [S1].";
       const data={chat_id:"c1",message_id:id,answer,rewritten_query:q.question,citations:general?[]:[{source:"S1",document_id:"d1",filename:"Annual report.pdf",page:2,chunk_text:"Evidence-based retrieval uses the source text.",score:.7,verification_status:"verified"}],confidence:general?0:.92,verification_status:general?"not_applicable":"verified",verified_claims:general?0:1,unsupported_claims:0,agent_trace:trace};
       messages.push({id:"q"+id,role:"user",content:q.question,created_at:now},{...data,id,role:"assistant",content:answer,created_at:now});
       await sleep(400);return json(data);
     }
     if(p==="/api/chat/c1/messages")return json(messages);
     if(p==="/api/tasks"&&m==="GET")return json(tasks);
     if(p==="/api/tasks"&&m==="POST"){assert.equal(role,"host");const t={...tasks[0],...req.postDataJSON(),id:"t2",status:"pending"};tasks.push(t);return json(t,201)}
     if(p==="/api/tasks/t1"&&m==="PATCH"){tasks[0].status=req.postDataJSON().status;return json(tasks[0])}
     if(p==="/api/tasks/t1/retry-email"){tasks[0].email_status="sent";return json(tasks[0])}
     if(p==="/api/tasks/t2"&&m==="DELETE"){tasks=tasks.filter(t=>t.id!=="t2");return json({message:"deleted"})}
     if(p==="/api/host/overview"&&role==="host")return json({...summary,verified_users:2,failed_documents:0,failed_queries:0,pending_tasks:1});
     if(p==="/api/health/services"&&role==="host")return json({database:"available",qdrant:"available",redis:"disabled",groq:"configured_not_tested",google_auth:"configured_not_tested",smtp:"not_configured"});
     return json({detail:"Unexpected route: "+m+" "+p},404);
   });
   const click=async(text)=>page.getByRole("link",{name:text,exact:true}).click();
   await page.goto(BASE+"/login");await page.getByRole("button",{name:"Test Google Sign-In"}).click();
   await page.getByRole("heading",{name:"Welcome, Sugumar."}).waitFor();
   await page.getByText("Agent reliability",{exact:true}).waitFor();
   await page.locator(".recharts-bar-rectangle path").first().waitFor();
   await page.locator(".recharts-pie-sector path").first().waitFor();
   await sleep(850);
   assert.equal(await page.getByRole("link",{name:"System overview"}).count(),0);
   if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"dashboard.png")})}
   await click("AI Chat");await page.getByRole("heading",{name:"What would you like to explore?"}).waitFor();
   await page.getByRole("textbox",{name:"Your question"}).fill("Summarize my documents");
   await page.getByRole("button",{name:"Send question"}).click();
   await page.getByText("The report",{exact:true}).waitFor();
   await page.getByText("Source citations",{exact:true}).waitFor();
   await page.locator(".citation-card").getByText("Annual report.pdf").waitFor();
   assert.ok((await page.locator(".pipeline-graph").innerText()).includes("2 runs"));
   if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"chat.png")});
   await page.getByRole("button",{name:"General",exact:true}).click();await page.getByRole("textbox",{name:"Your question"}).fill("Hello");await page.getByRole("button",{name:"Send question"}).click();
   await page.getByText("General answer.",{exact:true}).waitFor();await page.getByText("General chat is not checked against your documents.").waitFor();
   await click("Documents");await page.getByRole("button",{name:"Verify integrity Annual report.pdf"}).click();await page.getByText("Integrity Verified",{exact:true}).waitFor();
   await page.locator('input[type=file]').setInputFiles({name:"New upload.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4 test")});
   await page.getByText("New upload.pdf",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Delete New upload.pdf"}).click();await page.getByRole("dialog").getByRole("button",{name:"Delete",exact:true}).click();await page.getByText("Document deleted.").waitFor();
   await click("Tasks");assert.equal(await page.getByRole("button",{name:"Assign task",exact:true}).count(),0);
   await page.getByRole("combobox",{name:"Status for Review citations"}).selectOption("completed");await page.getByText("Task status updated.").waitFor();
   await page.goto(BASE+"/host");await page.getByRole("heading",{name:"Welcome, Sugumar."}).waitFor();
   role="host";await page.reload();await page.getByRole("link",{name:"System overview"}).click();await page.getByRole("heading",{name:"System overview"}).waitFor();await page.getByText("Backend services").waitFor();
   await click("Tasks");await page.getByRole("button",{name:"Assign task",exact:true}).click();await page.getByLabel("Task title").fill("New task");await page.getByLabel("Assignee email").fill("test@example.com");await page.getByRole("dialog").getByRole("button",{name:"Assign task",exact:true}).click();await page.getByRole("heading",{name:"New task",exact:true}).waitFor();
   await page.getByRole("button",{name:"Retry notification"}).first().click();await page.getByText("Notification retry completed.").waitFor();
   await page.setViewportSize({width:390,height:844});await page.getByRole("button",{name:"Open menu"}).click();await click("Overview");await page.getByRole("heading",{name:"Welcome, Sugumar."}).waitFor();
   await sleep(850);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,"Mobile layout overflows");
   if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,"mobile.png")});
   await page.getByRole("button",{name:"Open menu"}).click();await click("AI Chat");await page.getByRole("button",{name:"Show conversations"}).click();await page.getByRole("button",{name:"Summarize my documents",exact:true}).click();await page.getByText("General answer.",{exact:true}).waitFor();await page.getByRole("button",{name:"Show evidence"}).click();await page.getByText("Evidence & trace").waitFor();
   assert.deepEqual(errors,[]);console.log("Browser smoke passed: Google mock login, user/host navigation, document/general chat, citations and correction trace, PDF upload/integrity/delete, tasks, and mobile.");
 }finally{if(browser)await browser.close();server.kill()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
