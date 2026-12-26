# AI Model Delegation & Project Guidelines: Gaming Kwanjai

เอกสารข้อตกลงและเงื่อนไขการแบ่งงานระหว่างโมเดล AI ในโปรเจกต์จักรยานไฟฟ้า 3D (Gaming Kwanjai)

---

## 1. กลยุทธ์การแบ่งงานระหว่าง AI Models (New Model Delegation Strategy)

### 🧠 1.1 DeepSeek V4 Pro (3D Math, Spatial Coordinates, Kinematics & Deep Logic)
* **หน้าที่หลัก:**
  - **การปั้นโมเดล 3D แบบ Procedural (Three.js / Blender):** คำนวณพิกัด 3 แกน ($X, Y, Z$), ลำดับจุดหมุน (Pivot & Hierarchy), เส้นโค้ง Splines, รูปทรงเรขาคณิต (Geometries) สำหรับชิ้นส่วนจักรยาน, ชุดแฮนด์, ตะเกียบหน้า, ทรงผม, ร่างกายตัวละคร, และอุปกรณ์ห้องแล็บวงจรไฟฟ้า
  - **ระบบ Kinematics & Two-Bone Inverse Kinematics (IK):** การคำนวณสรีระนักปั่น (Pelvis heave/sway/roll/yaw, Torso effort bobbing & counter-roll, Head gaze stabilization, แขนงอตามแฮนด์เลี้ยว, ขาถีบตามบันได $360^\circ$)
  - **การคำนวณฟิสิกส์เชิงลึก (Physics & Math):** แรงต้านอากาศ ($F_{aero}$), แรงเสียดทานการกลิ้ง ($F_{roll}$), แรงต้านความชัน ($F_{slope}$), กราฟแรงบิดมอเตอร์และประสิทธิภาพตามแรงดัน ($5\text{V}, 12\text{V}, 24\text{V}$), อัตราการคายประจุแบตเตอรี่, คำนวณวงจรผสม/ขนาน/อนุกรม
  - **ตรรกะ AI คู่แข่ง (Competitor AI Strategy):** Dynamic Pacing, Rubber-banding, การดูดลมท้าย (Slipstream), การเข้าโค้งและหลบหลีก
  - **การแก้บั๊กซับซ้อนระดับสูง (Deep Debugging):** วิเคราะห์และแก้ปัญหา Memory leak ใน WebGL/Three.js, การกระตุกของเฟรมเรต, Buffer management, Race conditions

### ⚡ 1.2 DeepSeek V4.1 Flash (Medium — งานทั่วไป & Tab Autocomplete)
* **หน้าที่หลัก:**
  - **เติมโค้ดอัตโนมัติความเร็วสูง (High-Speed Tab Autocomplete):** ทำงานร่วมกับ Continue / Roo Code ใน IDE สำหรับงานเขียนโค้ดบรรทัดต่อบรรทัดแบบเรียลไทม์
  - **งานทั่วไป & TypeScript Types / Interfaces:** นิยาม Data Structures, Configs, Game state models, Constants, Utility & Helper Functions, ปรับแต่งสี/Tailwind CSS และ Unit Tests

### 🤖 1.3 ChatGPT / Codex (`gpt-6.3-astra`) & Gemini (Antigravity IDE)
* **ChatGPT / Codex (`gpt-6.3-astra` via `multi-ai-bridge`):** ออกแบบสถาปัตยกรรมระบบ, สคริปต์ Blender 5.3 (`bpy`), และรีวิวโค้ด (`codex_review`)
* **Gemini (เลือกโมเดลใน Antigravity IDE โดยตรง):** Lead Orchestrator, วิเคราะห์ภาพ/หน้าจอจริง (Vision), รวมโค้ด, ทดสอบ, และปรับปรุง Frontend UI

---

## 2. การตั้งค่าสิ่งแวดล้อม (Environment & Keys)
* `DEEPSEEK_API_KEY`: จัดเก็บใน `.env` และ Windows User Environment Variables
* คอนฟิกโมเดลสำหรับ Continue อยู่ที่ `.continue/config.json` โดยแบ่งเป็น `deepseek-v4-pro` (Thinking High สำหรับงาน 3D/เขียนโปรแกรม) และ `deepseek-v4.1-flash` (Medium สำหรับงานทั่วไป/Autocomplete)

---

## 3. สภาพแวดล้อมการพัฒนา (Single-Machine Local Development)
* **พื้นที่พัฒนาหลัก:** `e:\gittest\gamimg_kwanjai`
* **สถานะโครงการข้ามเครื่อง:** ยกเลิกการซิงค์และใช้งานบนเครื่องมหาวิทยาลัยแล้ว เน้นการพัฒนา ทดสอบ และรันบนเครื่องนี้เครื่องเดียว (Local Workstation)
* ไม่จำเป็นต้องรันสคริปต์ซิงค์ OneDrive หรือ Chat Export/Import ก่อนจบงานอีกต่อไป ให้เน้นการพัฒนาฟีเจอร์ กราฟิก 3D และระบบเกมบนเครื่องนี้โดยตรง

---

## 4. กติกาการถามเลือก AI ก่อนเริ่มงาน (Mandatory AI Role Confirmation)
* ก่อนลงมือทำ **ทุกงาน** (รวมถึงงานปรับแก้ย่อย งานปั้น Blender หรือการปรับ UI) ให้ถามผู้ใช้ก่อนทุกครั้งผ่าน `ask_question` ว่าจะใช้ AI ตัวไหนทำหน้าที่อะไร เว้นแต่ผู้ใช้ระบุไว้ชัดเจนในข้อความนั้นแล้ว


