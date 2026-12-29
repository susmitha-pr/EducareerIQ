import io
import pandas as pd
from fpdf import FPDF


def export_report_csv(gap_report: dict) -> bytes:
    rows = []
    for status, key in [("Possessed", "possessed"), ("Needs Improvement", "improve"), ("Missing", "missing")]:
        for item in gap_report[key]:
            rows.append({
                "Skill": item["skill"],
                "Status": status,
                "Current (%)": item["current"],
                "Required (%)": item["required"],
                "Gap (%)": item["gap"],
                "Priority": item["weight"],
            })
    return pd.DataFrame(rows).to_csv(index=False).encode("utf-8")


def export_report_pdf(student_name: str, domain_name: str, gap_report: dict) -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "CareerLens - Skill Gap & Readiness Report", ln=True)
    pdf.set_font("Helvetica", "", 11)
    pdf.cell(0, 8, f"Student: {student_name} | Domain: {domain_name}", ln=True)
    pdf.cell(0, 8, f"Readiness: {gap_report['readiness_pct']}% ({gap_report['readiness_label']}) | Match: {gap_report['match_pct']}%", ln=True)
    pdf.ln(4)

    for label, key in [("Possessed Skills", "possessed"), ("Needs Improvement", "improve"), ("Missing Skills", "missing")]:
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(0, 8, label, ln=True)
        pdf.set_font("Helvetica", "", 10)
        for item in gap_report[key]:
            pdf.cell(0, 6, f"- {item['skill']}: {item['current']}% / {item['required']}% ({item['weight']} priority)", ln=True)
        pdf.ln(3)

    return bytes(pdf.output())
