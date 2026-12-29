(function (global) {
  "use strict";

  const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const encoder = new TextEncoder();

  function cleanText(value) {
    return String(value ?? "")
      .replace(/【待校訂：[^】]+】/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function ensureSentence(value) {
    const text = cleanText(value);
    if (!text) return "";
    return /[。！？.!?]$/.test(text) ? text : `${text}。`;
  }

  function chineseDate(value) {
    const match = String(value || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!match) return cleanText(value) || "未載明";
    return `${match[1]} 年 ${Number(match[2])} 月 ${Number(match[3])} 日`;
  }

  function excerpt(value, maxLength) {
    const text = cleanText(value);
    return text.length > maxLength ? `${text.slice(0, maxLength).trim()}…` : text;
  }

  function titleFor(item, procurementLabel = "專案採購") {
    const title = cleanText(item.title) || "未載明案件名稱";
    const country = cleanText(item.country);
    const usableCountry = country && !/未載明|區域/.test(country) ? country : "";
    const displayTitle = usableCountry && !title.includes(usableCountry)
      ? `${usableCountry}${/^[A-Za-z0-9]/.test(title) ? " " : ""}${title}`
      : title;
    return `【商機公告】${procurementLabel}：${displayTitle}（招標案號：${cleanText(item.process) || "未載明"}）`;
  }

  function amountText(item) {
    const amount = cleanText(item.amount);
    if (!amount || amount === "未載明") return "官方公告未載明；以正式招標文件為準";
    const note = cleanText(item.amountNote);
    return `${amount}${note ? `（${note}）` : ""}；以正式招標文件為準`;
  }

  function stripSummaryPrefix(item, value) {
    let summary = cleanText(value);
    const exactPrefix = `CABEI 公開採購「${cleanText(item.title)}」。`;
    if (summary.startsWith(exactPrefix)) summary = summary.slice(exactPrefix.length).trim();
    return summary.replace(/^CABEI\s*公開採購「[^」]+」。?\s*/i, "");
  }

  function backgroundText(item, defaultExecutor) {
    let summary = stripSummaryPrefix(item, item.summary);
    if (!summary) summary = cleanText(item.documentSummary).replace(/^尚未擷取附件文字；以下僅為官方公告範疇摘要：/, "");
    summary = excerpt(summary, 240);
    const executor = cleanText(item.executor) || cleanText(defaultExecutor) || "招標機構";
    const lead = `本案由${executor}辦理${cleanText(item.category) || "採購"}，採購標的為「${cleanText(item.title)}」。`;
    const parts = [];
    if (summary.length >= 40 && /^(本案|CABEI|INCOFER|CONAVI|ENACAL|MSPAS)/i.test(summary)) {
      parts.push(ensureSentence(summary));
    } else {
      parts.push(lead);
      if (summary.length >= 35 && !lead.includes(summary)) parts.push(ensureSentence(summary));
    }
    const originalTitle = cleanText(item.originalTitle);
    if (originalTitle && originalTitle !== cleanText(item.title)) {
      parts.push(`官方原文標題為「${originalTitle}」。`);
    }
    if (Array.isArray(item.translationWarnings) && item.translationWarnings.length) {
      parts.push("中文摘要待校訂，請核對官方原文。");
    }
    return parts.join("");
  }

  function scopeHeading(item) {
    if (item.category === "貨品") return "二、供應與工作範圍";
    if (String(item.category || "").includes("工程")) return "二、工程與工作範圍";
    return "二、服務與工作範圍";
  }

  function scopeBullets(item) {
    const bullets = [`採購標的：${cleanText(item.title) || "未載明"}。`];
    const documentSummary = cleanText(item.documentSummary)
      .replace(/^尚未擷取附件文字；以下僅為官方公告範疇摘要：/, "");
    const summary = stripSummaryPrefix(item, item.summary);
    if (
      documentSummary &&
      documentSummary !== cleanText(item.title) &&
      !summary.includes(documentSummary) &&
      !documentSummary.includes(summary)
    ) {
      bullets.push(`官方文件／公告摘要：${ensureSentence(excerpt(documentSummary, 220))}`);
    }
    const capabilities = Array.isArray(item.capabilities) ? item.capabilities.map(cleanText).filter(Boolean) : [];
    if (capabilities.length) bullets.push(`涉及能力：${capabilities.join("、")}。`);
    if (item.category === "貨品") {
      bullets.push("數量、規格、交付、安裝、測試、教育訓練與保固範圍，須依完整招標文件確認。");
    } else if (String(item.category || "").includes("工程")) {
      bullets.push("工程範圍、介面責任、工期、驗收與保固要求，須依完整招標文件確認。");
    } else {
      bullets.push("實際交付成果、人員資格、駐地安排與時程，須依完整需求規範確認。");
    }
    return bullets;
  }

  function qualificationText(item) {
    const qualifications = (Array.isArray(item.qualifications) ? item.qualifications : [])
      .map(cleanText)
      .filter(Boolean);
    let base = "公開清單未擷取到明確的廠商資格條文，請直接核對官方招標文件。";
    if (qualifications.length) {
      const selected = [];
      let length = 0;
      for (const qualification of qualifications) {
        if (selected.length && length + qualification.length > 340) break;
        selected.push(qualification);
        length += qualification.length;
      }
      base = selected.map(ensureSentence).join("");
      if (selected.length < qualifications.length) base += "其餘資格要求請核對官方文件。";
    }
    return `${base}投標前應確認投標資格、文件語言、保證、稅務、當地登記及利益衝突等要求。`;
  }

  function taiwanOpportunityText(item, companies) {
    const parts = [];
    let reason = cleanText(item.reason);
    if (String(item.category || "").includes("顧問") && /設備或產品供應/.test(reason)) {
      reason = "台灣相關顧問與專業服務團隊可評估參與；仍須確認資格、語言、駐地與聯合投標條款。";
    }
    if (reason) parts.push(ensureSentence(reason));
    const capabilities = Array.isArray(item.capabilities) ? item.capabilities.map(cleanText).filter(Boolean) : [];
    if (capabilities.length) parts.push(`台灣廠商可評估以${capabilities.join("、")}等能力切入，並視案件條件與當地或國際夥伴合作。`);
    const namedCompanies = (Array.isArray(companies) ? companies : [])
      .map(company => {
        const name = cleanText(company?.name);
        const role = cleanText(company?.role);
        return name ? `${name}${role ? `（${role}）` : ""}` : "";
      })
      .filter(Boolean);
    if (namedCompanies.length) {
      parts.push(`可評估接洽：${namedCompanies.join("、")}。名單僅依公開能力初步配對，不代表該公司已表達投標意願或符合本案全部資格。`);
    } else if (cleanText(item.noCompanyReason)) {
      parts.push(ensureSentence(item.noCompanyReason));
    }
    return parts.join("") || "請依完整招標文件評估台灣廠商供應、系統整合或合作切入方式。";
  }

  function announcementModel(item, context = {}) {
    const attachments = context.attachmentsById?.[item.id] || [];
    const companies = context.companySuggestionsById?.[item.id] || [];
    const links = [];
    const seenUrls = new Set();
    const addLink = (label, url) => {
      const cleanUrl = cleanText(url);
      if (!/^https?:\/\//i.test(cleanUrl) || seenUrls.has(cleanUrl)) return;
      seenUrls.add(cleanUrl);
      links.push({ label: cleanText(label) || "官方連結", url: cleanUrl });
    };
    addLink("CABEI 官方公告", context.sourceUrlForItem?.(item) || item.sourceUrl);
    attachments.forEach(file => addLink(file?.name || "官方附件", file?.url));

    const rawAccessText = String(item.documentAccessZh || "");
    const accessText = cleanText(rawAccessText);
    const accessParagraphs = [];
    if (accessText && !rawAccessText.includes("【待校訂")) {
      const accessUrls = accessText.match(/https?:\/\/[^\s，。；]+/gi) || [];
      accessUrls.forEach(url => addLink("官方文件取得入口", url.replace(/[)\]}]+$/, "")));
      const emails = [...new Set(accessText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])];
      if (emails.length) accessParagraphs.push(`聯絡電子郵件：${emails.join("、")}`);
      if (!accessUrls.length && !emails.length && accessText.length <= 300) {
        accessParagraphs.push(`官方文件取得方式：${accessText}`);
      }
    }

    return {
      id: item.id,
      process: cleanText(item.process),
      title: titleFor(item, context.procurementLabel),
      facts: [
        ["發布日期", chineseDate(item.published)],
        ["招標機構", cleanText(item.executor) || cleanText(context.defaultExecutor) || "未載明"],
        ["招標案號", cleanText(item.process) || "未載明"],
        ["採購類型", cleanText(item.category) || "未載明"],
        ["預算金額", amountText(item)],
        ["投標截止", context.deadlineText?.(item) || `${chineseDate(item.deadlineDate)}（確切時間及時區以正式招標文件為準）`],
        ["招標方式", cleanText(item.method) || "未載明"],
        ["投標語言", cleanText(item.language) || "公開清單未載明；以正式招標文件為準"],
        ["履約地點／期間", `${/未載明|區域/.test(cleanText(item.country)) ? "未載明" : cleanText(item.country) || "未載明"}；期間以正式招標文件為準`]
      ],
      sections: [
        { heading: "一、專案背景與商機說明", paragraphs: [backgroundText(item, context.defaultExecutor)] },
        { heading: scopeHeading(item), bullets: scopeBullets(item) },
        { heading: "三、投標廠商資格與商務重點", paragraphs: [qualificationText(item)] },
        { heading: "四、台灣廠商切入機會", paragraphs: [taiwanOpportunityText(item, companies)] },
        {
          heading: "五、官方文件",
          paragraphs: accessParagraphs,
          links
        }
      ]
    };
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function runProperties({ bold = false, size = 16, color = "000000", underline = false } = {}) {
    return `<w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Microsoft JhengHei" w:hAnsi="Arial"/>${bold ? "<w:b/>" : ""}<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${underline ? '<w:u w:val="single"/>' : ""}<w:lang w:eastAsia="zh-TW"/></w:rPr>`;
  }

  function textRun(text, options) {
    return `<w:r>${runProperties(options)}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
  }

  function paragraph(content, { align, before, after = 10, line = 221, size = 16, bold = false } = {}) {
    const spacing = [
      before === undefined ? "" : `w:before="${before}"`,
      after === undefined ? "" : `w:after="${after}"`,
      line === undefined ? "" : `w:line="${line}" w:lineRule="auto"`
    ].filter(Boolean).join(" ");
    const runs = Array.isArray(content) ? content.join("") : textRun(content, { size, bold });
    return `<w:p><w:pPr>${spacing ? `<w:spacing ${spacing}/>` : ""}${align ? `<w:jc w:val="${align}"/>` : ""}<w:rPr><w:lang w:eastAsia="zh-TW"/></w:rPr></w:pPr>${runs}</w:p>`;
  }

  function bulletParagraph(items) {
    const runs = [];
    items.forEach((item, index) => {
      if (index) runs.push(`<w:r>${runProperties({ size: 16 })}<w:br/></w:r>`);
      runs.push(textRun(`• ${item}`, { size: 16 }));
    });
    return paragraph(runs, { after: 10, line: 221 });
  }

  function factTable(facts) {
    const rows = facts.map(([label, value]) => `
      <w:tr><w:trPr><w:jc w:val="center"/></w:trPr>
        <w:tc><w:tcPr><w:tcW w:w="2013" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:vAlign w:val="center"/></w:tcPr>${paragraph([textRun(label, { bold: true, size: 16 })], { after: 0, line: 216 })}</w:tc>
        <w:tc><w:tcPr><w:tcW w:w="8561" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/><w:vAlign w:val="center"/></w:tcPr>${paragraph([textRun(value, { size: 16 })], { after: 0, line: 216 })}</w:tc>
      </w:tr>`).join("");
    return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr><w:tblGrid><w:gridCol w:w="2013"/><w:gridCol w:w="8561"/></w:tblGrid>${rows}</w:tbl>`;
  }

  function hyperlinkParagraph(link, relationshipId) {
    return paragraph([
      textRun(`${link.label}：`, { size: 16 }),
      `<w:hyperlink r:id="${relationshipId}">${textRun(link.url, { size: 16, color: "0563C1", underline: true })}</w:hyperlink>`
    ], { after: 10, line: 221 });
  }

  function buildDocumentXml(models, relationshipIdsByUrl) {
    const announcements = models.map((model, modelIndex) => {
      const parts = [
        paragraph([textRun("CABEI / 商機公告", { size: 17 })], { after: 20, line: undefined }),
        paragraph([textRun(model.title, { bold: true, size: 28 })], { align: "center", after: 60, line: undefined }),
        factTable(model.facts)
      ];
      model.sections.forEach(section => {
        parts.push(paragraph([textRun(section.heading, { bold: true, size: 19 })], { before: 30, after: 0, line: undefined }));
        (section.paragraphs || []).forEach(text => parts.push(paragraph(text, { after: 10, line: 221 })));
        if (section.bullets?.length) parts.push(bulletParagraph(section.bullets));
        (section.links || []).forEach(link => {
          parts.push(hyperlinkParagraph(link, relationshipIdsByUrl.get(link.url)));
        });
      });
      if (modelIndex < models.length - 1) {
        parts.push(`<w:p><w:pPr><w:spacing w:before="20" w:after="0"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>`);
      }
      return parts.join("");
    }).join("");

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${announcements}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="425" w:right="652" w:bottom="397" w:left="652" w:header="720" w:footer="720" w:gutter="0"/><w:cols w:space="720"/><w:docGrid w:linePitch="360"/></w:sectPr></w:body></w:document>`;
  }

  function buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Microsoft JhengHei" w:hAnsi="Arial"/><w:sz w:val="16"/><w:szCs w:val="16"/><w:lang w:val="zh-TW" w:eastAsia="zh-TW"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="10" w:line="221" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
  <w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>
  <w:style w:type="table" w:default="1" w:styleId="NormalTable"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
  <w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="NormalTable"/><w:uiPriority w:val="59"/><w:pPr><w:spacing w:after="0" w:line="216" w:lineRule="auto"/></w:pPr><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/></w:tblBorders></w:tblPr></w:style>
  <w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:basedOn w:val="DefaultParagraphFont"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style>
</w:styles>`;
  }

  const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function concatBytes(parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const output = new Uint8Array(total);
    let offset = 0;
    parts.forEach(part => {
      output.set(part, offset);
      offset += part.length;
    });
    return output;
  }

  function dosDateTime(date) {
    const year = Math.min(2107, Math.max(1980, date.getFullYear()));
    const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    return { dosDate, dosTime };
  }

  function zipStore(files, date = new Date()) {
    const { dosDate, dosTime } = dosDateTime(date);
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach(file => {
      const nameBytes = encoder.encode(file.name);
      const data = typeof file.data === "string" ? encoder.encode(file.data) : file.data;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint16(8, 0, true);
      local.setUint16(10, dosTime, true);
      local.setUint16(12, dosDate, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      local.setUint16(28, 0, true);
      localParts.push(new Uint8Array(local.buffer), nameBytes, data);

      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(8, 0x0800, true);
      central.setUint16(10, 0, true);
      central.setUint16(12, dosTime, true);
      central.setUint16(14, dosDate, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, data.length, true);
      central.setUint32(24, data.length, true);
      central.setUint16(28, nameBytes.length, true);
      central.setUint32(42, offset, true);
      centralParts.push(new Uint8Array(central.buffer), nameBytes);

      offset += 30 + nameBytes.length + data.length;
    });

    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return concatBytes([...localParts, ...centralParts, new Uint8Array(end.buffer)]);
  }

  function buildAnnouncementDocx(items, context = {}) {
    if (!Array.isArray(items) || !items.length) throw new Error("尚未選擇商機公告。");
    const models = items.map(item => announcementModel(item, context));
    const urls = [...new Set(models.flatMap(model => model.sections.flatMap(section => (section.links || []).map(link => link.url))))];
    const relationshipIdsByUrl = new Map(urls.map((url, index) => [url, `rId${index + 2}`]));
    const generatedAt = context.generatedAt instanceof Date ? context.generatedAt : new Date();
    const isoDate = generatedAt.toISOString();
    const documentRelationships = [
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
      ...urls.map(url => `<Relationship Id="${relationshipIdsByUrl.get(url)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(url)}" TargetMode="External"/>`)
    ].join("");

    return zipStore([
      {
        name: "[Content_Types].xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`
      },
      {
        name: "_rels/.rels",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`
      },
      { name: "word/document.xml", data: buildDocumentXml(models, relationshipIdsByUrl) },
      { name: "word/styles.xml", data: buildStylesXml() },
      {
        name: "word/_rels/document.xml.rels",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${documentRelationships}</Relationships>`
      },
      {
        name: "docProps/core.xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>CABEI 商機公告</dc:title><dc:creator>CABEI 台灣商機雷達</dc:creator><cp:lastModifiedBy>CABEI 台灣商機雷達</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${isoDate}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${isoDate}</dcterms:modified></cp:coreProperties>`
      },
      {
        name: "docProps/app.xml",
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>CABEI 台灣商機雷達</Application></Properties>`
      }
    ], generatedAt);
  }

  function announcementFilename(count, date = new Date(), procurementLabel = "") {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `CABEI_${procurementLabel}商機公告_${values.year}${values.month}${values.day}_${count}筆.docx`;
  }

  global.CabeiAnnouncementExport = {
    DOCX_MIME,
    announcementFilename,
    announcementModel,
    buildAnnouncementDocx,
    _test: { buildDocumentXml, crc32, zipStore }
  };
})(globalThis);
