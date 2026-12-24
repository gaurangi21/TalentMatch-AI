"""Evidence-based, recruiter-in-the-loop resume screening."""
import os
import re
from functools import lru_cache

SKILLS = {
    "Python": ["python"], "SQL": ["sql", "postgresql", "postgres", "mysql"],
    "Machine Learning": ["machine learning", "ml models", "ml algorithms"],
    "NLP": ["nlp", "natural language processing"],
    "Deep Learning": ["deep learning", "neural networks"],
    "PyTorch": ["pytorch", "torch"], "TensorFlow": ["tensorflow"],
    "Scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
    "Pandas": ["pandas"], "NumPy": ["numpy"], "Docker": ["docker", "containerization"],
    "Kubernetes": ["kubernetes", "k8s"], "AWS": ["aws", "amazon web services"],
    "Azure": ["azure"], "GCP": ["gcp", "google cloud"],
    "Git": ["git", "version control"], "REST APIs": ["rest api", "rest apis", "restful", "rest services"],
    "Java": ["java"], "JavaScript": ["javascript", "js"], "TypeScript": ["typescript"],
    "React": ["react", "react.js", "reactjs"], "Node.js": ["node.js", "nodejs"],
    "C++": ["c++"], "C#": ["c#"], "Go": ["golang"],
    "Spark": ["apache spark", "pyspark"], "Tableau": ["tableau"], "Power BI": ["power bi"],
    "Data Analysis": ["data analysis", "data analytics", "data analytics workflows"],
    "MLOps": ["mlops", "machine learning operations"],
    "Sentence-BERT": ["sentence-bert", "sentence bert", "sbert"],
    "Transformers": ["transformers", "hugging face"], "FastAPI": ["fastapi", "fast api"],
    "Flask": ["flask"], "Linux": ["linux"], "Statistics": ["statistics", "statistical analysis"],
}

