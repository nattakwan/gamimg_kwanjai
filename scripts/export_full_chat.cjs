const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');

const transcriptPath = 'C:\\Users\\natta\\.gemini\\antigravity\\brain\\3db8ddc6-f5ac-4c6f-a5c9-312d79f013cc\\.system_generated\\logs\\transcript_full.jsonl';
const outputHtml = path.resolve(__dirname, '../docs/FULL_CHAT_TRANSCRIPT.html');
const outputPdf = path.resolve(__dirname, '../docs/FULL_CHAT_TRANSCRIPT.pdf');
const outputDoc = path.resolve(__dirname, '../docs/FULL_CHAT_TRANSCRIPT.doc');
const brainPdf = 'C:\\Users\\natta\\.gemini\\antigravity\\brain\\3db8ddc6-f5ac-4c6f-a5c9-312d79f013cc\\FULL_CHAT_TRANSCRIPT.pdf';
const brainDoc = 'C:\\Users\\natta\\.gemini\\antigravity\\brain\\3db8ddc6-f5ac-4c6f-a5c9-312d79f013cc\\FULL_CHAT_TRANSCRIPT.doc';

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatThaiDate(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch (e) {
    return isoString;
  }
}

function markdownToHtml(md) {
  if (!md) return '';
  const lines = md.split('\n');
  let html = '';
  let inCode = false;
  let codeBuffer = [];
  let inList = false;
  let inTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inCode) {
        html += `<pre class="code-block"><code>${escapeHtml(codeBuffer.join('\n'))}</code></pre>\n`;
        inCode = false;
        codeBuffer = [];
      } else {
        inCode = true;
        codeBuffer = [];
      }
      continue;
    }

    if (inCode) {
      codeBuffer.push(line);
      continue;
    }

    if (inList && !line.match(/^(\*|-|\d+\.)\s/)) {
      html += '</ul>\n';
      inList = false;
    }

    if (inTable && !line.trim().startsWith('|')) {
      html += '</tbody></table></div>\n';
      inTable = false;
    }

    if (!line.trim()) {
      continue;
    }

    if (line.match(/^---+$/)) {
      html += '<hr class="bubble-divider" />\n';
      continue;
    }

    if (line.startsWith('# ')) {
      html += `<h2 class="bubble-h2">${inlineFormat(line.slice(2))}</h2>\n`;
      continue;
    }
    if (line.startsWith('## ')) {
      html += `<h3 class="bubble-h3">${inlineFormat(line.slice(3))}</h3>\n`;
      continue;
    }
    if (line.startsWith('### ')) {
      html += `<h4 class="bubble-h4">${inlineFormat(line.slice(4))}</h4>\n`;
      continue;
    }

    if (line.startsWith('> ')) {
      html += `<blockquote class="bubble-quote">${inlineFormat(line.slice(2))}</blockquote>\n`;
      continue;
    }

    if (line.trim().startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      if (cells.every(c => c.match(/^:?-+:?$/))) {
        continue;
      }
      if (!inTable) {
        inTable = true;
        html += '<div class="table-wrap"><table><thead><tr>';
        html += cells.map(c => `<th>${inlineFormat(c)}</th>`).join('');
        html += '</tr></thead><tbody>\n';
      } else {
        html += '<tr>' + cells.map(c => `<td>${inlineFormat(c)}</td>`).join('') + '</tr>\n';
      }
      continue;
    }

    const listMatch = line.match(/^(\*|-|\d+\.)\s+(.*)/);
    if (listMatch) {
      if (!inList) {
        html += '<ul>\n';
        inList = true;
      }
      html += `<li>${inlineFormat(listMatch[2])}</li>\n`;
      continue;
    }

    html += `<p>${inlineFormat(line)}</p>\n`;
  }

  if (inList) html += '</ul>\n';
  if (inTable) html += '</tbody></table></div>\n';

  return html;
}

function inlineFormat(text) {
  return text
    .replace(/\$\$([^$]+)\$\$/g, '<span class="math-expr"><code>$1</code></span>')
    .replace(/\$([^$]+)\$/g, '<span class="math-expr"><code>$1</code></span>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="link">$1</a>');
}

