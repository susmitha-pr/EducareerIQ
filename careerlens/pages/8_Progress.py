import pandas as pd
import plotly.express as px
import streamlit as st
from database.connection import SessionLocal
from database.models import SkillGapReport

st.set_page_config(page_title="Progress | CareerLens", layout="wide")
st.title("Progress Tracking & Report History")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    reports = (
        db.query(SkillGapReport)
        .filter(SkillGapReport.student_id == student_id)
        .order_by(SkillGapReport.created_at.asc())
        .all()
    )
    if not reports:
        st.info("No saved reports yet. Save a snapshot from the Skill Gap Report page.")
    else:
        df = pd.DataFrame([
            {"Report": f"#{r.id}", "Date": r.created_at, "Readiness (%)": float(r.readiness_pct), "Match (%)": float(r.match_pct)}
            for r in reports
        ])
        fig = px.line(df, x="Date", y="Readiness (%)", markers=True, title="Readiness % Over Time")
        st.plotly_chart(fig, use_container_width=True)
        st.dataframe(df, use_container_width=True)
finally:
    db.close()
