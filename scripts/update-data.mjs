import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE_PAGE = "https://www.bcie.org/adquisiciones-institucionales/en-curso";
const LIST_API = "https://www.bcie.org/api/adquisitions/in-progres";
const FILES_API = "https://www.bcie.org/api/adquisitions/files";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_FILE = path.join(ROOT, "public", "data", "opportunities.json");

// CABEI may republish the same procurement under a new internal ID. Match the
// stable process number together with title keywords instead of AUCTION_HEADER_ID.
const titleRules = [
  { process: "035/2026", test: /smart cities|ciudades inteligentes/i, title: "中美洲與多明尼加智慧城市區域投資計畫" },
  { process: "044/2026", test: /lago ilopango|coatepeque/i, title: "薩爾瓦多 Ilopango 與 Coatepeque 湖泊整治及復育計畫" },
  { process: "045/2026", test: /vmware/i, title: "VMware 平台授權更新" },
  { process: "046/2026", test: /drenaje pluvial|sistema de drenaje/i, title: "CABEI 尼加拉瓜辦公大樓雨水排水系統改善與擴建" },
  { process: "047/2026", test: /mantenimiento.*limpieza|limpieza.*cafeter[ií]a/i, title: "CABEI 尼加拉瓜辦公室綜合設施服務" },
  { process: "048/2026", test: /purestorage/i, title: "PureStorage 儲存設備支援續約" },
  { process: "048/2026", test: /seguridad.*guatemala|gerencia de pa[ií]s.*guatemala/i, title: "CABEI 瓜地馬拉國家管理處安全服務" },
  { process: "049/2026", test: /voceros|comunicaci[oó]n/i, title: "CABEI 官方發言人策略溝通培訓" },
  { process: "050/2026", test: /zero waste to landfill/i, title: "CABEI 五國辦公設施零廢棄物掩埋認證診斷與準備顧問服務" },
  { process: "050/2026", test: /rehabilitaci[oó]n.*cubierta|cubierta.*balcones/i, title: "CABEI 哥斯大黎加辦公大樓屋頂、陽台及附屬區域修繕工程" },
  { process: "051/2026", test: /indicadores.*ambientales.*sociales.*gobernanza|sistema.*monitoreo.*evaluaci[oó]n/i, title: "制定環境、社會和治理指標監測和評估系統 — 第一階段" },
  { process: "052/2026", test: /seguridad f[ií]sica.*nicaragua|edificio.*nicaragua/i, title: "CABEI 尼加拉瓜國家管理處實體安全服務" },
  { process: "053/2026", test: /plataforma central.*procesamiento.*telecomunicaciones|telecomunicaciones.*procesamiento/i, title: "CABEI 核心運算與電信平台更新（二期）" }
];

