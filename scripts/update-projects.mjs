import fs from "node:fs/promises";
const SOURCE_PAGE="https://www.bcie.org/adquisiciones-en-proyectos/avisos-de-adquisicion";
const DATA_FILE=new URL("../public/projects/data/opportunities.json",import.meta.url);
const norm=v=>String(v||"").replace(/\s+/g," ").trim();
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


const rules=[
 [/detectores de gases|respiración|cámaras térmicas|gas detectors?|thermal imaging|seguridad personal/i,"安全防護裝備",["氣體偵測","呼吸防護","熱影像"],63,"safetyEquipment"],
 [/hospital|medic centre|medical center|clínica/i,"醫療建築與設備",["醫院興建","醫療設備配置","機電整合"],65,"hospital"],
 [/(?=.*(?:educaci[oó]n|centros?\s+educativos?|escuela|colegio|universidad|politécnico|instituto\s+(?:de\s+)?formaci[oó]n|formaci[oó]n\s+(?:t[eé]cnic[ao]|profesional|vocacional|superior|laboral)|school|university|vocational|training\s+(?:centre|center|institute)))(?=.*(?:construcci[oó]n|construction|supervisi[oó]n|supervision|infraestructura|infrastructure|equipamiento|equipment|obras|facility|facilities))/i,"教育技職",["教育設施興建","工程監造","教學設備配置"],65,"building"],
 [/educaci[oó]n|centros?\s+educativos?|escuela|colegio|universidad|politécnico|instituto\s+(?:de\s+)?formaci[oó]n|formaci[oó]n\s+(?:t[eé]cnic[ao]|profesional|vocacional|superior|laboral)|capacitaci[oó]n\s+(?:t[eé]cnic[ao]|profesional|vocacional|laboral)|mobiliario\s+escolar|equipamiento\s+(?:educativo|escolar)|vocational|technical\s+(?:training|education)|\beducation\b|school|university|training\s+(?:centre|center|institute)|\bTVET\b/i,"教育技職",["技職教育","職業訓練","教學設備","課程與師資培訓"],68,null],
 [/tren rápido|ferrocarril|carretera|paso a desnivel|puente|railway|highway|corredor vial|ruta no/i,"交通與軌道工程",["公路工程","軌道工程","設計與監造"],65,"transport"],
 [/zero waste|residuos|saneamiento|agua potable|alcantarillado|ambiental/i,"永續與環境工程",["廢棄物管理","環境工程","水務營運"],68,"environment"],
 [/licencias|autocad/i,"軟體授權採購",["軟體授權","原廠授權確認"],72,"ict"],
 [/c[oó]mputo|data center|software|equipo informático|gesti[oó]n integral|sistema.*inform/i,"數位與資通訊",["資料中心","系統整合"],88,"ict"],
 [/computadoras|computadores|computers|equipo de cómputo/i,"電腦設備供應",["電腦設備供應","系統整合","維運支援"],68,"itEquipment"],
 [/insecticida|fungicida|plaguicida/i,"農業與化工",["植物保護藥劑","整批供應"],52,"agroChemical"],
 [/laboratorio|cromatograf|fisicoqu[ií]mica/i,"實驗室設備",["實驗室儀器","整批供應","現場安裝"],72,"labEquipment"],
 [/equipo médico|medical equipment|insumos médicos/i,"醫療器材供應",["醫療設備供應","醫用耗材"],68,"medicalEquipment"],
 [/construcci[oó]n|construction|supervisi[oó]n|supervision|equipamiento|equipment/i,"建築工程與監造",["建築興建","工程監造","設備配置"],65,"building"],
 [/agua|drenaje|talud|electromec|ingenieros|infraestructura/i,"基礎設施與工程",["水利工程","土木施工","測量與施工管理"],65,"engineering"],
 [/alimento|granos|aceite/i,"食品與農業",["整批供應"],42,null]
];
const countries={"El Salvador":"薩爾瓦多",Guatemala:"瓜地馬拉",Nicaragua:"尼加拉瓜","Costa Rica":"哥斯大黎加",Belice:"貝里斯",Honduras:"宏都拉斯",Argentina:"阿根廷",Panamá:"巴拿馬","República Dominicana":"多明尼加共和國"};
function methodLabel(value=""){
 const pairs=[["Licitación Pública Internacional","國際公開招標"],["Licitación Pública Nacional","國內公開招標"],["Comparación de Calificaciones","資格比較"],["Comparación de Precios","價格比較"],["Selección Basada en Calidad y Costo","品質與價格評選"],["Solicitud de Ofertas","徵求報價"],["Concurso Público Acelerado","加速公開徵選"]];
 const match=pairs.find(([source])=>value.startsWith(source));
 if(!match)return norm(value)||"未載明";
 const stages=/1E-2S/.test(value)?"／一階段兩信封":/1E-1S/.test(value)?"／一階段一信封":"";
 return match[1]+stages;
}
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error("CABEI HTTP "+r.status);return r.json();}
let current={opportunities:[],officialAttachments:{},taiwanCompanySuggestions:{}};
try{current=JSON.parse(await fs.readFile(DATA_FILE,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;}
let rows=[],page=1;
do{const p=await get("https://www.bcie.org/api/adquisiciones-en-proyecto?limit=100&page="+page);if(!Array.isArray(p.docs))throw new Error("Invalid CABEI payload");rows.push(...p.docs);if(!p.hasNextPage)break;if(++page>30)throw new Error("Pagination exceeded");}while(true);
if(!rows.length)throw new Error("Empty source: refusing to erase data");
const previous=new Map(current.opportunities.map(x=>[x.id,x]));
const officialAttachments={},taiwanCompanySuggestions={};
const opportunities=rows.filter(r=>r.reception_date&&new Date(r.reception_date)>new Date()).map(r=>{
 const id=String(r.id),old=previous.get(id)||{},text=norm(r.title_project),rule=rules.find(x=>x[0].test(text)),individual=/ConsultoriasIndividuales/i.test(r.category);
 const [,industry,capabilities,fit,group]=rule||[null,"個人／專業顧問",["專案顧問"],28,null];
 const contact=norm(r.website)+" "+norm(r.documentation_place);
 const urls=[...new Set(contact.match(/https?:\/\/[^\s,<>]+/g)||[])].map(u=>u.replace(/[.;]+$/,""));
 officialAttachments[id]=urls.map(url=>({name:/\.pdf(?:$|\?)/i.test(url)||/descarga_archivo/.test(url)?"官方招標文件.pdf":"官方文件取得入口",url}));
 taiwanCompanySuggestions[id]=individual?[]:(group?companyCatalog[group]:[]);
 return {...old,id,document:id,process:norm(r.process_number)||"未載明",originalTitle:text,title:old.title||text,
 sourceUrl:SOURCE_PAGE+"/"+id+"-"+encodeURIComponent(r.process_number),officialSummary:norm(r.object),executor:norm(r.executor),
 sourceLanguage:r.country==="Belice"?"en":"es",country:countries[r.country]||r.country,industry:individual?"個人顧問":industry,
 category:individual?"個人顧問":/Consult/i.test(r.category)?"顧問服務":/-B(?:-|$)/.test(r.process_number)?"貨品":"工程／服務",
 method:methodLabel(r.modality_description),originalMethod:norm(r.modality_description),published:(r.start_date_sale||r.createdAt).slice(0,10),
 deadlineUtc:r.reception_date,deadlineDate:r.reception_date.slice(0,10),capabilities,fit:individual?20:fit,
 reason:individual?"本案採購個人顧問，不應以台灣企業名單替代個人資格審查。":group?"台灣相關技術與工程供應鏈可評估；仍須確認在地履約、實績與聯合投標條款。":"可評估台灣設備或產品供應；未核實具本案認證及跨境交付能力的公司，不列具名推薦。",
 noCompanyReason:individual?"個人顧問或行政職務，需由符合官方條件的個人申請；公司不是直接投標候選。":"暫無經逐案核對的具名台灣廠商；可先評估供應鏈及當地合作通路。",
 amount:old.amount||"未載明",amountNote:"僅列文件明示的美元金額；API 數值欄位未標示幣別，不推定為美元。",sourceAmount:norm(r.amount_awarded),
 summary:old.summary||"CABEI 專案公開採購。完整範疇請查官方公告。",
 qualifications:old.qualifications||["官方清單未載明完整資格；請向執行機構取得招標文件，核對經驗、財務、人員、原廠授權與當地登記要求。"],
 documentSummary:old.documentSummary||"尚未擷取文件文字；請開啟官方文件取得入口。",analysisMode:old.analysisMode||"rules",
 documentAccess:contact};
});
opportunities.sort((a,b)=>a.deadlineUtc.localeCompare(b.deadlineUtc));
const core={source:SOURCE_PAGE,opportunities,officialAttachments,taiwanCompanySuggestions};
const before={source:current.source,opportunities:current.opportunities,officialAttachments:current.officialAttachments,taiwanCompanySuggestions:current.taiwanCompanySuggestions};
await fs.mkdir(new URL("../public/projects/data/",import.meta.url),{recursive:true});
await fs.writeFile(DATA_FILE,JSON.stringify({generatedAt:JSON.stringify(core)===JSON.stringify(before)?current.generatedAt:new Date().toISOString(),...core,translationCache:current.translationCache||{}},null,2)+"\n");
console.log("Project procurement synchronized: "+opportunities.length);
