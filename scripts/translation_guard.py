"""Deterministic terminology and safety checks; no network or API keys."""
import hashlib
import json
import re
VERSION = "procurement-guard-v2"
GLOSSARY = {
 "Banco Centroamericano de Integración Económica":"CABEI",
 "BCIE":"CABEI", "insecticidas":"殺蟲劑", "fungicidas":"殺菌劑",
 "licitación pública internacional":"國際公開招標",
 "licitación pública nacional":"國內公開招標",
 "términos de referencia":"工作說明書（TOR）",
 "equipos de seguridad personal":"個人防護裝備",
 "cromatografía":"層析分析", "fisicoquímica":"物理化學",
 "data center":"資料中心", "agua potable":"飲用水",
 "estabilización de taludes":"邊坡穩定", "pasos de fauna":"野生動物通道",
 "procurement officer":"採購專員",
 "Honduras":"宏都拉斯", "Nicaragua":"尼加拉瓜", "Costa Rica":"哥斯大黎加",
 "El Salvador":"薩爾瓦多", "Guatemala":"瓜地馬拉",
 "Agua Caliente":"Agua Caliente", "Sandino":"Sandino",
 "La Virgen":"La Virgen", "Fortuna":"Fortuna",
 # Commercial procurement / engineering terminology (商用譯法固定用語)
 "suministro de computadoras":"電腦設備供應",
 "equipo informático":"資訊設備", "licencias de programa":"軟體授權",
 "construcción y equipamiento":"興建與設備配置",
 "construction and equipment":"興建與設備配置",
 "contrato llave en mano":"統包工程契約", "puesta en marcha":"啟用",
 "diseño final":"細部設計", "paso a desnivel":"立體交叉工程",
 "unidad gestora de proyectos":"專案管理單位",
 "unidad ejecutora":"執行單位", "especialista financiero":"財務專家",
 "servicios de seguridad":"安全保全服務", "gerencia de país":"國家管理處",
 "residuos sólidos urbanos":"都市固體廢棄物", "gestión integral":"整合管理",
 "fiscalía general de la república":"共和國檢察總長辦公室",
 "complejo judicial":"司法大樓",
 "centro de cumplimiento de condena":"矯正中心",
 "cámaras térmicas":"熱影像攝影機", "detectores de gases":"氣體偵測器",
 "equipos de respiración":"呼吸防護裝備",
 "honorarios mensuales":"月費", "honorario mensual":"月費",
 "plazo contractual":"聘期", "período de contratación":"聘期",
 "periodo de contratación":"聘期", "cantidad de consultores":"顧問人數",
 "dirección de compras públicas":"公共採購局",
 "oficina de gestión de proyecto":"專案管理辦公室",
 "tren rápido de pasajeros":"快速客運鐵路",
 "gran área metropolitana":"大都會區",
 "acceso a la justicia":"司法近用",
 "espacios de cuidado infantil":"兒童照護空間",
 "supervisión de las obras":"工程監造",
 "supervision services":"監造服務",
 "police sub-station":"警察分局", "police station":"警察局",
 "project officer":"專案專員", "Belize":"貝里斯",
 "consultoría":"顧問服務", "adquisición de":"採購",
 "suministro de":"供應", "contratación de":"聘任",
 "programa mi nueva escuela":"「Mi Nueva Escuela」計畫",
 "mi nueva escuela":"Mi Nueva Escuela",
 "firma auditora externa":"外部審計公司",
 "auditoría financiera y operativa":"財務與營運審計",
 "auditoria financiera y operativa":"財務與營運審計",
 "segundo proceso":"第二次採購程序",
 "préstamo":"貸款", "prestamo":"貸款",
 "teleférico urbano":"都市纜車", "prefactibilidad":"預可行性",
 "agendas y libretas personalizadas":"客製化行事曆與筆記本",
 "mapa de procesos":"流程地圖",
}
PATTERN = re.compile(
 "|".join(re.escape(x) for x in sorted(GLOSSARY,key=len,reverse=True))
 + r"|https?://[^\s<>]+|\b[A-Z][A-Z0-9-]{1,}\b|\d[\d.,:/-]*", re.I)