const companyCatalog = {
  cloud: [
    { name: "精誠資訊（SYSTEX）", role: "雲端與資安整合", why: "可評估雲端、企業軟體與資安方案整合；原廠資格及跨境服務範圍仍須逐案核對。", url: "https://www.systex.com/" },
    { name: "安碁資訊", role: "資安治理與監控", why: "可支援資安治理、監控及事件應變，並與具原廠授權及西語能力的夥伴組隊。", url: "https://www.acercsi.com/" },
    { name: "資拓宏宇（IISI）", role: "系統整合", why: "可評估企業 IT、雲端平台、資料介接及維運服務。", url: "https://www.iisigroup.com/en/about-en/services/" }
  ],
  ict: [
    { name: "精誠資訊（SYSTEX）", role: "企業 IT 整合", why: "企業軟體、資料中心與維運服務可對應授權或設備支援案件。", url: "https://www.systex.com/" },
    { name: "資拓宏宇（IISI）", role: "系統整合與維運", why: "可評估平台整合、資料中心服務與技術維運；須確認指定品牌授權。", url: "https://www.iisigroup.com/en/about-en/services/" },
    { name: "大同世界科技", role: "資訊設備與系統整合", why: "電腦及週邊設備供應、系統整合與智慧安防可對應設備採購與授權案件；須確認品牌授權與跨境交付。", url: "https://www.etatung.com/" }
  ],
  itEquipment: [
    { name: "大同世界科技", role: "電腦設備供應整合", why: "電腦及週邊設備批發與系統整合為其登記業務，可評估整批供應與安裝支援。", url: "https://www.etatung.com/" },
    { name: "精誠資訊（SYSTEX）", role: "企業 IT 設備與服務", why: "企業 IT 整合與維運服務可搭配設備供應；須確認指定品牌授權。", url: "https://www.systex.com/" },
    { name: "神通資訊（MiTAC）", role: "系統整合與設備服務", why: "系統整合與遠距監控維護經驗可評估設備供應及後續維運。", url: "https://www.mitac.com.tw/" }
  ],
  smartCity: [
    { name: "資拓宏宇（IISI）", role: "數位治理／系統整合", why: "政府與城市資訊系統、AIoT 及數位轉型能力可支援平台整合。", url: "https://www.iisigroup.com/en/about-en/services/" },
    { name: "研華科技", role: "IoT 技術夥伴", why: "城市 IoT、邊緣運算與平台能力可提供可落地的技術方案。", url: "https://www.advantech.com/" },
    { name: "台灣世曦工程顧問（CECI）", role: "城市與交通工程顧問", why: "交通控制、智慧運輸與公共建設顧問能力可支援城市基礎設施規劃。", url: "https://www.ceci.com.tw/" }
  ],
  transport: [
    { name: "台灣世曦工程顧問（CECI）", role: "公路／鐵路工程顧問", why: "公路、橋梁、鐵路與捷運的規劃、設計、監造及專案管理為其核心業務，可評估設計審查或 PMO 角色。", url: "https://www.ceci.com.tw/" },
    { name: "中興工程顧問（SINOTECH）", role: "交通與軌道工程顧問", why: "設有軌道事業責任中心，公路、鐵路、捷運與高鐵經驗可支援設計與監造；現地執業須與當地團隊合作。", url: "https://www.sinotech.com.tw/tc/Services.aspx?mid=28" },
    { name: "亞新工程顧問（MAA Group）", role: "基礎設施工程顧問", why: "可評估交通基礎設施設計、環境及專案管理工作，並與當地執業團隊合作。", url: "https://www2.maaconsultants.com/en/about/detail.php?dpid=2" }
  ],
  environment: [
    { name: "崑鼎（ECOVE）", role: "廢棄物與資源循環營運", why: "中鼎集團子公司，廢棄物清運、焚化能資源轉換與再生水營運為核心業務，可評估廢棄物整合管理支援。", url: "https://www.ecove.com/CSR/page.aspx?C=0101&L=CH" },
    { name: "中鼎工程（CTCI）", role: "環境工程統包", why: "可評估環境技術、機電與工程整合分包；現地施工宜由區域夥伴主導。", url: "https://www.ctci.com/" },
    { name: "中興工程顧問（SINOTECH）", role: "環境與水利工程顧問", why: "環工與水利事業單位可支援環境影響評估、水資源與污染整治規劃。", url: "https://www.sinotech.com.tw/tc/Services.aspx?mid=28" }
  ],
  building: [
    { name: "亞新工程顧問（MAA Group）", role: "建築與基礎設施顧問", why: "可評估建築設計、監造、環境及專案管理工作，並與當地執業團隊合作。", url: "https://www2.maaconsultants.com/en/about/detail.php?dpid=2" },
    { name: "中興工程顧問（SINOTECH）", role: "土木建築工程顧問", why: "土木及建築事業單位涵蓋建築規劃、結構與專案管理，可支援設計審查與監造。", url: "https://www.sinotech.com.tw/tc/Services.aspx?mid=28" },
    { name: "互助營造", role: "建築統包施工", why: "建築工程統包（含土建機電、設備及景觀）與公共建築、醫院、學校實績；海外施工須評估當地合作與執照。", url: "https://www.futsu.com.tw/" },
    { name: "潤弘精密工程", role: "營建統包／預鑄工法", why: "甲級營造廠，設計施工統包與預鑄工法可評估工期導向的建築工程；現地施工須與區域夥伴合作。", url: "https://www.rtc.com.tw/company/?e-page-275d712f=2" }
  ],
  hospital: [
    { name: "潤弘精密工程", role: "醫療建築統包", why: "營建統包整合設計、施工與機電，醫療大樓為其承攬類型之一，可評估統包工程分工。", url: "https://www.rtc.com.tw/company/?e-page-275d712f=2" },
    { name: "互助營造", role: "醫院建築施工", why: "公共建築與醫院工程實績，統包承攬含土建機電與設備；海外執照與現地團隊須逐案核對。", url: "https://www.futsu.com.tw/" },
    { name: "明基三豐醫療器材", role: "手術室與醫療設備", why: "手術燈、手術檯、吊塔與手術室整合方案為其產品線，可評估設備配置部分。", url: "https://benqmedicaltech.com/" },
    { name: "中興工程顧問（SINOTECH）", role: "建築工程顧問", why: "土木及建築事業單位可支援醫療建築設計審查、監造與專案管理。", url: "https://www.sinotech.com.tw/tc/Services.aspx?mid=28" }
  ],
  engineering: [
    { name: "台灣世曦工程顧問（CECI）", role: "工程顧問／專案管理", why: "公共建設、交通、水利與專案管理能力可支援設計審查或工程顧問角色。", url: "https://www.ceci.com.tw/" },
    { name: "中興工程顧問（SINOTECH）", role: "綜合工程顧問", why: "水利、土木建築、環工、軌道與機電事業單位齊全，可依案件性質切入設計或監造。", url: "https://www.sinotech.com.tw/tc/Services.aspx?mid=28" },
    { name: "亞新工程顧問（MAA Group）", role: "工程與環境顧問", why: "可評估建築、基礎設施、環境及專案管理工作，並與當地執業團隊合作。", url: "https://www2.maaconsultants.com/en/about/detail.php?dpid=2" },
    { name: "中鼎工程（CTCI）", role: "EPC／工程整合", why: "可評估工程整合、機電或環境技術分包；現地施工宜由區域夥伴主導。", url: "https://www.ctci.com/" }
  ],
  safetyEquipment: [
    { name: "精鼎有限公司", role: "氣體偵測／呼吸防護／熱像儀", why: "代理氣體偵測系統、自給式空氣呼吸器（SCBA）、防護裝備與熱像儀，產品線與本類案件高度對應；須確認原廠授權與出口條件。", url: "https://www.twphc.com/catalog-detail/Microtector-III-G888C/" },
    { name: "弘軒科技", role: "熱影像量測設備", why: "熱影像攝影與溫度量測系統可評估熱像設備供應部分。", url: "http://www.gti.tw/" },
    { name: "大同世界科技", role: "智慧安防整合", why: "智慧安防與系統整合服務可搭配設備供應與安裝支援。", url: "https://www.etatung.com/" }
  ],
  medicalEquipment: [
    { name: "明基三豐醫療器材", role: "醫療設備與耗材", why: "手術室設備、超音波、醫療顯示器與醫用耗材行銷多國，可評估設備供應。", url: "https://benqmedicaltech.com/" },
    { name: "雃博（APEX Medical）", role: "呼吸治療與照護器材", why: "氣墊床、呼吸治療與照護器材行銷歐美與新興市場，可評估照護類設備供應。", url: "https://www.apexmedicalcorp.com/" },
    { name: "大同世界科技", role: "醫療器材批發與整合", why: "醫療機械設備批發為其登記業務，並有智慧醫療整合服務。", url: "https://www.etatung.com/" }
  ],
  agroChemical: [
    { name: "興農（SINON）", role: "植物保護藥劑", why: "殺蟲劑、殺菌劑等植保產品產銷與國際註冊經驗，可評估農藥供應；須核對當地登記與成分規格。", url: "https://www.sinon.com.tw/" },
    { name: "惠光", role: "農藥與生物製劑", why: "微生物殺蟲劑等植保產品製造，可評估供應與當地登記合作。", url: "http://www.huikwang.com/" },
    { name: "台灣肥料", role: "肥料與農業資材", why: "肥料與農業資材供應鏈可評估農業投入品案件。", url: "https://www.taifer.com.tw/" }
  ],
  labEquipment: [
    { name: "友和貿易", role: "實驗室儀器設備", why: "實驗室儀器、耗材與分析設備供應，可評估整批供應與安裝；須確認品牌授權。", url: "https://www.uni-onward.com.tw/" },
    { name: "精鼎有限公司", role: "精密量測儀器", why: "精密量測與實驗設備批發為其業務，代理多項國際儀器品牌。", url: "https://www.twphc.com/catalog-detail/Microtector-III-G888C/" }
  ]
};

