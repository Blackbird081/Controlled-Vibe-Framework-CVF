# CVF - Bắt Đầu Trong 5 Phút

Chưa biết viết mã? Bấm đúp `Start-CVF-Web.cmd` trong thư mục CVF để mở Web, rồi xem [Cài CVF trên máy của bạn](http://127.0.0.1:3000/help/setup). For the English launcher, use `Start-CVF-Web-EN.cmd`.

Text Encoding Exception: this existing user-facing guide intentionally uses
Vietnamese text.

[🇬🇧 English guides](guides/) | 🇻🇳 Tiếng Việt

> **Vibe coding có kiểm soát. An toàn và có thể quản lý, đồng thời cân nhắc tốc độ và chi phí.**
>
> **[Nguyên tắc phân công của CVF](reference/CVF_POSITIONING.md#how-people-agents-and-tools-share-the-work)** áp dụng cho Core, Workspace và mọi dự án.
>
> Công cụ thực hiện những việc có thể xác định bằng thuật toán và kiểm chứng bằng dữ liệu. Agent tập trung vào những việc cần hiểu ngữ cảnh, suy luận và phán đoán. Con người giữ quyền quyết định mục tiêu, giới hạn và những đánh đổi quan trọng về nghiệp vụ.
>
> **🎯 Mục tiêu:** Giúp bạn hiểu và chạy được CVF project đầu tiên trong 5 phút
>
> **Mới với CVF?** Đọc [Quick Orientation](guides/CVF_QUICK_ORIENTATION.md) trước (tổng quan và ví dụ giao AI việc code). Lối vào cũ: [CVF_INTERNAL_USER_GUIDE](reference/CVF_INTERNAL_USER_GUIDE.md).

---

## 🧭 Workspace Rule (Mandatory)

CVF root chỉ dùng để bảo trì framework.  
Không mở/không build project sản phẩm trực tiếp trong thư mục gốc CVF.
Ngày áp dụng: 2026-03-02.

Sử dụng workspace tách riêng theo mô hình sibling:

```text
D:\Work\
  .Controlled-Vibe-Framework-CVF\   # CVF core (shared hoặc cloned)
  Trading-Tools\                    # project A
  My-Next-Project\                  # project B
```

Tiền tố `.` cho folder CVF core là quy ước cách ly để tránh sửa nhầm, không bắt buộc chế độ hidden.
Chi tiết enforcement: [CVF_WORKSPACE_ISOLATION_GUARD.md](../governance/toolkit/05_OPERATION/CVF_WORKSPACE_ISOLATION_GUARD.md).

### Bootstrap nhanh cho project mới (Khuyến nghị)

Dùng script bootstrap để chuẩn hóa workspace sibling cho mọi project downstream:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\new-cvf-workspace.ps1 `
  -WorkspaceRoot "D:\CVF-Workspace" `
  -ProjectName "Trading-Tools" `
  -ProjectRepo "https://github.com/Blackbird081/Trading-Tools.git"
```

Kết quả:

- `D:\CVF-Workspace\.Controlled-Vibe-Framework-CVF`
- `D:\CVF-Workspace\Trading-Tools`
- `D:\CVF-Workspace\Trading-Tools.code-workspace` (terminal mặc định vào project)
- `D:\CVF-Workspace\Trading-Tools\AGENTS.md`
- `D:\CVF-Workspace\Trading-Tools\.cvf\manifest.json`
- `D:\CVF-Workspace\Trading-Tools\.cvf\policy.json`
- `D:\CVF-Workspace\Trading-Tools\docs\CVF_BOOTSTRAP_LOG_YYYYMMDD.md`
- `D:\CVF-Workspace\Trading-Tools\docs\catalog\ARTIFACT_REGISTRY.json` / `MODULE_REGISTRY.json` (governed catalog sources of truth, closed schemas under `docs\catalog\schemas\`)
- `D:\CVF-Workspace\Trading-Tools\docs\INDEX.md` / `docs\catalog\MODULE_CATALOG.md` (generated views - do not hand-edit; regenerate with the catalog manager below)
- `D:\CVF-Workspace\Trading-Tools\scripts\manage_cvf_downstream_catalog.ps1` (executable catalog manager: `-Check` / `-Write`)
- `D:\CVF-Workspace\New-CVF-Governed-Project.ps1` (wrapper: bootstrap + doctor + gate in one command)
- `D:\CVF-Workspace\Run-CVF-NewProject-Enforcement.ps1` (wrapper: workspace-wide enforcement gate)
- `D:\CVF-Workspace\CVF_WORKSPACE_USER_GUIDE.md` / `CVF_WORKSPACE_HUONG_DAN_SU_DUNG.md` (workspace-root guides, EN and VI)

Kiểm tra agent-enforcement artifacts (bao gồm governed downstream catalog khi có):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check_cvf_workspace_agent_enforcement.ps1 `
  -ProjectPath "D:\CVF-Workspace\Trading-Tools"
```

Kiểm tra riêng catalog (Artifact Registry / Module Registry / generated views):

```powershell
powershell -ExecutionPolicy Bypass -File "D:\CVF-Workspace\Trading-Tools\scripts\manage_cvf_downstream_catalog.ps1" -Check
```

**Cài lần đầu** (workspace chưa có `.Controlled-Vibe-Framework-CVF`): lệnh
bootstrap ở trên clone public repo vào đó; lúc này chưa dự án nào phụ thuộc.
Nếu thư mục đã có, lệnh bootstrap dùng Core đang có và không chuyển nó sang
commit khác.

**Cập nhật Core dùng chung:** Core này dùng chung cho mọi dự án trong
workspace. Core cũ, lệch history hay bị báo là chậm hơn remote đều không phải
là quyền cập nhật: hãy báo chủ workspace. Cập nhật làm dừng mọi dự án đang ghim
commit hiện tại cho tới khi ghim của dự án đó được đổi; chủ dự án quyết định
cho từng dự án, dự án đang ngủ giữ nguyên ghim. Lệnh cập nhật đòi mỗi dự án
phụ thuộc phải có tên trong danh sách đổi ghim hoặc danh sách ở lại, kèm commit
đích mong đợi; danh sách chỉ ghi lại quyết định, không cấp quyền. Quy trình đầy
đủ: [Update Flow](reference/CVF_WORKSPACE_RULES.md#update-flow).

Doctor kiểm tra enforcement artifacts, public bootstrap kit, đúng public
remote và freshness so với `origin/main`. Live governance proof vẫn là gate
riêng.

### Tiếp tục sau khi clone sang máy khác

Với chính repo CVF, chạy lệnh sau ngay sau fresh clone, trước khi agent bắt đầu
công việc:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\initialize_cvf_repository_clone.ps1
```

Với project downstream đã được CVF bootstrap, chạy initializer nằm trong chính
project:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\initialize_cvf_clone.ps1
```

Initializer sẽ dựng hoặc kiểm tra CVF core sibling từ public Git remote, kiểm
tra commit pin có thể truy xuất từ `origin/main`, tạo local binding bị Git
ignore, rồi chạy workspace doctor. Vì vậy Git chỉ lưu repository URL, commit và
đường dẫn tương đối; đường dẫn tuyệt đối của từng máy không trở thành source of
truth.

Mốc W113 đã chứng minh luồng project downstream thật đầu tiên với live API-backed governance evidence: [W113-T1 First Downstream Project Proof](roadmaps/CVF_W113_T1_FIRST_DOWNSTREAM_PROJECT_PROOF_ROADMAP_2026-04-22.md).

---

## 📖 10 Thuật Ngữ Cần Biết

CVF dùng một số từ chuyên biệt trong tài liệu nội bộ và governance. Dưới đây là bản dịch nhanh dành cho người mới:

| Thuật ngữ | Nghĩa đơn giản |
| --- | --- |
| **Guard** | Kiểm soát tự động — một rule được máy enforce, không phải người nhắc nhở |
| **Tranche** | Đợt triển khai nhỏ, có phạm vi rõ ràng — tương đương "sprint" hoặc "PR" trong dự án thường |
| **Wave** | Nhóm nhiều tranche liên quan, cùng mục tiêu lớn (ví dụ: Wave memory, Wave provider) |
| **Closure** | Trạng thái "đã đóng và xác nhận" — một tranche có đủ bằng chứng, không cần làm lại |
| **Receipt** | Bằng chứng thực thi — file ghi lại AI đã làm gì, kết quả gì, ai phê duyệt |
| **GC-xxx** | Governance Control số xxx — một rule cụ thể trong hệ thống kiểm soát CVF (ví dụ: GC-023 giới hạn kích thước file) |
| **Packet** | Bộ tài liệu gắn kết nhau: baseline + work order + completion review |
| **Lane** | Nhánh công việc song song — ví dụ Lane D (provider), Lane F (UX noncoder) |
| **Handoff** | File bàn giao giữa các phiên làm việc của agent — giống như "context brief" |
| **Phase gate** | Điểm kiểm tra bắt buộc trước khi chuyển sang giai đoạn tiếp theo |

> Các thuật ngữ này được dùng chính xác và nhất quán trong tài liệu nội bộ CVF.
> Đây chỉ là bản dịch tham khảo nhanh — không dùng trong governance artifacts.

---

## 🚦 Bạn Là Ai?

Chọn đường đi phù hợp với bạn:

<table>
<tr>
<td width="25%" align="center">

### 👤 Solo Dev

Bạn muốn học CVF<br>cho dự án cá nhân

**[→ Bắt đầu](#-solo-developer---5-phút)**

</td>
<td width="25%" align="center">

### 👥 Small Team

Team 2-5 người<br>cần collaboration

**[→ Team Setup](#-small-team---15-phút)**

</td>
<td width="25%" align="center">

### 🏢 Enterprise

Production deployment<br>với governance đầy đủ

**[→ Enterprise](#-enterprise---30-phút)**

</td>
<td width="25%" align="center">

### 🛠️ Contributor

Muốn contribute<br>vào CVF

**[→ Dev Guide](#%EF%B8%8F-contributors)**

</td>
</tr>
</table>

---

## 👤 Solo Developer - 5 Phút

### Step 1: Hiểu CVF Là Gì (2 phút đọc)

**CVF giúp bạn kiểm soát AI coding mà không cần micromanage.**

#### Vấn Đề CVF Giải Quyết

Khi bạn dùng AI (ChatGPT/Claude/Copilot) để code:

- ❌ AI viết code bạn không hiểu
- ❌ Code thiếu error handling
- ❌ Security vulnerabilities
- ❌ Không có documentation
- ❌ Technical debt tích tụ

#### CVF Solution: Controlled Execution Loop

```
INTAKE → DESIGN → SPEC → WORK ORDER → BUILD → REVIEW → FREEZE
  ↓        ↓       ↓         ↓          ↓        ↓        ↓
Scope     Plan   Contract  Authority   Execute  Validate  Close
```

**Nguyên tắc vàng:** AI là executor, BẠN là decision maker.

**Bằng chứng governance:** nếu bạn muốn công bố rằng CVF kiểm soát AI/Agent thật, phải chạy live API-backed gate:

```bash
python scripts/run_cvf_release_gate_bundle.py --json
```

Mock chỉ dùng để kiểm UI/routing/static badges, không dùng làm bằng chứng governance.

### Step 2: Chạy Ví Dụ Đầu Tiên (3 phút)

#### Option A: Web UI (CVF Core Only)

Lưu ý: phần này để chạy CVF framework UI.  
Project downstream phải đặt ở workspace sibling riêng, không làm trực tiếp trong CVF root.

```bash
# Clone repo (CVF core)
git clone https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git
cd Controlled-Vibe-Framework-CVF

# Start web UI
cd EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web
npm install
npm run dev

# Open browser: http://localhost:3000
```

Console vận hành governance: mở `http://localhost:3000/governance/operations`.
Console này chỉ chạy các job governance được allowlist, hiển thị receipt đã redaction, và dùng cost/quota preflight cục bộ trước các live provider call. Policy nằm tại `.cvf/config/cost-quota-policy.json`; audit cục bộ nằm dưới `.cvf/runtime/`. Đây là cơ chế local-first để operator kiểm soát CVF, không phải yêu cầu đưa dữ liệu lên cloud.

**What to try:**

1. Click "Templates" → Chọn "Simple Todo App"
2. Fill form → Click "Generate"
3. See the canonical seven-stage breakdown
4. Export prompt to use with AI

#### Option B: Manual (Core CVF)

Đọc file này và làm theo:

- [v1.0/USAGE.md](../v1.0/USAGE.md) - Cách dùng CVF core
- [v1.0/phases/](../v1.0/phases/) - Chi tiết từng phase

### Step 3: Chọn Bước Tiếp Theo

Sau khi chạy được ví dụ đầu tiên:

- 📖 **Hiểu sâu hơn:** [Core Philosophy](concepts/core-philosophy.md)
- 🎯 **Build project thật:** [Tutorial: Your First Project](tutorials/first-project.md)
- 🧩 **Dùng Skills:** [Skill Library Guide](../EXTENSIONS/CVF_v1.5.2_SKILL_LIBRARY_FOR_END_USERS/README.md)
- ❓ **Có câu hỏi:** [Troubleshooting](cheatsheets/troubleshooting.md)

---

## 👥 Small Team - 15 Phút

### Prerequisites

- Node.js 18+
- Git
- 2-5 team members

### Step 1: Setup (5 phút)

```bash
# 1. Clone repo (CVF core)
git clone https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git
cd Controlled-Vibe-Framework-CVF

# 2. Install dependencies
cd EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web
npm install

# 3. Setup environment
cp .env.example .env
# Edit .env - add API keys if you need live governance proof

# 4. Start server
npm run dev
```

### Step 2: Team Onboarding (5 phút)

**Share với team:**

1. **Roles trong CVF:**
   - 🎯 **Project Owner:** Quyết định intent/scope (`INTAKE`)
   - 🎨 **Architect:** Design solution (`DESIGN`)
   - 🤖 **AI Executor:** Generate code (`BUILD`)
   - ✅ **Reviewer / Governor:** Validate rồi đóng lại (`REVIEW` → `FREEZE`)

2. **Workflow:**

   ```
   Owner scopes → Architect designs → AI builds → Reviewer validates → Governor closes
   ```

3. **Tools:**
   - Web UI: Templates & Skills
   - Governance Toolkit: Phase gates, risk control
   - [End-user form index](../governance/skill-library/registry/user-skills/INDEX.md) and [agent packages](../docs/reference/agent_system_skills/generated/skill-index.json)

### Step 3: First Team Project (5 phút)

**Run a sample project together:**

1. Owner: Pick a template (e.g., "API Backend")
2. Architect: Customize design requirements
3. AI: Generate code using exported prompt
4. Reviewer: Use CVF checklist to validate

**Checklist location:** [governance/toolkit/](../governance/toolkit/)

### Next Steps for Teams

- 📋 [Team Collaboration Guide](guides/team-setup.md)
- 🔐 [Governance Setup](concepts/governance-model.md)
- 🔄 [CI/CD Integration](../EXTENSIONS/CVF_v1.3_IMPLEMENTATION_TOOLKIT/)
- 📊 [Track Metrics](guides/team-setup.md#metrics)

---

## 🏢 Enterprise - 30 Phút

### Phase 1: Assessment (10 phút)

**Evaluate if CVF fits your needs:**

✅ **Good Fit:**

- Using AI for development already
- Need governance & control
- Want reusable skill library
- Need audit trails

❌ **Not Yet:**

- Don't use AI coding
- Pure waterfall process
- No bandwidth for new tools

**Read:** [Enterprise Guide](guides/enterprise.md)

### Phase 2: Pilot Setup (10 phút)

**Start small - 1 team, 1 project:**

```bash
# 1. Set up infrastructure
# - Deploy web UI to internal server
# - Configure SSO/SAML if needed
# - Set up PostgreSQL for persistence

# 2. Configure governance
# - Edit governance/toolkit/02_POLICY/CVF_MASTER_POLICY.md
# - Set risk levels per phase
# - Define approval workflows

# 3. Train pilot team
# - Run CVF workshop (2 hours)
# - Assign roles
# - Start first project
```

### Phase 3: Measure & Scale (10 phút)

**Key Metrics:**

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Code Quality | 20% ↑ | SonarQube scores |
| Security Issues | 30% ↓ | Vulnerability scans |
| Dev Velocity | 15% ↑ | Story points/sprint |
| AI Code Reuse | 40%+ | Skill usage analytics |

**Scaling:**

1. Pilot success → Expand to 3 teams
2. 3 teams success → Company-wide rollout
3. Continuous improvement based on metrics

### Enterprise Resources

- 🏢 [Enterprise Deployment](guides/enterprise.md#deployment)
- 🔐 [Security & Compliance](guides/enterprise.md#security)
- 📊 [Governance Dashboard](../governance/toolkit/)
- 🎓 [Training Materials](guides/enterprise.md#training)

---

## 🛠️ Contributors

### Want to Contribute?

**We welcome:**

- 📖 Documentation improvements
- 🐛 Bug fixes
- ✨ New features
- 🧩 New skills for library
- 🌐 Translations

### Quick Start

```bash
# 1. Fork & clone
git clone https://github.com/YOUR_USERNAME/Controlled-Vibe-Framework-CVF.git
cd Controlled-Vibe-Framework-CVF

# 2. Create branch
git checkout -b feature/your-feature-name

# 3. Make changes

# 4. Run tests
npm test

# 5. Submit PR
git push origin feature/your-feature-name
# Then create PR on GitHub
```

### Contribution Guidelines

- Read: [CONTRIBUTING.md](../v1.0/CONTRIBUTING.md)
- Code style: [Contributing Guide](../v1.0/CONTRIBUTING.md)
- Skill creation: [Custom Skills Tutorial](tutorials/custom-skills.md)

### Get Help

- 💬 [Discord](https://discord.gg/cvf) - Real-time chat
- 🐛 [GitHub Issues](https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF/issues)
- 📧 Email: <contribute@cvf.io>

---

## 🗺️ Learning Paths

### Path 1: Core Concepts (1-2 hours)

1. [Core Philosophy](concepts/core-philosophy.md) - 15 mins
2. [Controlled Execution Loop](concepts/controlled-execution-loop.md) - 20 mins
3. [Governance Model](concepts/governance-model.md) - 25 mins
4. [Skill System](concepts/skill-system.md) - 20 mins

### Path 2: Hands-On Tutorials (2-4 hours)

1. [First Project](tutorials/first-project.md) - 30 mins
2. [Using Web UI](tutorials/web-ui-setup.md) - 45 mins
3. [Agent Platform](tutorials/agent-platform.md) - 60 mins
4. [Custom Skills](tutorials/custom-skills.md) - 90 mins

### Path 3: Deep Dives (ongoing)

- [Governance Toolkit](../governance/toolkit/) - Comprehensive
- [Browse reusable forms for end users](../governance/skill-library/registry/user-skills/INDEX.md)
- [Version History](concepts/version-evolution.md) - Evolution
- [Architecture](reference/CVF_ARCHITECTURE_DIAGRAMS.md) - Technical specs

---

## 🆘 Need Help?

### Quick Answers

**"Which version should I use?"**
→ See: [Version Picker](cheatsheets/version-picker.md)

**"Setup not working?"**
→ See: [Troubleshooting](cheatsheets/troubleshooting.md)

**"Don't understand governance?"**
→ See: [Governance 101](concepts/governance-model.md)

**"Can't find the right skill?"**
→ See: [Skill Browser](../EXTENSIONS/CVF_v1.5.2_SKILL_LIBRARY_FOR_END_USERS/)

### Support Channels

1. 🔍 [Search Documentation](GET_STARTED.md)
2. 📚 [Troubleshooting](cheatsheets/troubleshooting.md)
3. 🐛 [Browse Issues](https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF/issues)
4. 💬 [Ask on Discord](https://discord.gg/cvf)
5. ✉️ [Email Support](mailto:support@cvf.io)

**Response Times:**

- Discord: Usually <2 hours
- GitHub: Usually <24 hours
- Email: Usually <48 hours

---

## 📚 Comprehensive Docs

| Category | Link |
|----------|------|
| **Guides** | [Solo Dev](guides/solo-developer.md) · [Team](guides/team-setup.md) · [Enterprise](guides/enterprise.md) |
| **Tutorials** | [First Project](tutorials/first-project.md) · [Web UI](tutorials/web-ui-setup.md) · [Agent](tutorials/agent-platform.md) |
| **Concepts** | [Philosophy](concepts/core-philosophy.md) · [Controlled Loop](concepts/controlled-execution-loop.md) · [Legacy 4-Phase](concepts/4-phase-process.md) · [Governance](concepts/governance-model.md) |
| **Reference** | [Skills](concepts/skill-system.md) · [Risk Model](concepts/risk-model.md) · [Version History](concepts/version-evolution.md) |
| **Cheatsheets** | [Versions](cheatsheets/version-picker.md) · [Troubleshoot](cheatsheets/troubleshooting.md) |

---

## 🌏 Languages

This guide is bilingual (🇬🇧/🇻🇳). Guides and tutorials are in English with Vietnamese navigation links.

---

## 🎯 What's Next?

After getting started, here are recommended next steps:

**For Solo Devs:**
→ [Build Your First Real Project](tutorials/first-project.md)

**For Teams:**
→ [Set Up Team Collaboration](guides/team-setup.md)

**For Enterprise:**
→ [Plan Your Pilot Program](guides/enterprise.md#pilot)

**For Contributors:**
→ [Pick Your First Issue](https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)

---

<div align="center">

**CVF không giúp bạn đi nhanh hơn.**<br>
**CVF giúp bạn không đi sai.**

[⭐ Star on GitHub](https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF) · [📖 Full Docs](https://cvf.io/docs) · [💬 Join Discord](https://discord.gg/cvf)

</div>

---

*Last updated: June 2026 · Version: 4.0.0 GA — see [CHANGELOG](../CHANGELOG.md) for full release history*
