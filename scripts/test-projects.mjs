import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const data=JSON.parse(fs.readFileSync("public/projects/data/opportunities.json","utf8"));
const els=new Map();
const el=s=>{if(!els.has(s))els.set(s,{value:s==="#fit"?"0":s==="#sort"?"fit":"all",textContent:"",innerHTML:"",insertedHTML:"",style:{},dataset:{},disabled:false,addEventListener(){},insertAdjacentHTML(position,html){this.insertedHTML+=html;},querySelector:()=>null,classList:{add(){},toggle(){},remove(){},contains:()=>false}});return els.get(s);};
el("#search").value="";
const stored=new Map();
const exportCode=fs.readFileSync("public/announcement-export.js","utf8");
const code=fs.readFileSync("public/projects/project-app.js","utf8").replace(/initialize\(\);\s*$/,"");
const ctx=vm.createContext({document:{querySelector:el,querySelectorAll:()=>[]},localStorage:{getItem:key=>stored.get(key)||null,setItem:(key,value)=>stored.set(key,value)},console,Intl,Date,Set,TextEncoder,CSS:{escape:value=>String(value).replace(/"/g,'\\"')}});
vm.runInContext(exportCode,ctx);
vm.runInContext(code+"\nopportunities="+JSON.stringify(data.opportunities)+";taiwanCompanySuggestions="+JSON.stringify(data.taiwanCompanySuggestions)+";officialAttachments="+JSON.stringify(data.officialAttachments)+";",ctx);
const run=s=>vm.runInContext(s,ctx);
run("populateControls()");
assert.equal((el("#industry").insertedHTML.match(/<option value="教育技職">教育技職<\/option>/g)||[]).length,1);
assert.ok((fs.readFileSync("scripts/update-projects.mjs","utf8").match(/"教育技職"/g)||[]).length>=2);
assert.equal(run("filteredData().length"),data.opportunities.length);
el("#country").value=data.opportunities[0].country;
assert.equal(run("filteredData().length"),data.opportunities.filter(x=>x.country===el("#country").value).length);
el("#country").value="all";
el("#industry").value=data.opportunities[0].industry;
assert.equal(run("filteredData().length"),data.opportunities.filter(x=>x.industry===el("#industry").value).length);
el("#industry").value="教育技職";
assert.equal(run("filteredData().length"),data.opportunities.filter(x=>x.industry==="教育技職").length);
assert.ok(run("filteredData().length")>0);
el("#industry").value="all";
el("#search").value=data.opportunities[0].process;
assert.equal(run("filteredData().length"),1);
el("#search").value="unlikely-search-no-results";
assert.equal(run("filteredData().length"),0);
run("resetFilters()");
assert.equal(run("filteredData().length"),data.opportunities.length);
el("#deadline").value="7";
assert.equal(run("filteredData().length"),data.opportunities.filter(x=>Math.ceil((new Date(x.deadlineUtc)-Date.now())/86400000)<=7).length);
el("#deadline").value="all";
run('activeCapabilities.add("數位科技")');
assert.ok(run("filteredData().length>0 && filteredData().every(x=>x.capabilities.some(c=>['軟體授權','資料中心','電腦設備供應'].includes(c)))"));
run("activeCapabilities.clear()");
run('activeCapabilities.add("教育技職")');
assert.ok(run("filteredData().length>0 && filteredData().every(x=>x.capabilities.some(c=>['技職教育','職業訓練','教學設備','課程與師資培訓','教育設施興建','教學設備配置'].includes(c)))"));
run("activeCapabilities.clear()");
for(const item of data.opportunities){
 assert.ok(item.sourceUrl.startsWith(data.source+"/"));
 assert.ok(Array.isArray(data.taiwanCompanySuggestions[item.id]));
 assert.ok(item.qualifications.length);
 assert.ok(run("cardTemplate(opportunities.find(x=>x.id==="+JSON.stringify(item.id)+"))").includes("招標文件／附件摘要"));
}
const indexHtml=fs.readFileSync("public/projects/index.html","utf8");
assert.ok(indexHtml.includes('id="export-announcements"'));
assert.ok(indexHtml.indexOf("announcement-export.js")<indexHtml.indexOf("project-app.js?v="));
const firstCard=run("cardTemplate(opportunities[0])");
assert.ok(firstCard.indexOf("data-select-announcement")<firstCard.indexOf("data-watch"));
assert.ok(firstCard.includes("選公告"));
run("setAnnouncementSelected(opportunities[0].id,true);setAnnouncementSelected(opportunities[1].id,true)");
assert.equal(run("currentSelectedCount()"),2);
assert.deepEqual(JSON.parse(stored.get("cabei-project-announcement-selection")),[data.opportunities[0].id,data.opportunities[1].id]);
assert.equal(el("#export-announcements").disabled,false);
assert.ok(run("cardTemplate(opportunities[0])").includes("selected-for-announcement"));
assert.ok(run("cardTemplate(opportunities[0])").includes("已選"));

const exporter=ctx.CabeiAnnouncementExport;
const model=exporter.announcementModel(data.opportunities[0],{attachmentsById:data.officialAttachments,companySuggestionsById:data.taiwanCompanySuggestions});
assert.equal(JSON.stringify(model.facts.map(([label])=>label)),JSON.stringify(["發布日期","招標機構","招標案號","採購類型","預算金額","投標截止","招標方式","投標語言","履約地點／期間"]));
assert.equal(model.sections.length,5);
assert.equal(model.sections[0].heading,"一、專案背景與商機說明");
assert.equal(model.sections[4].heading,"五、官方文件");
assert.equal(model.sections[4].links[0].url,data.opportunities[0].sourceUrl);
assert.match(exporter.announcementFilename(2,new Date("2026-12-29T01:00:00Z"),"專案採購"),/^CABEI_專案採購商機公告_20261229_2筆\.docx$/);

const docx=exporter.buildAnnouncementDocx(data.opportunities.slice(0,2),{
 attachmentsById:data.officialAttachments,
 companySuggestionsById:data.taiwanCompanySuggestions,
 generatedAt:new Date("2026-12-29T01:00:00Z")
});
assert.equal(String.fromCharCode(docx[0],docx[1]),"PK");
function unzipStore(bytes){
 const files=new Map();let offset=0;const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 while(offset+30<=bytes.length&&view.getUint32(offset,true)===0x04034b50){
  const size=view.getUint32(offset+18,true),nameLength=view.getUint16(offset+26,true),extraLength=view.getUint16(offset+28,true);
  const nameStart=offset+30,dataStart=nameStart+nameLength+extraLength;
  const name=new TextDecoder().decode(bytes.slice(nameStart,nameStart+nameLength));
  files.set(name,new TextDecoder().decode(bytes.slice(dataStart,dataStart+size)));
  offset=dataStart+size;
 }
 return files;
}
const docxFiles=unzipStore(docx);
assert.ok(docxFiles.has("[Content_Types].xml"));
assert.ok(docxFiles.has("word/document.xml"));
assert.ok(docxFiles.has("word/styles.xml"));
const documentXml=docxFiles.get("word/document.xml");
assert.ok(documentXml.includes(data.opportunities[0].process));
assert.ok(documentXml.includes(data.opportunities[1].process));
assert.equal((documentXml.match(/<w:br w:type="page"\/>/g)||[]).length,1);
assert.ok(documentXml.includes('<w:pgSz w:w="12240" w:h="15840"/>'));
assert.ok(documentXml.includes('<w:gridCol w:w="2013"/><w:gridCol w:w="8561"/>'));
assert.ok(documentXml.includes("Microsoft JhengHei"));
assert.ok(docxFiles.get("word/_rels/document.xml.rels").includes(data.opportunities[0].sourceUrl.replace(/&/g,"&amp;")));
console.log("PASS: country, industry, search, empty, reset, deadline, capability, detail rendering, announcement multi-select and DOCX export; "+data.opportunities.length+" records.");
