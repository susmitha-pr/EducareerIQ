-- CareerLens PostgreSQL Schema (for pgAdmin / psql)

CREATE TABLE IF NOT EXISTS job_domains (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skills (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    category VARCHAR(40) NOT NULL CHECK (category IN ('technical', 'soft', 'tool', 'database', 'framework')),
    aliases JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    college VARCHAR(180) DEFAULT '',
    department VARCHAR(120) DEFAULT 'Computer Applications',
    year INTEGER DEFAULT 3,
    target_domain_id INTEGER REFERENCES job_domains(id) ON DELETE SET NULL,
    location VARCHAR(80) DEFAULT 'India',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS required_skills (
    id SERIAL PRIMARY KEY,
    domain_id INTEGER NOT NULL REFERENCES job_domains(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    importance_weight VARCHAR(16) NOT NULL CHECK (importance_weight IN ('High', 'Medium', 'Low')),
    required_level INTEGER NOT NULL CHECK (required_level BETWEEN 1 AND 100),
    UNIQUE (domain_id, skill_id)
);

CREATE TABLE IF NOT EXISTS student_skills (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    proficiency INTEGER NOT NULL CHECK (proficiency BETWEEN 0 AND 100),
    source VARCHAR(120) NOT NULL DEFAULT 'manual',
    confidence INTEGER NOT NULL DEFAULT 70,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    UNIQUE (student_id, skill_id)
);

CREATE TABLE IF NOT EXISTS resume_analysis (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    file_name VARCHAR(180) NOT NULL,
    education JSONB NOT NULL DEFAULT '[]'::jsonb,
    projects JSONB NOT NULL DEFAULT '[]'::jsonb,
    certifications JSONB NOT NULL DEFAULT '[]'::jsonb,
    internships JSONB NOT NULL DEFAULT '[]'::jsonb,
    extracted_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS skill_gap_reports (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    domain_id INTEGER NOT NULL REFERENCES job_domains(id) ON DELETE CASCADE,
    readiness_pct NUMERIC(5,2) NOT NULL,
    match_pct NUMERIC(5,2) NOT NULL,
    report_payload JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS progress_records (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
    old_level INTEGER,
    new_level INTEGER,
    report_id INTEGER REFERENCES skill_gap_reports(id) ON DELETE SET NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS job_market_cache (
    id SERIAL PRIMARY KEY,
    domain_id INTEGER NOT NULL REFERENCES job_domains(id) ON DELETE CASCADE,
    location VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    UNIQUE (domain_id, location)
);

CREATE TABLE IF NOT EXISTS github_cache (
    id SERIAL PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    payload JSONB NOT NULL,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_student_skills_student ON student_skills(student_id);
CREATE INDEX IF NOT EXISTS idx_reports_student_created ON skill_gap_reports(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_progress_student_recorded ON progress_records(student_id, recorded_at DESC);
