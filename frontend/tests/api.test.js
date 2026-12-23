import test from "node:test";
import assert from "node:assert/strict";
import {createClient, ApiError} from "../src/api/client.js";
import {buildQuery, isReady, percent, tone} from "../src/utils/format.js";

function stub(response={ok:true}, options={}){
  const calls=[];
  const client=createClient({baseUrl:"http://test",getToken:()=>"test-jwt",onUnauthorized:()=>{},fetcher:async(url,options)=>{calls.push({url,...options});return new Response(JSON.stringify(response),{status:200,headers:{"Content-Type":"application/json"}})},...options});
  return {client,calls};
}
test("Google challenge and login are public, use credential only",async()=>{
  const {client,calls}=stub();
  await client.auth.challenge();await client.auth.google("example-credential");
  assert.equal(calls[0].url,"http://test/api/auth/google/challenge");
  assert.equal(calls[0].headers.Authorization,undefined);
  assert.deepEqual(JSON.parse(calls[1].body),{credential:"example-credential"});
  assert.equal(calls[1].headers.Authorization,undefined);
});
test("session restoration and user requests attach bearer token",async()=>{
  const {client,calls}=stub();await client.auth.me();await client.documents.list();
  assert.equal(calls[0].headers.Authorization,"Bearer test-jwt");
  assert.equal(calls[1].url,"http://test/api/documents");
});
test("document upload uses multipart file, not JSON",async()=>{
  const {client,calls}=stub();await client.documents.upload(new File(["%PDF"],"example.pdf",{type:"application/pdf"}));
  assert.equal(calls[0].url,"http://test/api/documents/upload");assert.equal(calls[0].body.get("file").name,"example.pdf");
  assert.equal(calls[0].headers["Content-Type"],undefined);
});
test("document actions align with API routes",async()=>{
  const {client,calls}=stub();await client.documents.retry("a/b");await client.documents.verify("d1");await client.documents.download("d1");await client.documents.remove("d1");
  assert.deepEqual(calls.map(c=>[c.method,c.url.replace("http://test","")]),[["POST","/api/documents/a%2Fb/retry"],["POST","/api/documents/d1/verify-integrity"],["GET","/api/documents/d1/download"],["DELETE","/api/documents/d1"]]);
});
test("document query deduplicates IDs, keeps chat id",async()=>{
  const {client,calls}=stub();await client.chat.query(buildQuery({question:" What? ",mode:"document",selectedIds:["d1","d1","d2"],chatId:"c1"}));
  assert.deepEqual(JSON.parse(calls[0].body),{question:"What?",mode:"document",document_ids:["d1","d2"],chat_id:"c1"});
  assert.equal(calls[0].url,"http://test/api/chat/query");
});
test("general query sends no document IDs",()=>assert.deepEqual(buildQuery({question:"Hello",mode:"general",selectedIds:["d1"]}),{question:"Hello",mode:"general",document_ids:[]}));
test("empty, oversized questions and invalid document selection rejected",()=>{
  assert.throws(()=>buildQuery({question:" ",mode:"general"}));
  assert.throws(()=>buildQuery({question:"x".repeat(8001),mode:"general"}));
  assert.throws(()=>buildQuery({question:"x",mode:"document",selectedIds:[]}));
  assert.throws(()=>buildQuery({question:"x",mode:"document",selectedIds:Array.from({length:101},(_,i)=>String(i))}));
});
test("only ready, intact documents are eligible",()=>{
 assert.equal(isReady({status:"ready",verification_status:"pending"}),true);
 assert.equal(isReady({status:"processing"}),false);
 assert.equal(isReady({status:"ready",verification_status:"integrity_failed"}),false);
});
test("tasks and host endpoints match backend",async()=>{
 const {client,calls}=stub();await client.tasks.update("t1","completed");await client.tasks.retryEmail("t1");await client.host.overview();await client.health.services();
 assert.deepEqual(JSON.parse(calls[0].body),{status:"completed"});
 assert.deepEqual(calls.map(c=>[c.method,c.url.replace("http://test","")]),[["PATCH","/api/tasks/t1"],["POST","/api/tasks/t1/retry-email"],["GET","/api/host/overview"],["GET","/api/health/services"]]);
});
test("401 triggers logout; FastAPI detail shown",async()=>{
 let count=0;const client=createClient({getToken:()=>"token",onUnauthorized:()=>count++,fetcher:async()=>new Response(JSON.stringify({detail:"Expired"}),{status:401})});
 await assert.rejects(client.auth.me(),e=>e instanceof ApiError&&e.status===401&&e.message==="Expired");
 assert.equal(count,1);
});
test("network failures produce helpful message",async()=>{
 const client=createClient({getToken:()=>"token",fetcher:async()=>{throw new TypeError("Failed to fetch")}});
 await assert.rejects(client.documents.list(),/Cannot reach the backend/);
});
test("zero and invalid scores bounded and unknown states neutral",()=>{
 assert.equal(percent(0),0);assert.equal(percent(1.2),100);assert.equal(percent(NaN),0);assert.equal(tone("unverified"),"amber");assert.equal(tone("not_applicable"),"neutral");
});
