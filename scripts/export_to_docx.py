import os
import json
import re
from datetime import datetime
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

TRANSCRIPT_PATH = r"C:\Users\natta\.gemini\antigravity\brain\3db8ddc6-f5ac-4c6f-a5c9-312d79f013cc\.system_generated\logs\transcript_full.jsonl"
DOCS_DIR = r"E:\gittest\gamimg_kwanjai\docs"
BRAIN_DIR = r"C:\Users\natta\.gemini\antigravity\brain\3db8ddc6-f5ac-4c6f-a5c9-312d79f013cc"

def set_cell_shading(cell, color_hex):
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def format_thai_date(iso_str):
    if not iso_str:
        return ""
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        months = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
        # Bangkok is UTC+7
        # simple hour adjustment
        return f"{dt.day} {months[dt.month]} {dt.year + 543} {dt.hour:02d}:{dt.minute:02d} น."
    except Exception:
        return iso_str

def add_styled_paragraph(doc, text, style='Normal', space_after=6, space_before=0, font_size=11, bold=False, italic=False, color=None):
    p = doc.add_paragraph(style=style)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.line_spacing = 1.15
    run = p.add_run(text)
    run.font.name = 'Calibri'
    run.font.size = Pt(font_size)
    run.font.bold = bold
    run.font.italic = italic
    if color:
        run.font.color.rgb = color
    return p

