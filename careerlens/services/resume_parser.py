import io
import re
import fitz  # PyMuPDF
from docx import Document

MAX_FILE_BYTES = 8 * 1024 * 1024


def extract_text_from_upload(file_name: str, file_bytes: bytes) -> str:
    if not file_bytes or len(file_bytes) > MAX_FILE_BYTES:
        raise ValueError("File must be non-empty and under 8 MB.")

    lower = file_name.lower()
    if lower.endswith(".pdf"):
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text = "\n".join(page.get_text("text") for page in doc).strip()
        if len(text) < 20:
            raise ValueError("Unreadable or scanned image-only PDF. Please upload a text-based PDF.")
        return text
    if lower.endswith(".docx"):
        docx_file = Document(io.BytesIO(file_bytes))
        text = "\n".join(p.text for p in docx_file.paragraphs if p.text.strip()).strip()
        if len(text) < 20:
            raise ValueError("No readable text found inside this DOCX file.")
        return text
    raise ValueError("Unsupported file format. Please upload a .pdf or .docx file.")


def parse_resume_sections(raw_text: str) -> dict:
    sections = {"education": [], "projects": [], "certifications": [], "internships": []}
    current = None

    for raw_line in raw_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        header = re.sub(r"[:\-–—]", "", line).strip().lower()
        if len(header) <= 42:
            if header in {"education", "academic background", "qualifications"}:
                current = "education"
                continue
            if header in {"projects", "academic projects", "key projects"}:
                current = "projects"
                continue
            if header in {"certifications", "certificates", "licenses"}:
                current = "certifications"
                continue
            if header in {"internships", "internship", "experience", "work experience"}:
                current = "internships"
                continue
            if header in {"skills", "technical skills", "soft skills"}:
                current = None
                continue
        if current:
            sections[current].append(line.lstrip("-•* "))

    return sections
