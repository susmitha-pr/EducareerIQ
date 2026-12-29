from datetime import datetime
from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from database.connection import Base


class JobDomain(Base):
    __tablename__ = "job_domains"
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text, nullable=False)
    required_skills = relationship("RequiredSkill", back_populates="domain", cascade="all, delete-orphan")


class Skill(Base):
    __tablename__ = "skills"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False, unique=True)
    category = Column(String(40), nullable=False)
    aliases = Column(JSONB, nullable=False, default=list)


class Student(Base):
    __tablename__ = "students"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False, unique=True)
    password_hash = Column(String(255), nullable=False)
    college = Column(String(180), default="")
    department = Column(String(120), default="Computer Applications")
    year = Column(Integer, default=3)
    target_domain_id = Column(Integer, ForeignKey("job_domains.id", ondelete="SET NULL"))
    location = Column(String(80), default="India")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    skills = relationship("StudentSkill", back_populates="student", cascade="all, delete-orphan")
    reports = relationship("SkillGapReport", back_populates="student", cascade="all, delete-orphan")


class RequiredSkill(Base):
    __tablename__ = "required_skills"
    id = Column(Integer, primary_key=True)
    domain_id = Column(Integer, ForeignKey("job_domains.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    importance_weight = Column(String(16), nullable=False)
    required_level = Column(Integer, nullable=False)
    __table_args__ = (UniqueConstraint("domain_id", "skill_id", name="uq_domain_skill"),)

    domain = relationship("JobDomain", back_populates="required_skills")
    skill = relationship("Skill")


class StudentSkill(Base):
    __tablename__ = "student_skills"
    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    proficiency = Column(Integer, nullable=False)
    source = Column(String(120), default="manual", nullable=False)
    confidence = Column(Integer, default=70, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    __table_args__ = (UniqueConstraint("student_id", "skill_id", name="uq_student_skill"),)

    student = relationship("Student", back_populates="skills")
    skill = relationship("Skill")


class ResumeAnalysis(Base):
    __tablename__ = "resume_analysis"
    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    file_name = Column(String(180), nullable=False)
    education = Column(JSONB, nullable=False, default=list)
    projects = Column(JSONB, nullable=False, default=list)
    certifications = Column(JSONB, nullable=False, default=list)
    internships = Column(JSONB, nullable=False, default=list)
    extracted_text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class SkillGapReport(Base):
    __tablename__ = "skill_gap_reports"
    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    domain_id = Column(Integer, ForeignKey("job_domains.id", ondelete="CASCADE"), nullable=False)
    readiness_pct = Column(Numeric(5, 2), nullable=False)
    match_pct = Column(Numeric(5, 2), nullable=False)
    report_payload = Column(JSONB, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    student = relationship("Student", back_populates="reports")


class ProgressRecord(Base):
    __tablename__ = "progress_records"
    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="SET NULL"))
    old_level = Column(Integer)
    new_level = Column(Integer)
    report_id = Column(Integer, ForeignKey("skill_gap_reports.id", ondelete="SET NULL"))
    recorded_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class JobMarketCache(Base):
    __tablename__ = "job_market_cache"
    id = Column(Integer, primary_key=True)
    domain_id = Column(Integer, ForeignKey("job_domains.id", ondelete="CASCADE"), nullable=False)
    location = Column(String(80), nullable=False)
    payload = Column(JSONB, nullable=False)
    fetched_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    __table_args__ = (UniqueConstraint("domain_id", "location", name="uq_market_domain_loc"),)


class GitHubCache(Base):
    __tablename__ = "github_cache"
    id = Column(Integer, primary_key=True)
    username = Column(String(80), nullable=False, unique=True)
    payload = Column(JSONB, nullable=False)
    fetched_at = Column(DateTime, default=datetime.utcnow, nullable=False)