async function run() {
  const messages = [];
  const fileStream = fs.createReadStream(transcriptPath, { encoding: 'utf8' });
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const data = JSON.parse(line);

      if (data.type === 'USER_INPUT') {
        const raw = data.content || '';
        let userText = raw;
        const reqMatch = raw.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
        if (reqMatch) {
          userText = reqMatch[1].trim();
        }

        let mediaInfo = '';
        const mediaMatches = [...raw.matchAll(/- (C:[^\n\r]+\.(?:jpg|png|jpeg))/gi)];
        if (mediaMatches.length > 0) {
          mediaInfo = mediaMatches.map(m => path.basename(m[1])).join(', ');
        }

        messages.push({
          role: 'user',
          time: data.created_at,
          text: userText,
          mediaInfo,
        });
      } else if (data.type === 'PLANNER_RESPONSE' && data.content && data.content.trim()) {
        messages.push({
          role: 'assistant',
          time: data.created_at,
          text: data.content.trim(),
        });
      }
    } catch (e) {}
  }

  console.log(`Parsed ${messages.length} total chat entries.`);

  let chatHtml = '';
  let turnNumber = 1;

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const isUser = msg.role === 'user';
    const timeFormatted = formatThaiDate(msg.time);

    if (isUser) {
      chatHtml += `
      <div class="message-card user-card">
        <div class="card-header user-header">
          <div class="sender-info">
            <span class="avatar-badge user-badge">👤 ผู้ใช้ (User)</span>
            <span class="turn-pill">ข้อความที่ #${turnNumber}</span>
          </div>
          <span class="time-stamp">🕒 ${timeFormatted}</span>
        </div>
        <div class="card-body user-body">
          <p class="user-prompt-text">${escapeHtml(msg.text)}</p>
          ${msg.mediaInfo ? `<div class="attachment-box">📎 <strong>แนบรูปภาพ:</strong> ${escapeHtml(msg.mediaInfo)}</div>` : ''}
        </div>
      </div>
      `;
      turnNumber++;
    } else {
      const formattedContent = markdownToHtml(msg.text);
      chatHtml += `
      <div class="message-card assistant-card">
        <div class="card-header assistant-header">
          <div class="sender-info">
            <span class="avatar-badge assistant-badge">🤖 Antigravity AI (Assistant)</span>
          </div>
          <span class="time-stamp">🕒 ${timeFormatted}</span>
        </div>
        <div class="card-body assistant-body">
          ${formattedContent}
        </div>
      </div>
      `;
    }
  }

  const fullDocHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="th">