const classificationRules = [
  { test: /microsoft|azure|o365|securityscorecard|ciber|cyber|seguridad (?:informática|en la nube|de proveedores)/i, industry: "雲端與資安", capabilities: ["雲端資安", "網路資安", "系統整合"], fit: 91, companies: "cloud" },
  { test: /detectores de gases|respiración autónoma|cámaras térmicas|gas detectors?|thermal imaging|seguridad personal/i, industry: "安全防護裝備", capabilities: ["氣體偵測", "呼吸防護", "熱影像"], fit: 63, companies: "safetyEquipment" },
  { test: /hospital|medic centre|medical center|clínica/i, industry: "醫療建築與設備", capabilities: ["醫院興建", "醫療設備配置", "機電整合"], fit: 65, companies: "hospital" },
  { test: /tren rápido|ferrocarril|carretera|paso a desnivel|puente|railway|highway|corredor vial/i, industry: "交通與軌道工程", capabilities: ["公路工程", "軌道工程", "設計與監造"], fit: 65, companies: "transport" },
  { test: /zero waste|residuos|ambiental|saneamiento|lago|sostenibilidad|agua potable|alcantarillado/i, industry: "永續與環境顧問", capabilities: ["廢棄物管理", "環境影響評估", "環境工程"], fit: 72, companies: "environment" },
  { test: /licencias|autocad/i, industry: "軟體授權採購", capabilities: ["軟體授權", "原廠授權確認"], fit: 72, companies: "ict" },
  { test: /purestorage|vmware|licenciamiento|almacenamiento|software|equipo informático|soporte para equipos|plataforma central.*procesamiento.*telecomunicaciones/i, industry: "數位與資通訊", capabilities: ["資訊基礎設施", "網路與電信", "系統整合"], fit: 86, companies: "ict" },
  { test: /computadoras|computadores|computers|equipo de cómputo/i, industry: "電腦設備供應", capabilities: ["電腦設備供應", "系統整合", "維運支援"], fit: 68, companies: "itEquipment" },
  { test: /smart cities|ciudades inteligentes/i, industry: "智慧城市與顧問", capabilities: ["智慧城市", "數位治理", "IoT 感測"], fit: 84, companies: "smartCity" },
  { test: /insecticida|fungicida|plaguicida/i, industry: "農業與化工", capabilities: ["植物保護藥劑", "整批供應"], fit: 52, companies: "agroChemical" },
  { test: /laboratorio|cromatograf|fisicoquímica/i, industry: "實驗室設備", capabilities: ["實驗室儀器", "整批供應", "現場安裝"], fit: 72, companies: "labEquipment" },
  { test: /equipo médico|medical equipment|insumos médicos/i, industry: "醫療器材供應", capabilities: ["醫療設備供應", "醫用耗材"], fit: 68, companies: "medicalEquipment" },
  { test: /construcción|construction|supervisión|supervision|equipamiento|equipment/i, industry: "建築工程與監造", capabilities: ["建築興建", "工程監造", "設備配置"], fit: 65, companies: "building" },
  { test: /drenaje|pluvial|rehabilitación|cubierta|balcones|electromec|ingenieros|infraestructura|obra/i, industry: "水利與土木工程", capabilities: ["土木施工", "水利工程", "測量與施工管理"], fit: 55, companies: "engineering" },
  { test: /seguridad física|servicios de seguridad|vigilancia/i, industry: "設施與一般服務", capabilities: ["設施管理"], fit: 22, companies: null },
  { test: /capacitación|voceros|comunicación/i, industry: "教育訓練與傳播", capabilities: ["專案顧問"], fit: 46, companies: null }
];

