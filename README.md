# ✨ Radiant Kid
### Different Minds. Different Needs. One Brighter Journey.

**Radiant Kid** is an AI-powered inclusive learning and everyday support platform designed for children aged **6–12**. It combines conversational AI, interactive activities, and progress tracking to make digital experiences more accessible, engaging, and adaptable to different children's needs.

Built for **Agent Stack 48 — Specialized AI Agents Track**.

---

## 🌟 The Problem

Every child learns, communicates, and experiences the world differently. However, many digital learning tools follow a one-size-fits-all approach.

Children may need additional support with:
- Understanding complex instructions.
- Following everyday routines.
- Expressing and recognizing emotions.
- Engaging with learning activities.

Radiant Kid aims to make these experiences simpler through personalized, AI-powered support.

## 💡 Our Solution

Radiant Kid brings five supportive experiences together in one child-friendly platform.

| Feature | Description |
|---|---|
| **StepWise** | Breaks tasks into smaller, manageable steps. |
| **FeelingsBridge** | Encourages emotional recognition and expression. |
| **MyRoutine** | Helps children follow everyday routines. |
| **LearnMyWay** | Generates personalized learning activities. |
| **Kids Chief** | An AI-powered conversational companion offering guidance and encouragement. |

## 🤖 AI Agent Architecture

Radiant Kid connects AI reasoning, tool discovery, application actions, and persistent progress.

1. **REASON — Google Gemini:** Understands requests and generates age-appropriate guidance and activities.
2. **CONNECT — Wellknown:** Discovers relevant AI tools and services through its API.
3. **ACT — Radiant Kid:** Converts AI-generated guidance into interactive application experiences.
4. **REMEMBER — SQLite:** Stores activity progress so users can continue their activities across sessions.

This architecture moves beyond simple AI conversations by connecting generated guidance with practical application actions.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Python | Core backend development |
| FastAPI | Backend API and application services |
| Google Gemini API | AI reasoning and activity generation |
| Wellknown API | AI tool and service discovery |
| SQLite | Activity progress storage |
| HTML, CSS, JavaScript | Frontend and interactive interface |
| Browser Speech APIs | Voice interaction |
| Railway | Cloud deployment |

## 🏗️ Project Structure

```text
RadiantKid/
│
├── main.py
├── requirements.txt
├── .env
├── .gitignore
│
├── tools/
│   ├── __init__.py
│   ├── gemini_agent.py
│   └── wellknown_agent.py
│
└── static/
    ├── index.html
    ├── style.css
    └── app.js
```

## ⚙️ Installation & Setup

### 1. Clone the repository

```bash
git clone https://github.com/aniqaatiq842-commits/Radiant-Kid.git
cd Radiant-Kid
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

Activate it:

**Windows PowerShell**
```powershell
.venv\Scripts\Activate.ps1
```

**Mac/Linux**
```bash
source .venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
WELLKNOWN_API_KEY=your_wellknown_api_key
```

Add your own API credentials. Never commit `.env` or expose API keys publicly.

### 5. Run the application

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Open the application:

```text
http://127.0.0.1:8000/
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

## 🔐 Privacy & Responsible AI

Radiant Kid is designed as a supportive learning companion, not a diagnostic or therapeutic system.

- AI responses are intended to provide general, child-friendly guidance.
- The platform does not replace parents, caregivers, teachers, or qualified professionals.
- API keys are stored in environment variables.
- Activity progress is stored locally in SQLite or the configured deployment database.
- Children's sensitive personal or medical information should not be entered.

## 🚀 Future Development

- More specialized AI agents.
- Adaptive learning experiences.
- Multilingual voice interaction.
- Caregiver dashboards and progress insights.
- Expanded accessibility and communication features.
- More personalized activities based on interaction preferences.

## 🎯 Hackathon Track

**Primary Track:** Specialized AI Agents

**Core Concept:** Connecting AI reasoning, tool discovery, interactive actions, and persistent progress to create a practical, inclusive support experience for children.

## ❤️ Our Vision

We believe technology should adapt to children's needs rather than expecting every child to adapt to technology.

**Every child has potential. Let's build technology that helps it shine.**

---

**Project:** Radiant Kid  
**Repository:** https://github.com/aniqaatiq842-commits/Radiant-Kid  
**Built for:** Agent Stack 48 Hackathon
