import streamlit as st
from database.connection import SessionLocal
from database.models import ResumeAnalysis, Skill
from services.github_service import fetch_github_profile
from services.linkedin_parser import parse_linkedin_input
from services.resume_parser import extract_text_from_upload, parse_resume_sections
from services.skill_extractor import extract_and_normalize_skills, merge_student_skills

st.set_page_config(page_title="Upload Resume | CareerLens", layout="wide")
st.title("Resume, GitHub & LinkedIn Inputs")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    catalog_skills = db.query(Skill).all()
    uploaded = st.file_uploader("Upload Resume (PDF or DOCX)", type=["pdf", "docx"])
    if uploaded:
        try:
            text = extract_text_from_upload(uploaded.name, uploaded.read())
            sections = parse_resume_sections(text)
            found = extract_and_normalize_skills(text, catalog_skills)
            with st.form("verify_resume"):
                edu = st.text_area("Education", "\n".join(sections["education"]))
                proj = st.text_area("Projects", "\n".join(sections["projects"]))
                cert = st.text_area("Certifications", "\n".join(sections["certifications"]))
                intern = st.text_area("Internships", "\n".join(sections["internships"]))
                if st.form_submit_button("Confirm & Merge Skills"):
                    db.add(ResumeAnalysis(
                        student_id=student_id,
                        file_name=uploaded.name,
                        education=edu.splitlines(),
                        projects=proj.splitlines(),
                        certifications=cert.splitlines(),
                        internships=intern.splitlines(),
                        extracted_text=text,
                    ))
                    merge_student_skills(db, student_id, found, "resume")
                    st.success(f"Verified and merged {len(found)} skills from {uploaded.name}.")
        except Exception as exc:
            st.error(str(exc))

    st.divider()
    st.subheader("GitHub Public REST Import (Consent Required)")
    gh_user = st.text_input("GitHub Username or URL")
    consent = st.checkbox("I consent to fetching my public GitHub repositories.")
    if st.button("Import GitHub", disabled=not (gh_user and consent)):
        try:
            gh = fetch_github_profile(db, gh_user)
            lang_text = " ".join(gh["languages"].keys()) + " " + " ".join(gh["topics"]) + " git"
            gh_skills = extract_and_normalize_skills(lang_text, catalog_skills)
            merge_student_skills(db, student_id, gh_skills, "github")
            st.success(f"Imported @{gh['username']} ({gh['public_repos']} repos, {gh['stars']} stars).")
        except Exception as exc:
            st.error(str(exc))

    st.divider()
    st.subheader("LinkedIn Compliant Import (Save-to-PDF or Pasted Text)")
    li_text = st.text_area("Paste LinkedIn About, Experience & Skills text")
    keep_raw = st.checkbox("Save raw LinkedIn text in database", value=False)
    if st.button("Import LinkedIn Text", disabled=len(li_text.strip()) < 20):
        parsed = parse_linkedin_input(pasted_text=li_text)
        li_skills = extract_and_normalize_skills(parsed["raw_text"], catalog_skills)
        merge_student_skills(db, student_id, li_skills, "linkedin")
        if keep_raw:
            db.add(ResumeAnalysis(student_id=student_id, file_name="LinkedIn_Profile", extracted_text=parsed["raw_text"]))
            db.commit()
        st.success(f"Merged {len(li_skills)} skills from LinkedIn.")
finally:
    db.close()