function normalizeText(value = "") {
  return String(value).normalize("NFKC").replace(/\s+/g, " ").trim();
}

function documentBase(value = "") {
  return String(value).split(",")[0].trim();
}

function processNumber(...values) {
  const text = values.map(normalizeText).join(" ");
  const match = text.match(/\b(\d{3})\s*\/?\s*(20\d{2})\b/);
  return match ? `${match[1]}/${match[2]}` : "未載明";
}

function localizedTitle(process, originalTitle) {
  const matched = titleRules.find(rule => rule.process === process && rule.test.test(originalTitle));
  if (matched) return matched.title;
  return originalTitle.replace(/^\s*\d{3}\s*\/?\s*20\d{2}\s*[–—:-]?\s*/i, "");
}

function inferCountry(text) {
  const matches = [
    ["哥斯大黎加", /costa rica/i], ["尼加拉瓜", /nicaragua/i], ["宏都拉斯", /honduras/i],
    ["薩爾瓦多", /el salvador/i], ["瓜地馬拉", /guatemala/i], ["巴拿馬", /panam[aá]/i],
    ["多明尼加共和國", /rep[uú]blica dominicana/i], ["貝里斯", /belice/i]
  ].filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  if (matches.length > 1) return "區域";
  return matches[0] || "區域／未載明";
}

