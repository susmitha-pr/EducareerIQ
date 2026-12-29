# CareerLens — Student Skill Gap & Career Readiness Analytics

CareerLens is a full-stack career readiness analytics platform designed to help students evaluate how well their resumes align with target technology roles, identify skill gaps, and follow a personalized learning roadmap backed by PostgreSQL.

## Features

- **Google Sign-In & Student Profile Management**: Secure Firebase Authentication paired with PostgreSQL student profiles (`students` table).
- **PDF Resume Upload & Extraction**: Parses uploaded `.pdf` resumes on the server via `unpdf`, extracting educational qualifications, technical & soft skills, academic projects, and certifications for student verification.
- **5 Career Domain Benchmarks**: Evaluates student readiness across **Data Analyst**, **Python Developer**, **Web Developer**, **Software Developer**, and **Business Analyst**.
- **Skill Gap & Cosine Similarity Engine**: Computes weighted skill match percentage, vector cosine similarity, and overall career readiness, categorizing competencies into *Matched*, *Needs Improvement*, and *Missing*.
- **Personalized Learning Roadmap**: Ranks missing and below-target skills by domain weight and priority, calculates estimated study hours, and links curated learning resources across three structured phases.
- **Interactive Analytics Dashboard**: Radial readiness gauge, competency radar chart, existing-vs-required skill bar comparisons, cross-domain readiness fit, and longitudinal readiness trend charts.
- **Progress Tracking & Report History**: Update skill proficiencies, log study milestones, regenerate skill-gap reports, and inspect historical snapshots stored in PostgreSQL.

## PostgreSQL Schema

Defined with Drizzle ORM in `src/db/schema.ts`:
- `students` — Student profile details and target domain FK
- `job_domains` — Career domain definitions and market outlook
- `skills` — Master catalog of technical, database, framework, tool, and soft skills
- `domain_required_skills` — Domain-to-skill matrix with target proficiency, weights, and learning resources
- `student_skills` — Current student skill proficiencies and source (`resume`, `manual`)
- `resume_analyses` — Parsed resume records and verification state
- `skill_gap_reports` — Saved readiness snapshots and full JSON gap breakdowns
- `progress_records` — Chronological log of skill updates and report milestones

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (`SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`) and Firebase client config (`firebase-applet-config.json`).
3. Push schema to PostgreSQL:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```
4. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   npm start
   ```
