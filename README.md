# SATHVARA — सत्वर — Bug Bounty Automation Platform

> **सत्वर** (Sanskrit) — *swift, without delay*

Production-grade bug bounty automation platform. Subdomain discovery, vulnerability scanning (XSS, SQLi, SSRF, LFI, CORS, Proto Pollution, Git Exposure, JS Secrets, Nuclei), real-time WebSocket log streaming, and project-scoped isolation.

## Stack

- **Backend:** Python FastAPI (async, fully typed) — Port 6969
- **Database:** MongoDB via Motor async driver
- **Frontend:** React 18 + Vite (built and served as static files)
- **Real-time:** WebSocket log streaming for live scan output

## Quick Start

```bash
chmod +x start.sh
./start.sh
```

Or run frontend and backend separately for development:

```bash
# Terminal 1: Backend
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 6969 --reload

# Terminal 2: Frontend (dev mode)
cd frontend
npm install
npm run dev
```

Open: `http://localhost:6969` (production) or `http://localhost:5173` (dev)

## Tool Installation

```bash
# Go tools
go install -v github.com/projectdiscovery/subfinder/v2/cmd/subfinder@latest
go install -v github.com/projectdiscovery/httpx/cmd/httpx@latest
go install -v github.com/projectdiscovery/nuclei/v3/cmd/nuclei@latest
go install -v github.com/projectdiscovery/katana/cmd/katana@latest
go install -v github.com/lc/gau/v2/cmd/gau@latest
go install -v github.com/hahwul/dalfox/v2@latest
go install -v github.com/tomnomnom/waybackurls@latest
go install -v github.com/tomnomnom/assetfinder@latest
go install -v github.com/tomnomnom/anew@latest
go install -v github.com/tomnomnom/gf@latest
go install -v github.com/s0md3v/uro@latest
go install -v github.com/jaeles-project/gospider@latest
go install -v github.com/devanshbatham/freq@latest

# Nuclei templates
nuclei -update-templates

# GF patterns
mkdir -p ~/.gf
git clone https://github.com/1ndianl33t/Gf-Patterns ~/.gf-patterns && cp ~/.gf-patterns/*.json ~/.gf/
```

## Environment

Copy `.env.example` or edit `.env`:

```env
MONGO_URI=mongodb://localhost:27017
DB_NAME=sathvara
SECRET_KEY=replace_with_64_random_chars
ALLOWED_ORIGINS=http://localhost:6969,http://localhost:5173
```

## Features

- **Project Isolation** — Every query scoped by project_id
- **11 Scan Modules** — Recon, XSS, SQLi, SSRF, LFI, Redirect, CORS, Proto Pollution, Git Exposure, JS Secrets, Nuclei
- **Live Terminal** — WebSocket-fed, color-coded, auto-scroll
- **Export** — CSV/JSON export of findings
- **Config** — Per-project tool paths, API keys, wordlists, scan settings
- **Tool Health** — Test all tool binaries in one click

## Legal Disclaimer

⚠️ SATHVARA is built for **authorized security research only** — bug bounty programs (HackerOne, Bugcrowd, Intigriti) and systems you own or have explicit written permission to test. Unauthorized scanning violates CFAA, Computer Misuse Act, India IT Act, and equivalent laws. Developers assume zero liability for misuse.

---

*⚡ सत्वर — Strike Swift. Leave No Trace.*