function inferClassification(text, category) {
  const matched = classificationRules.find(rule => rule.test.test(text));
  if (matched) return matched;
  if (/consultor/i.test(category)) return { industry: "專業顧問", capabilities: ["專案顧問"], fit: 62, companies: null };
  if (/bienes/i.test(category)) return { industry: "一般供應", capabilities: ["整批供應", "現場安裝"], fit: 58, companies: null };
  return { industry: "設施與一般服務", capabilities: ["設施管理"], fit: 35, companies: null };
}

function categoryLabel(value = "") {
  if (/consultor/i.test(value)) return "顧問服務";
  if (/bienes/i.test(value)) return "貨品";
  return "服務";
}

function methodLabel(value = "") {
  if (/cotizaci/i.test(value)) return "公開詢價";
  if (/licitaci/i.test(value)) return "公開招標";
  return value || "公開採購";
}

function reasonFor(classification) {
  if (classification.fit >= 85) return "台灣在相關軟硬體、資安與系統整合領域供應成熟；建議搭配原廠資格及中美洲西語交付夥伴。";
  if (["engineering", "transport", "building", "hospital", "environment"].includes(classification.companies)) return "台灣工程顧問與設備供應鏈可切入設計、技術或專案管理，但現地執照、施工與西語團隊仍需區域夥伴。";
  if (classification.industry === "設施與一般服務") return "本案以當地人力及即時履約為主，台灣跨境供應優勢有限。";
  return "可由具相關實績的台灣團隊評估合作，但須先核對西語、在地履約及完整資格門檻。";
}

function caveatFor(classification) {
  if (classification.industry === "設施與一般服務") return "高度依賴當地人力、許可、勞動法遵與現場管理，不建議台灣廠商單獨投標。";
  if (["engineering", "transport", "building", "hospital", "environment"].includes(classification.companies)) return "須核對當地執業資格、強制現勘、工程保險、財務門檻及聯合投標規則。";
  return "須依 TOR 核對原廠授權、相似實績、人員資格、語言、稅務與跨境交付條件。";
}

function suggestionsFor(classification) {
  return classification.companies ? companyCatalog[classification.companies] : [];
}

async function postJSON(url, body) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": "CABEI-Taiwan-Opportunity-Radar/1.0" },
        body: body === undefined ? "" : JSON.stringify(body)
      });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

