import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const data = JSON.parse(fs.readFileSync("public/data/opportunities.json", "utf8"));
const els = new Map();
const el = selector => {
  if (!els.has(selector)) {
    els.set(selector, {
      value: selector === "#fit" ? "0" : selector === "#sort" ? "fit" : "all",
      textContent: "",
      innerHTML: "",
      insertedHTML: "",
      style: {},
      dataset: {},
      disabled: false,
      addEventListener() {},
      insertAdjacentHTML(position, html) { this.insertedHTML += html; },
      querySelector: () => null,
      classList: { add() {}, toggle() {}, remove() {}, contains: () => false }
    });
  }
  return els.get(selector);
};
el("#search").value = "";
const stored = new Map();
const exportCode = fs.readFileSync("public/announcement-export.js", "utf8");
const code = fs.readFileSync("public/institution-app.js", "utf8").replace(/initialize\(\);\s*$/, "");
const ctx = vm.createContext({
  document: { querySelector: el, querySelectorAll: () => [] },
  localStorage: {
    getItem: key => stored.get(key) || null,
    setItem: (key, value) => stored.set(key, value)
  },
  console,
  Intl,
  Date,
  Set,
  TextEncoder,
  CSS: { escape: value => String(value).replace(/"/g, '\\"') }
});
vm.runInContext(exportCode, ctx);
vm.runInContext(
  code +
    "\nopportunities=" + JSON.stringify(data.opportunities) +
    ";taiwanCompanySuggestions=" + JSON.stringify(data.taiwanCompanySuggestions) +
    ";officialAttachments=" + JSON.stringify(data.officialAttachments) + ";",
  ctx
);
const run = source => vm.runInContext(source, ctx);

assert.equal(run('utcDeadline("2027-01-13T23:00:00.000Z")'), "2027-01-13 23:00 UTC");
run("populateControls()");
assert.equal(run("filteredData().length"), data.opportunities.length);
el("#industry").value = data.opportunities[0].industry;
assert.equal(run("filteredData().length"), data.opportunities.filter(x => x.industry === el("#industry").value).length);
el("#industry").value = "all";
el("#search").value = data.opportunities[0].process;
assert.ok(run("filteredData().length") >= 1);
el("#search").value = "unlikely-search-no-results";
assert.equal(run("filteredData().length"), 0);
run("resetFilters()");
assert.equal(run("filteredData().length"), data.opportunities.length);
run('activeCapabilities.add("智慧城市")');
assert.ok(run("filteredData().length > 0 && filteredData().every(x => x.capabilities.includes('設施管理'))"));
run("activeCapabilities.clear()");

for (const item of data.opportunities) {
  assert.ok(Array.isArray(data.taiwanCompanySuggestions[item.id]));
  assert.ok(item.qualifications.length);
  assert.ok(run("cardTemplate(opportunities.find(x => x.id === " + JSON.stringify(item.id) + "))").includes("招標文件／附件摘要"));
}

const indexHtml = fs.readFileSync("public/index.html", "utf8");
assert.ok(indexHtml.includes('id="export-announcements"'));
assert.ok(indexHtml.indexOf("announcement-export.js") < indexHtml.indexOf("institution-app.js?v="));
const firstCard = run("cardTemplate(opportunities[0])");
assert.ok(firstCard.indexOf("data-select-announcement") < firstCard.indexOf("data-watch"));
assert.ok(firstCard.includes("選公告"));
run("setAnnouncementSelected(opportunities[0].id,true);setAnnouncementSelected(opportunities[1].id,true)");
assert.equal(run("currentSelectedCount()"), 2);
assert.deepEqual(
  JSON.parse(stored.get("cabei-announcement-selection")),
  [data.opportunities[0].id, data.opportunities[1].id]
);
assert.equal(el("#export-announcements").disabled, false);
assert.ok(run("cardTemplate(opportunities[0])").includes("selected-for-announcement"));
assert.ok(run("cardTemplate(opportunities[0])").includes("已選"));

const exporter = ctx.CabeiAnnouncementExport;
const detailUrl = item =>
  `https://www.bcie.org/adquisiciones-institucionales/en-curso/${item.id}?documentNumber=${encodeURIComponent(item.document)}`;
const exportContext = {
  procurementLabel: "機構採購",
  defaultExecutor: "中美洲經濟整合銀行（CABEI）",
  sourceUrlForItem: detailUrl,
  deadlineText: item => `${item.deadlineUtc}（UTC）`,
  attachmentsById: data.officialAttachments,
  companySuggestionsById: data.taiwanCompanySuggestions
};
const model = exporter.announcementModel(data.opportunities[0], exportContext);
assert.ok(model.title.startsWith("【商機公告】機構採購：機構流程地圖設計與建模服務"));
assert.equal(JSON.stringify(model.facts.map(([label]) => label)), JSON.stringify([
  "發布日期", "招標機構", "招標案號", "採購類型", "預算金額",
  "投標截止", "招標方式", "投標語言", "履約地點／期間"
]));
assert.equal(model.facts[1][1], "中美洲經濟整合銀行（CABEI）");
assert.equal(model.facts[8][1], "未載明；期間以正式招標文件為準");
assert.equal(model.sections.length, 5);
assert.equal(model.sections[4].links[0].url, detailUrl(data.opportunities[0]));
assert.ok(model.sections[4].links.length >= 2);
assert.match(
  exporter.announcementFilename(2, new Date("2026-12-29T01:00:00Z"), "機構採購"),
  /^CABEI_機構採購商機公告_20261229_2筆\.docx$/
);

const docx = exporter.buildAnnouncementDocx(data.opportunities.slice(0, 2), {
  ...exportContext,
  generatedAt: new Date("2026-12-29T01:00:00Z")
});
assert.equal(String.fromCharCode(docx[0], docx[1]), "PK");
function unzipStore(bytes) {
  const files = new Map();
  let offset = 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = new TextDecoder().decode(bytes.slice(nameStart, nameStart + nameLength));
    files.set(name, new TextDecoder().decode(bytes.slice(dataStart, dataStart + size)));
    offset = dataStart + size;
  }
  return files;
}
const docxFiles = unzipStore(docx);
assert.ok(docxFiles.has("[Content_Types].xml"));
assert.ok(docxFiles.has("word/document.xml"));
assert.ok(docxFiles.has("word/styles.xml"));
const documentXml = docxFiles.get("word/document.xml");
assert.ok(documentXml.includes("【商機公告】機構採購："));
assert.ok(documentXml.includes(data.opportunities[0].process));
assert.ok(documentXml.includes(data.opportunities[1].process));
assert.equal((documentXml.match(/<w:br w:type="page"\/>/g) || []).length, 1);
assert.ok(documentXml.includes('<w:pgSz w:w="12240" w:h="15840"/>'));
assert.ok(documentXml.includes('<w:gridCol w:w="2013"/><w:gridCol w:w="8561"/>'));
assert.ok(documentXml.includes("Microsoft JhengHei"));
assert.ok(docxFiles.get("word/_rels/document.xml.rels").includes(detailUrl(data.opportunities[0]).replace(/&/g, "&amp;")));

console.log(
  "PASS: institution filters, detail rendering, announcement multi-select and DOCX export; " +
    data.opportunities.length + " records."
);