def build_chat_docx():
    print("Reading transcript...")
    messages = []
    with open(TRANSCRIPT_PATH, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                data = json.loads(line)
                mtype = data.get('type')
                if mtype == 'USER_INPUT':
                    raw = data.get('content', '')
                    user_text = raw
                    req_match = re.search(r'<USER_REQUEST>([\s\S]*?)</USER_REQUEST>', raw)
                    if req_match:
                        user_text = req_match.group(1).strip()
                    
                    media_matches = re.findall(r'- (C:[^\n\r]+\.(?:jpg|png|jpeg))', raw, re.IGNORECASE)
                    media_info = ", ".join(os.path.basename(m) for m in media_matches) if media_matches else ""
                    
                    messages.append({
                        'role': 'user',
                        'time': data.get('created_at'),
                        'text': user_text,
                        'media': media_info
                    })
                elif mtype == 'PLANNER_RESPONSE' and data.get('content') and data.get('content').strip():
                    messages.append({
                        'role': 'assistant',
                        'time': data.get('created_at'),
                        'text': data.get('content').strip()
                    })
            except Exception:
                pass

    print(f"Total messages to process: {len(messages)}")

    doc = docx.Document()
    
    # Page setup
    sections = doc.sections
    for s in sections:
        s.top_margin = Inches(0.8)
        s.bottom_margin = Inches(0.8)
        s.left_margin = Inches(0.8)
        s.right_margin = Inches(0.8)

    # Title
    t_para = doc.add_paragraph()
    t_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    t_para.paragraph_format.space_before = Pt(0)
    t_para.paragraph_format.space_after = Pt(4)
    trun = t_para.add_run("💬 บันทึกประวัติการสนทนาและการพัฒนาฉบับเต็ม\n(Full Chat Transcript)")
    trun.font.name = 'Calibri'
    trun.font.size = Pt(20)
    trun.font.bold = True
    trun.font.color.rgb = RGBColor(30, 41, 59)

    sub_para = doc.add_paragraph()
    sub_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub_para.paragraph_format.space_after = Pt(14)
    srun = sub_para.add_run("โครงการ: จักรยานไฟฟ้า 3D วิศวกรรมไฟฟ้า (Gaming Kwanjai)\nบันทึกครบถ้วน 161 ข้อความ ระหว่างวันที่ 8 - 12 พฤศจิกายน 2569")
    srun.font.name = 'Calibri'
    srun.font.size = Pt(11)
    srun.font.italic = True
    srun.font.color.rgb = RGBColor(100, 116, 139)

    user_turn = 1
    for msg in messages:
        is_user = msg['role'] == 'user'
        time_str = format_thai_date(msg['time'])
        
        # Create a single cell table for clean card layout
        tbl = doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        tbl.autofit = False
        tbl.columns[0].width = Inches(6.8)
        cell = tbl.cell(0, 0)
        set_cell_margins(cell, top=120, bottom=120, left=180, right=180)

        cp = cell.paragraphs[0]
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after = Pt(4)

        if is_user:
            set_cell_shading(cell, "F1F5F9") # Slate 100
            
            hrun = cp.add_run(f"👤 ผู้ใช้ (User) — ข้อความที่ #{user_turn}")
            hrun.font.name = 'Calibri'
            hrun.font.bold = True
            hrun.font.size = Pt(11)
            hrun.font.color.rgb = RGBColor(15, 23, 42)
            
            if time_str:
                trun = cp.add_run(f"   (🕒 {time_str})\n")
                trun.font.name = 'Calibri'
                trun.font.size = Pt(9.5)
                trun.font.color.rgb = RGBColor(100, 116, 139)
            else:
                cp.add_run("\n")

            body_p = cell.add_paragraph()
            body_p.paragraph_format.space_before = Pt(2)
            body_p.paragraph_format.space_after = Pt(2)
            brun = body_p.add_run(msg['text'])
            brun.font.name = 'Calibri'
            brun.font.size = Pt(10.5)
            brun.font.color.rgb = RGBColor(30, 41, 59)

            if msg.get('media'):
                mp = cell.add_paragraph()
                mp.paragraph_format.space_before = Pt(2)
                mp.paragraph_format.space_after = Pt(0)
                mrun = mp.add_run(f"📎 แนบรูปภาพ: {msg['media']}")
                mrun.font.name = 'Calibri'
                mrun.font.size = Pt(9)
                mrun.font.italic = True
                mrun.font.color.rgb = RGBColor(2, 132, 199)

            user_turn += 1
        else:
            set_cell_shading(cell, "F8FAFC") # Slate 50
            
            hrun = cp.add_run("🤖 Kwanjai AI Agent (Antigravity)")
            hrun.font.name = 'Calibri'
            hrun.font.bold = True
            hrun.font.size = Pt(11)
            hrun.font.color.rgb = RGBColor(3, 105, 161)
            
            if time_str:
                trun = cp.add_run(f"   (🕒 {time_str})\n")
                trun.font.name = 'Calibri'
                trun.font.size = Pt(9.5)
                trun.font.color.rgb = RGBColor(100, 116, 139)
            else:
                cp.add_run("\n")

            # Split assistant message lines
            lines = msg['text'].split('\n')
            in_code = False
            code_lines = []

            for line in lines:
                if line.strip().startswith('```'):
                    if in_code:
                        # Flush code block
                        codep = cell.add_paragraph()
                        codep.paragraph_format.space_before = Pt(2)
                        codep.paragraph_format.space_after = Pt(4)
                        crun = codep.add_run('\n'.join(code_lines))
                        crun.font.name = 'Consolas'
                        crun.font.size = Pt(8.5)
                        crun.font.color.rgb = RGBColor(30, 41, 59)
                        in_code = False
                        code_lines = []
                    else:
                        in_code = True
                        code_lines = []
                    continue

                if in_code:
                    code_lines.append(line)
                    continue

                # Normal line
                stripped = line.strip()
                if not stripped:
                    continue

                lp = cell.add_paragraph()
                lp.paragraph_format.space_before = Pt(1)
                lp.paragraph_format.space_after = Pt(3)

                if stripped.startswith('### '):
                    lrun = lp.add_run(stripped[4:])
                    lrun.font.name = 'Calibri'
                    lrun.font.bold = True
                    lrun.font.size = Pt(11)
                    lrun.font.color.rgb = RGBColor(15, 23, 42)
                elif stripped.startswith('## '):
                    lrun = lp.add_run(stripped[3:])
                    lrun.font.name = 'Calibri'
                    lrun.font.bold = True
                    lrun.font.size = Pt(12)
                    lrun.font.color.rgb = RGBColor(15, 23, 42)
                elif stripped.startswith('# '):
                    lrun = lp.add_run(stripped[2:])
                    lrun.font.name = 'Calibri'
                    lrun.font.bold = True
                    lrun.font.size = Pt(13)
                    lrun.font.color.rgb = RGBColor(15, 23, 42)
                elif stripped.startswith('* ') or stripped.startswith('- '):
                    lp.paragraph_format.left_indent = Inches(0.2)
                    bullet_text = stripped[2:]
                    lrun = lp.add_run("• " + bullet_text)
                    lrun.font.name = 'Calibri'
                    lrun.font.size = Pt(10)
                    lrun.font.color.rgb = RGBColor(51, 65, 85)
                else:
                    lrun = lp.add_run(line)
                    lrun.font.name = 'Calibri'
                    lrun.font.size = Pt(10)
                    lrun.font.color.rgb = RGBColor(51, 65, 85)

        # Space between messages
        sep_p = doc.add_paragraph()
        sep_p.paragraph_format.space_before = Pt(0)
        sep_p.paragraph_format.space_after = Pt(6)

    out_path = os.path.join(DOCS_DIR, "FULL_CHAT_TRANSCRIPT.docx")
    brain_path = os.path.join(BRAIN_DIR, "FULL_CHAT_TRANSCRIPT.docx")
    
    print(f"Saving to {out_path}...")
    doc.save(out_path)
    
    import shutil
    shutil.copyfile(out_path, brain_path)
    print(f"Saved Native docx to: {out_path}")
    print(f"Copied to Brain Artifact: {brain_path}")

def build_manual_docx():
    manual_md = os.path.join(DOCS_DIR, "HANDOVER_MANUAL.md")
    if not os.path.exists(manual_md):
        print(f"Manual not found: {manual_md}")
        return

    print("Building Handover Manual docx...")
    with open(manual_md, 'r', encoding='utf-8') as f:
        content = f.read()

    doc = docx.Document()
    for s in doc.sections:
        s.top_margin = Inches(0.8)
        s.bottom_margin = Inches(0.8)
        s.left_margin = Inches(0.8)
        s.right_margin = Inches(0.8)

    lines = content.split('\n')
    in_code = False
    code_lines = []

    for line in lines:
        if line.strip().startswith('```'):
            if in_code:
                p = doc.add_paragraph()
                p.paragraph_format.space_before = Pt(2)
                p.paragraph_format.space_after = Pt(4)
                p.paragraph_format.left_indent = Inches(0.2)
                run = p.add_run('\n'.join(code_lines))
                run.font.name = 'Consolas'
                run.font.size = Pt(8.5)
                run.font.color.rgb = RGBColor(30, 41, 59)
                in_code = False
                code_lines = []
            else:
                in_code = True
                code_lines = []
            continue

        if in_code:
            code_lines.append(line)
            continue

        stripped = line.strip()
        if not stripped:
            continue

        if stripped.startswith('# '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(12)
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run(stripped[2:])
            run.font.name = 'Calibri'
            run.font.size = Pt(18)
            run.font.bold = True
            run.font.color.rgb = RGBColor(15, 23, 42)
        elif stripped.startswith('## '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
            run = p.add_run(stripped[3:])
            run.font.name = 'Calibri'
            run.font.size = Pt(14)
            run.font.bold = True
            run.font.color.rgb = RGBColor(3, 105, 161)
        elif stripped.startswith('### '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(8)
            p.paragraph_format.space_after = Pt(3)
            run = p.add_run(stripped[4:])
            run.font.name = 'Calibri'
            run.font.size = Pt(12)
            run.font.bold = True
            run.font.color.rgb = RGBColor(51, 65, 85)
        elif stripped.startswith('* ') or stripped.startswith('- '):
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.left_indent = Inches(0.2)
            run = p.add_run("• " + stripped[2:])
            run.font.name = 'Calibri'
            run.font.size = Pt(10.5)
            run.font.color.rgb = RGBColor(51, 65, 85)
        else:
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(3)
            run = p.add_run(line)
            run.font.name = 'Calibri'
            run.font.size = Pt(10.5)
            run.font.color.rgb = RGBColor(51, 65, 85)

    out_path = os.path.join(DOCS_DIR, "HANDOVER_MANUAL.docx")
    brain_path = os.path.join(BRAIN_DIR, "HANDOVER_MANUAL.docx")
    doc.save(out_path)
    import shutil
    shutil.copyfile(out_path, brain_path)
    print(f"Saved Handover Manual docx to: {out_path}")

if __name__ == "__main__":
    build_chat_docx()
    build_manual_docx()

