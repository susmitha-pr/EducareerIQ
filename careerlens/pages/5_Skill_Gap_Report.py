import streamlit as st
from database.connection import SessionLocal
from database.models import JobDomain, RequiredSkill, SkillGapReport, Student, StudentSkill
from services.gap_analyzer import analyze_skill_gap
from services.recommender import build_recommendations
from services.report_generator import export_report_csv, export_report_pdf

st.set_page_config(page_title="Skill Gap Report | CareerLens", layout="wide")
st.title("6-Section Skill Gap Report")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    student = db.query(Student).filter(Student.id == student_id).first()
    domains = db.query(JobDomain).all()
    selected = st.selectbox("Select Job Domain", [d.name for d in domains])
    domain = next(d for d in domains if d.name == selected)
    reqs = db.query(RequiredSkill).filter(RequiredSkill.domain_id == domain.id).all()
    stu_skills = db.query(StudentSkill).filter(StudentSkill.student_id == student_id).all()
    stu_map = {s.skill_id: {"proficiency": s.proficiency, "source": s.source} for s in stu_skills}
    report = analyze_skill_gap(reqs, stu_map)
    recs = build_recommendations(report)

    st.subheader(f"Readiness: {report['readiness_pct']}% ({report['readiness_label']})")
    st.write("1. Existing Skills:", [s.skill.name for s in stu_skills])
    st.write("2. Domain Required Skills:", [r.skill.name for r in reqs])
    st.success(f"3. Possessed ({len(report['possessed'])}): {[x['skill'] for x in report['possessed']]}")
    st.error(f"4. Missing ({len(report['missing'])}): {[x['skill'] for x in report['missing']]}")
    st.warning(f"5. Needs Improvement ({len(report['improve'])}): {[x['skill'] for x in report['improve']]}")
    st.subheader("6. Prioritized Learn Next")
    st.table(recs)

    c1, c2, c3 = st.columns(3)
    if c1.button("Save Report Snapshot"):
        db.add(SkillGapReport(student_id=student_id, domain_id=domain.id, readiness_pct=report["readiness_pct"], match_pct=report["match_pct"], report_payload=report))
        db.commit()
        st.success("Report saved.")
    c2.download_button("Download CSV", export_report_csv(report), file_name="careerlens_report.csv", mime="text/csv")
    c3.download_button("Download PDF", export_report_pdf(student.name, domain.name, report), file_name="careerlens_report.pdf", mime="application/pdf")
finally:
    db.close()
