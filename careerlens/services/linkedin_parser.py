from services.resume_parser import extract_text_from_upload, parse_resume_sections


def parse_linkedin_input(file_name: str | None = None, file_bytes: bytes | None = None, pasted_text: str | None = None) -> dict:
    """Compliant LinkedIn parser: accepts only 'Save to PDF' exports or user-pasted text."""
    if file_bytes and file_name:
        if not file_name.lower().endswith(".pdf"):
            raise ValueError("Only LinkedIn 'Save to PDF' exports (.pdf) are supported.")
        raw_text = extract_text_from_upload(file_name, file_bytes)
    elif pasted_text and len(pasted_text.strip()) >= 20:
        raw_text = pasted_text.strip()
    else:
        raise ValueError("Upload your LinkedIn 'Save to PDF' export or paste profile text.")

    sections = parse_resume_sections(raw_text)
    return {"raw_text": raw_text, "sections": sections}