async function fetchAttachments(id, fallback = []) {
  try {
    const payload = await postJSON(FILES_API, { auctionHeaderId: id });
    const files = Array.isArray(payload.data) ? payload.data : [];
    return files.map(file => ({
      name: normalizeText(file.FileName || file.Title || file.Description || "官方附件"),
      url: file.localFile || file.Url || ""
    })).filter(file => /^https:\/\//i.test(file.url));
  } catch (error) {
    console.warn(`附件同步失敗：${id}，保留既有資料。`, error.message);
    return fallback;
  }
}

const current = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
const listPayload = await postJSON(LIST_API);
const rows = (Array.isArray(listPayload.data) ? listPayload.data : [])
  .filter(row => row.CLOSE_BIDDING_DATE && new Date(row.CLOSE_BIDDING_DATE).getTime() > Date.now());

const existingById = new Map(current.opportunities.map(item => [String(item.id), item]));
const existingByDocument = new Map(current.opportunities.map(item => [documentBase(item.document), item]));
const officialAttachments = {};
const taiwanCompanySuggestions = {};

const opportunities = await Promise.all(rows.map(async row => {
  const id = String(row.AUCTION_HEADER_ID);
  const document = String(row.DOCUMENT_NUMBER || "");
  const previous = existingById.get(id) || existingByDocument.get(documentBase(document));
  const previousId = previous ? String(previous.id) : null;
  const previousWasRuleGenerated = previous?.analysisMode === "rules"
    || previous?.qualifications?.[0]?.startsWith("CABEI 公開清單未載明完整資格");
  const preserveAnalysis = previous && !previousWasRuleGenerated;
  const originalTitle = normalizeText(row.ITEM_DESCRIPTION || row.AUCTION_TITLE || "未載明");
  const combinedText = `${originalTitle} ${normalizeText(row.AUCTION_TITLE)}`;
  const classification = inferClassification(combinedText, row.CATEGORY_NAME || "");
  const process = processNumber(originalTitle, row.AUCTION_TITLE);
  const fallbackAttachments = previousId ? (current.officialAttachments[previousId] || []) : [];
  const attachments = await fetchAttachments(id, fallbackAttachments);
  officialAttachments[id] = attachments;
  taiwanCompanySuggestions[id] = suggestionsFor(classification);

  const generatedTitle = localizedTitle(process, originalTitle);
  const generatedSummary = `CABEI 公開採購「${generatedTitle}」。完整工作範圍、交付內容與驗收方式請以官方 TOR 為準。`;
  const generatedDocumentSummary = attachments.length
    ? `CABEI 官方案件頁目前提供 ${attachments.length} 份文件：${attachments.map(file => file.name).join("、")}。請逐份核對最新版本、修正通知、資格及投標格式。`
    : "CABEI 官方案件頁目前未提供可下載附件；請持續查看案號連結是否新增 TOR 或修正文件。";

  return {
    ...(previous || {}),
    id,
    document,
    process,
    country: preserveAnalysis ? previous.country : inferCountry(combinedText),
    industry: preserveAnalysis ? previous.industry : classification.industry,
    category: categoryLabel(row.CATEGORY_NAME),
    method: methodLabel(row.STYLE_NAME),
    published: new Date(row.PUBLISH_DATE).toISOString().slice(0, 10),
    deadlineUtc: new Date(row.CLOSE_BIDDING_DATE).toISOString(),
    fit: preserveAnalysis ? previous.fit : classification.fit,
    title: preserveAnalysis ? previous.title : generatedTitle,
    ruleTitle: generatedTitle,
    originalTitle,
    summary: preserveAnalysis ? previous.summary : generatedSummary,
    capabilities: preserveAnalysis ? previous.capabilities : classification.capabilities,
    reason: preserveAnalysis ? previous.reason : reasonFor(classification),
    caveat: preserveAnalysis ? previous.caveat : caveatFor(classification),
    noCompanyReason: !classification.companies ? (previous?.noCompanyReason || "本案偏重在地人力、語言或現場履約，暫不自動列出台灣直接投標候選；建議先尋找中美洲合格主承包或專業夥伴。") : undefined,
    amount: preserveAnalysis ? previous.amount : "未載明",
    documentSummary: preserveAnalysis ? previous.documentSummary : generatedDocumentSummary,
    qualifications: preserveAnalysis ? previous.qualifications : ["CABEI 公開清單未載明完整資格；請下載 TOR 核對公司年資、相似實績、財務能力、原廠授權與核心人員要求。"],
    analysisMode: preserveAnalysis ? (previous.analysisMode || "curated") : "rules",
    documentUrl: attachments[0]?.url || previous?.documentUrl || ""
  };
}));

opportunities.sort((a, b) => a.deadlineUtc.localeCompare(b.deadlineUtc) || b.fit - a.fit);

const core = { source: SOURCE_PAGE, opportunities, officialAttachments, taiwanCompanySuggestions };
const currentCore = {
  source: current.source,
  opportunities: current.opportunities,
  officialAttachments: current.officialAttachments,
  taiwanCompanySuggestions: current.taiwanCompanySuggestions
};
const changed = JSON.stringify(core) !== JSON.stringify(currentCore);
const output = {
  generatedAt: changed ? new Date().toISOString() : current.generatedAt,
  ...core,
  translationCache: current.translationCache || {}
};

await fs.writeFile(DATA_FILE, `${JSON.stringify(output, null, 2)}\n`);
console.log(`同步完成：${opportunities.length} 筆進行中標案；${changed ? "資料有異動" : "沒有異動"}。`);