# Case-sensitive acronym matching is deliberately separate from glossary matching.
TERMS = re.compile("|".join(re.escape(x) for x in sorted(GLOSSARY,key=len,reverse=True)),re.I)
LOWER_GLOSSARY = {key.lower(): value for key, value in GLOSSARY.items()}
PROTECTED = re.compile(r"https?://[^\s<>]+|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|\b[A-Z][A-Z0-9-]{1,}\b|\d[\d.,:/-]*")
ACRONYMS = {
 "BCIE","CABEI","UGP","UE","IDPP","INCOFER","SNIP","TOR","USD","SIEPAC",
 "DCP","MINEDUCYT","APCA","LPI","OGP","PMO","EPR","FILEON","CCTV","II","III","IV",
}
def normalize_shouting(text):
    """All-caps prose is not a string of acronyms.

    BCIE sometimes publishes whole titles/summaries in uppercase. Without
    this step PROTECTED masks every word as an identifier, the model can
    only translate the few accented words left over, and the result is
    Spanish prose with stray Chinese words. Lowercase shouting text first,
    restoring known acronyms and alphanumeric codes.
    """
    letters = [c for c in text if c.isalpha()]
    if len(letters) < 20:
        return text
    if sum(c.isupper() for c in letters) / len(letters) < 0.85:
        return text
    parts = re.split(r"(https?://[^\s<>]+|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})", text)
    output = []
    for part in parts:
        if re.match(r"https?://|[\w.+-]+@", part):
            output.append(part)
            continue
        lowered = part.lower()
        lowered = re.sub(
            r"\b(?=[a-z0-9-]*\d)[a-z][a-z0-9-]{2,}\b",
            lambda m: m.group().upper(), lowered)
        for acronym in ACRONYMS:
            lowered = re.sub(r"\b" + acronym.lower() + r"\b", acronym, lowered)
        output.append(lowered)
    result = "".join(output)
    result = re.sub(r"(^\s*[a-záéíóúüñ])|([.!?]\s+[a-záéíóúüñ])",
                    lambda m: m.group().upper(), result)
    return result
def protect(text):
    text = normalize_shouting(text)
    matches = [(m.start(),m.end(),LOWER_GLOSSARY[m.group().lower()]) for m in TERMS.finditer(text)]
    for m in PROTECTED.finditer(text):
        if not any(a<=m.start()<b for a,b,_ in matches):
            matches.append((m.start(),m.end(),m.group()))
    matches.sort()
    output=[]; mapping={}; last=0
    for i,(a,b,value) in enumerate(matches):
        token=f"ZXQ{i}QXZ"
        output.extend([text[last:a],token]);mapping[token]=value;last=b
    output.append(text[last:])
    return "".join(output),mapping
def restore(text,mapping):
    for token,value in mapping.items():
        # Never accept a translation that lost or duplicated an important token.
        if text.count(token)!=1:
            return None
        text=text.replace(token,value)
    return text
def issues(text):
    flags=[]
    if re.search(r"ZXQ\d|917304",text): flags.append("保護標記殘留")
    if re.search(r"\b(?:adquisici[oó]n|contrataci[oó]n|fungicides|insecticidas|licitaci[oó]n)\b",text,re.I):
        flags.append("採購術語未完成翻譯")
    spanish = re.findall(
        r"\b(?:de|del|la|el|los|las|una|uno|para|con|por|mediante|"
        r"financiera|operativa|programa|firma|externa|realizar)\b", text, re.I)
    shouting = [w for w in re.findall(r"\b[A-ZÁÉÍÓÚÜÑ]{3,}\b", text)
                if w not in ACRONYMS]
    if len(spanish) >= 3 or len(shouting) >= 4:
        flags.append("西文未完成翻譯")
    if not re.search(r"[\u3400-\u9fff]",text): flags.append("未產生中文")
    if re.search(r"(.{6,25})\1\1",text): flags.append("重複文字")
    return flags
def cache_key(text,language,model):
    return hashlib.sha256(json.dumps([VERSION,text,language,model],ensure_ascii=False).encode()).hexdigest()
def apply_revision(item,revisions):
    revision=revisions.get(item.get("process"),{})
    # A process number can repeat with different titles; allow a list of
    # revisions and pick the one bound to this exact original title.
    if isinstance(revision,list):
        revision=next((entry for entry in revision
            if entry.get("originalTitle")==item.get("originalTitle")),{})
    if revision.get("originalTitle")!=item.get("originalTitle"): return False
    old=item.get("title","")
    for field in ("title","summary","documentSummary","qualifications"):
        if field in revision:
            if field in ("summary","documentSummary") and revision.get("originalSummary") and revision["originalSummary"] != item.get("officialSummary"): continue
            item[field]=revision[field]
    if old and revision.get("title"):
        summary=item.get("summary","")
        # The machine title inside the summary may be longer than the
        # truncated card title, so replace the whole quoted heading first.
        summary,count=re.subn(r"^CABEI 公開採購「.*?」。",
            f"CABEI 公開採購「{revision['title']}」。",summary,count=1,flags=re.S)
        item["summary"]=summary if count else summary.replace(old,revision["title"])
    if revision.get("originalDocumentAccess") == item.get("documentAccess") and "documentAccessZh" in revision:
        item["documentAccessZh"] = revision["documentAccessZh"]
    item["revisionSourceTitle"]=revision["originalTitle"]
    return True
