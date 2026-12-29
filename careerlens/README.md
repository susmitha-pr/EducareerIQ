# CareerLens — Python + Streamlit + PostgreSQL Academic Project

This directory contains the complete **Python + Streamlit + PostgreSQL (pgAdmin)** codebase structured for local execution in **VS Code**.

## Architecture Overview

- **Frontend (`app.py`, `pages/*.py`)**: Streamlit multipage interface with sidebar navigation, custom blue/purple/white theme (`.streamlit/config.toml`), and interactive Plotly charts.
- **Service Layer (`services/*.py`)**:
  - `auth.py`: Bcrypt password hashing & validation.
  - `resume_parser.py`: PyMuPDF (`fitz`) and `python-docx` text/section extraction.
  - `github_service.py`: Public GitHub REST API integration with 1-hour PostgreSQL caching.
  - `linkedin_parser.py`: Compliant PDF/text parser (no scraping).
  - `skill_extractor.py`: Synonym normalization & multi-source confidence merging.
  - `gap_analyzer.py`: Scikit-learn TF-IDF cosine similarity & weighted readiness scoring.
  - `recommender.py`: Prioritized week-by-week learning roadmap generator.
  - `job_market.py`: Adzuna India API integration with 12-hour PostgreSQL caching & fallback.
  - `report_generator.py`: PDF (`fpdf2`) and CSV (`pandas`) report export.
- **Database (`database/*.py`, `database/schema.sql`)**: SQLAlchemy + `psycopg2` models and pgAdmin-compatible SQL DDL.

## Step-by-Step Setup (VS Code + pgAdmin)

1. **Install PostgreSQL & pgAdmin**:
   - Open pgAdmin and create a database named `careerlens_db`.
   - Open the Query Tool on `careerlens_db` and run `database/schema.sql`.
2. **Create a Python Virtual Environment**:
   ```bash
   cd careerlens
   python -m venv .venv
   source .venv/bin/activate   # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. **Configure `.env`**:
   - Copy `.env.example` to `.env` and update `DATABASE_URL` with your PostgreSQL password.
   - Optionally add `GITHUB_TOKEN`, `ADZUNA_APP_ID`, and `ADZUNA_APP_KEY`.
4. **Seed Sample Data**:
   ```bash
   python -m database.seed
   ```
5. **Run the Streamlit App**:
   ```bash
   streamlit run app.py
   ```