<head>
  <meta charset="UTF-8">
  <title>ประวัติการสนทนาฉบับเต็ม - โครงการ Gaming Kwanjai</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700;800&family=Sarabun:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4;
      margin: 15mm 14mm 18mm 14mm;
      @bottom-right {
        content: "หน้า " counter(page);
      }
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Sarabun', 'Segoe UI', Tahoma, sans-serif;
      font-size: 10.5pt;
      line-height: 1.6;
      color: #0f172a;
      background: #f8fafc;
      margin: 0;
      padding: 0;
    }

    .container {
      max-width: 900px;
      margin: 0 auto;
      padding: 20px 14px;
    }

    /* Cover / Top Banner */
    .title-banner {
      background: linear-gradient(135deg, #090d16 0%, #1e293b 100%);
      color: #ffffff;
      padding: 24px 26px;
      border-radius: 16px;
      margin-bottom: 24px;
      border-left: 6px solid #f59e0b;
      page-break-after: avoid;
    }

    .main-title {
      font-family: 'Chakra Petch', sans-serif;
      font-size: 18pt;
      font-weight: 800;
      color: #f8fafc;
      margin: 0 0 4px 0;
    }

    .subtitle {
      font-size: 10pt;
      color: #94a3b8;
      margin: 0 0 12px 0;
    }

    .badge-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .badge-pill {
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.2);
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 8.5pt;
      color: #e2e8f0;
      font-family: 'Chakra Petch', sans-serif;
    }

    /* Message Cards */
    .message-card {
      margin-bottom: 18px;
      border-radius: 14px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 6px rgba(0,0,0,0.03);
      overflow: hidden;
      page-break-inside: avoid;
    }

    .user-card {
      border-left: 5px solid #0284c7;
      background: #f8fafc;
    }

    .assistant-card {
      border-left: 5px solid #10b981;
      background: #ffffff;
    }

    .card-header {
      padding: 10px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #f1f5f9;
      background: #f8fafc;
    }

    .user-header {
      background: #f0f9ff;
    }

    .assistant-header {
      background: #f0fdf4;
    }

    .sender-info {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .avatar-badge {
      font-family: 'Chakra Petch', sans-serif;
      font-weight: 700;
      font-size: 9.5pt;
    }

    .user-badge {
      color: #0369a1;
    }

    .assistant-badge {
      color: #047857;
    }

    .turn-pill {
      background: #e0f2fe;
      color: #0369a1;
      font-size: 8pt;
      padding: 1px 6px;
      border-radius: 4px;
      font-weight: 700;
      font-family: 'Chakra Petch', sans-serif;
    }

    .time-stamp {
      font-size: 8.5pt;
      color: #64748b;
      font-family: 'JetBrains Mono', monospace;
    }

    .card-body {
      padding: 14px 18px;
      font-size: 10pt;
    }

    .user-prompt-text {
      font-weight: 600;
      color: #0f172a;
      font-size: 10.5pt;
      white-space: pre-wrap;
      margin: 0;
    }

    .attachment-box {
      margin-top: 8px;
      padding: 6px 10px;
      background: #e2e8f0;
      border-radius: 6px;
      font-size: 8.5pt;
      color: #334155;
    }

    /* Assistant Markdown Styling */
    .bubble-h2 {
      font-family: 'Chakra Petch', sans-serif;
      font-size: 13pt;
      color: #0369a1;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin: 16px 0 8px 0;
    }

    .bubble-h3 {
      font-family: 'Chakra Petch', sans-serif;
      font-size: 11.5pt;
      color: #0f172a;
      margin: 12px 0 6px 0;
    }

    .bubble-h4 {
      font-family: 'Chakra Petch', sans-serif;
      font-size: 10.5pt;
      color: #334155;
      margin: 8px 0 4px 0;
    }

    .bubble-quote {
      border-left: 3px solid #f59e0b;
      background: #fefce8;
      padding: 8px 12px;
      margin: 8px 0;
      border-radius: 0 6px 6px 0;
      font-size: 9.5pt;
      color: #854d0e;
    }

    .bubble-divider {
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 14px 0;
    }

    .code-block {
      background: #0f172a;
      color: #f1f5f9;
      padding: 10px 14px;
      border-radius: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8pt;
      overflow-x: auto;
      margin: 8px 0;
      line-height: 1.45;
    }

    .inline-code {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5pt;
      background: #f1f5f9;
      color: #0f172a;
      padding: 1px 4px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }

    .math-expr code {
      font-family: 'JetBrains Mono', monospace;
      background: #fef3c7;
      color: #92400e;
      padding: 1px 4px;
      border-radius: 4px;
      font-size: 8.5pt;
    }

    .link {
      color: #0284c7;
      text-decoration: none;
      font-weight: 600;
    }

    .table-wrap {
      overflow-x: auto;
      margin: 8px 0;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
    }

    th {
      background: #f1f5f9;
      color: #0f172a;
      font-family: 'Chakra Petch', sans-serif;
      padding: 6px 10px;
      border-bottom: 2px solid #cbd5e1;
      text-align: left;
    }

    td {
      padding: 6px 10px;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
    }

    tr:nth-child(even) td {
      background: #f8fafc;
    }

    ul, ol {
      margin: 4px 0 8px 0;
      padding-left: 20px;
    }

    li {
      margin-bottom: 3px;
    }

    p {
      margin: 4px 0 8px 0;
    }

    /* Print Break Utilities */
    @media print {
      body {
        background: #ffffff;
      }
      .container {
        padding: 0;
        max-width: 100%;
      }
      .message-card {
        box-shadow: none;
        border: 1px solid #cbd5e1;
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="title-banner">
      <h1 class="main-title">💬 บันทึกประวัติการสนทนาและการพัฒนาฉบับเต็ม (Full Chat Transcript)</h1>
      <p class="subtitle">โครงการ: จักรยานไฟฟ้า 3D วิศวกรรมไฟฟ้า (Battery Quest: Power Racing Academy - Gaming Kwanjai)</p>
      <div class="badge-row">
        <span class="badge-pill">บันทึกทั้งหมด: ${messages.length} ข้อความ</span>
        <span class="badge-pill">ช่วงเวลา: 8 - 12 พ.ย. 2026</span>
        <span class="badge-pill">ระบบ: Google Antigravity AI Assistant</span>
        <span class="badge-pill">ผลลัพธ์: สำเร็จสมบูรณ์ 100%</span>
      </div>
    </div>

    ${chatHtml}

    <div style="text-align: center; margin-top: 30px; font-size: 8.5pt; color: #94a3b8; font-family: 'Chakra Petch', sans-serif;">
      — สิ้นสุดบันทึกประวัติการสนทนาโครงการ Gaming Kwanjai —
    </div>
  </div>
</body>
</html>
`;

  fs.writeFileSync(outputHtml, fullDocHtml, 'utf8');
  console.log('Saved Full Chat HTML to:', outputHtml);

  // 1. Save as Microsoft Word (.doc) format (Word HTML standard)
  fs.writeFileSync(outputDoc, fullDocHtml, 'utf8');
  fs.copyFileSync(outputDoc, brainDoc);
  console.log('Saved Full Chat Word (.doc) to:', outputDoc);
  console.log('Copied Word (.doc) to Brain Artifact path:', brainDoc);

  // 2. Generate PDF via Headless Edge
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const fileUrl = 'file:///' + outputHtml.replace(/\\/g, '/');
  const edgeCmd = `"${edgePath}" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="${outputPdf}" "${fileUrl}"`;

  console.log('Converting Full Chat to PDF via Edge...');
  try {
    execSync(edgeCmd, { stdio: 'inherit' });
    console.log('Saved Full Chat PDF to:', outputPdf);
    fs.copyFileSync(outputPdf, brainPdf);
    console.log('Copied PDF to Brain Artifact path:', brainPdf);
  } catch (err) {
    console.error('Error converting PDF:', err.message);
  }
}

run().catch(console.error);