def contains(text, phrase):
    return bool(re.search(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", text, re.I))

def extract_skills(text, catalog=None):
    catalog = catalog if catalog is not None else SKILLS
    return [name for name, aliases in catalog.items() if any(contains(text, a) for a in aliases)]

def skill_catalog(text):
    """Extend the built-in vocabulary with short, explicitly listed skills."""
    catalog = {name: list(aliases) for name, aliases in SKILLS.items()}
    for match in re.finditer(r"(?:required skills|must.have skills|skills required|skills)\s*:\s*([^\n;]+)", text, re.I):
        line = re.split(r"(?<=[.!?])\s+", match.group(1))[0]
        for item in re.split(r"[,|]", line):
            item = item.strip(" .-•")
            if not item or len(item) > 45 or len(item.split()) > 5:
                continue
            if any(item.lower() == alias.lower() for aliases in catalog.values() for alias in aliases):
                continue
            catalog[item] = [item]
    return catalog

def education(text):
    for label, pattern in [
        ("Doctorate", r"\b(ph\.?d\.?|doctorate|doctoral)\b"),
        ("Master's", r"\b(master'?s|m\.?sc\.?|m\.?tech|m\.?s\.?|m\.?e\.?)\b"),
        ("Bachelor's", r"\b(bachelor'?s|b\.?sc\.?|b\.?tech|b\.?s\.?|b\.?e\.?)\b"),
        ("Associate", r"\b(associate degree|associate of)\b"),
    ]:
        if re.search(pattern, text, re.I):
            return label
    return "Not specified"

def years(text):
    vals = [float(x) for x in re.findall(r"\b(\d{1,2}(?:\.\d+)?)\s*\+?\s*years?\b", text, re.I)]
    return max(vals) if vals else None

def project_text(text):
    lines = text.splitlines()
    result = []
    collecting = False
    for line in lines:
        if re.match(r"^\s*(projects?|selected projects|personal projects)\s*[:\-]?\s*$", line, re.I):
            collecting = True
        elif collecting and re.match(r"^\s*(education|skills|experience|employment|certifications|summary)\s*[:\-]?\s*$", line, re.I):
            collecting = False
        elif collecting:
            result.append(line)
    return " ".join(result)

def project_excerpt(text):
    section = project_text(text).strip()
    return re.split(r"(?<=[.!?])\s+", section)[0][:180] if section else ""

def split_requirements(text):
    """Separate clearly labeled preferred sections from requirements."""
    required, preferred = [], []
    preferred_section = False
    for line in re.split(r"\n|(?<=[.!?])\s+", text):
        line = line.strip()
        if not line:
            continue
        if re.match(r"^(preferred|nice.to.have|bonus|desirable)(\s+(skills|qualifications))?\s*[:\-]", line, re.I):
            preferred_section = True
        elif re.match(r"^(required|requirements|minimum qualifications|must.have)(\s+(skills|qualifications))?\s*[:\-]", line, re.I):
            preferred_section = False
        is_optional = preferred_section or bool(re.search(r"\b(preferred|nice.to.have|optional|a plus)\b", line, re.I))
        (preferred if is_optional else required).append(line)
    return "\n".join(required), "\n".join(preferred)

@lru_cache(maxsize=1)
def semantic_model():
    default_path = os.path.join(os.path.dirname(__file__), "models", "all-MiniLM-L6-v2")
    model_name = os.environ.get("RESUME_SBERT_MODEL") or (default_path if os.path.isdir(default_path) else None)
    if not model_name:
        return None
    from sentence_transformers import SentenceTransformer
    # On some macOS releases PyTorch's MPS/Metal backend fails during BERT
    # embedding with an incompatible shader language. The model is small, so
    # use CPU inference for reliable local semantic matching across Macs.
    return SentenceTransformer(model_name, local_files_only=True, device="cpu")

def skill_matches(required, resume, skills, catalog):
    matches = []
    missing = []
    model = semantic_model()
    for skill in required:
        if skill in skills:
            alias = next(a for a in catalog[skill] if contains(resume, a))
            matches.append({"skill": skill, "method": "Explicit skill or alias", "evidence": alias})
            continue
        if model:
            # Compare short resume lines, retaining evidence for human review.
            lines = [s.strip()[:350] for s in re.split(r"[\n;]", resume) if len(s.strip()) >= 12][:100]
            if lines:
                from sentence_transformers import util
                vectors = model.encode([skill] + lines, convert_to_tensor=True)
                sims = util.cos_sim(vectors[0], vectors[1:])[0]
                idx = int(sims.argmax())
                if float(sims[idx]) >= 0.78:
                    matches.append({"skill": skill, "method": "Semantic similarity (review)", "evidence": lines[idx]})
                    continue
        missing.append(skill)
    return matches, missing

def screen(jd, candidates):
    required_text, preferred_text = split_requirements(jd)
    catalog = skill_catalog(required_text)
    required = extract_skills(required_text, catalog)
    preferred = [s for s in extract_skills(preferred_text, catalog) if s not in required]
    min_years = years(required_text)
    degree = education(required_text)
    levels = {"Not specified": 0, "Associate": 1, "Bachelor's": 2, "Master's": 3, "Doctorate": 4}
    results = []
    for candidate in candidates:
        raw = candidate["text"]
        skills = extract_skills(raw, catalog)
        matched, missing = skill_matches(required, raw, skills, catalog)
        exp = years(raw)
        edu = education(raw)
        # Only score dimensions explicitly requested by the JD.
        dimensions = []
        if required:
            dimensions.append(("Skills", 55, len(matched) / len(required), f"{len(matched)} of {len(required)} required skills matched"))
        if min_years is not None and min_years > 0:
            dimensions.append(("Experience", 25, min((exp or 0) / min_years, 1), f"{exp:g} years stated; {min_years:g} requested" if exp is not None else "Years of experience not stated"))
        if degree != "Not specified":
            dimensions.append(("Education", 10, min(levels[edu] / levels[degree], 1), f"{edu} listed; {degree} requested"))
        if re.search(r"\b(projects?|portfolio)\b", required_text, re.I) and required:
            ps = extract_skills(project_text(raw), catalog)
            count = sum(s in ps for s in required)
            dimensions.append(("Projects", 10, count / len(required), f"{count} required skills found in project section"))
        total = sum(w for _, w, _, _ in dimensions)
        breakdown = [{"name": n, "points": round(w / total * f * 100, 1), "max": round(w / total * 100, 1), "reason": r} for n,w,f,r in dimensions]
        score = round(sum(d["points"] for d in breakdown)) if total else None
        results.append({"id": candidate["id"], "name": candidate["name"], "filename": candidate.get("filename", ""),
                        "project_excerpt": project_excerpt(raw),
                        "score": score, "skills": skills, "education": edu, "experience": exp,
                        "matched": matched, "missing": missing, "breakdown": breakdown})
    results.sort(key=lambda x: x["score"] if x["score"] is not None else -1, reverse=True)
    return {"required": required, "preferred": preferred, "minimum_years": min_years, "education": degree, "candidates": results,
            "mode": "Sentence-BERT + aliases" if semantic_model() else "Skill aliases (local baseline)"}

def questions(candidate, required):
    out = []
    for skill in [m["skill"] for m in candidate["matched"]][:3]:
        out.append({"type": "Technical", "question": f"How have you used {skill} to solve a practical problem? What trade-offs did you consider?"})
    for skill in candidate["missing"][:2]:
        out.append({"type": "Technical", "question": f"What experience or approach would you bring to a task requiring {skill}?"})
    excerpt = candidate.get("project_excerpt", "")
    project_question = (f'Your resume mentions “{excerpt}” What was your contribution, and how did you measure the outcome?'
                        if excerpt else f"Walk us through a project that demonstrates your fit for this role{(' using ' + required[0]) if required else ''}. What was your contribution and outcome?")
    exp = candidate.get("experience")
    hr = (f"Looking back on your {exp:g} years of stated experience, tell us about a time you received difficult feedback. How did you respond?"
          if exp is not None else "Tell us about a time you received difficult feedback. How did you respond?")
    out.extend([{"type": "Project", "question": project_question}, {"type": "HR", "question": hr}])
    return out

def chat(question, result):
    q = question.strip().lower()
    cs = result["candidates"]
    if not cs:
        return "Upload resumes and run screening first."
    named = [c for c in cs if c["name"].lower() in q]
    selected = named or cs
    catalog = skill_catalog("Skills: " + ", ".join(result["required"]))
    skill = [s for s, aliases in catalog.items() if contains(q, s) or any(contains(q, a) for a in aliases)]
    if "gap" in q or "missing" in q:
        return "\n".join(f'{c["name"]}: {", ".join(c["missing"]) or "No identified gaps"}' for c in selected)
    if "experience" in q or "years" in q:
        return "\n".join(f'{c["name"]}: {str(c["experience"]) + " years stated" if c["experience"] is not None else "Experience not stated"}' for c in selected)
    if "education" in q or "degree" in q:
        return "\n".join(f'{c["name"]}: {c["education"]}' for c in selected)
    if skill:
        return "\n".join(f'{s}: ' + (", ".join(c["name"] for c in selected if s in c["skills"]) or "No explicit matches") for s in skill)
    if "compare" in q or "score" in q or "rank" in q or "top" in q or "best" in q or "suitable" in q:
        return "\n".join(f'{i}. {c["name"]} — {c["score"] if c["score"] is not None else "N/A"}% · {len(c["matched"])} matched skills' for i,c in enumerate(selected[:5], 1)) + "\nScores are evidence-based suggestions for recruiter review."
    if named:
        return "\n".join(f'{c["name"]}: {c["education"]}; {c["experience"] if c["experience"] is not None else "Unspecified"} years; skills: {", ".join(c["skills"])}.' for c in named)
    return "I can compare scores, list skill gaps, find candidates with a skill, or summarize a named candidate. Try “Who has Python?”"
