# TalentMatch AI — AI Resume Screening System

A local recruiter workspace for comparing resumes with a job description. It produces an evidence-based ranking for human review.

## Run locally

Python 3.11 or later is recommended.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open http://localhost:8000. The workspace starts with five fictional candidates. Select **New screening** to paste a job description and upload PDF, DOCX or TXT resumes. Candidate names default to the file names and can be edited before screening. Example input files are in `examples/`.

Use `python app.py --port 8765` to choose another port. The server binds to the local machine. PDF extraction requires `pypdf`. Image-only PDFs need OCR before upload.

## Enable Sentence-BERT

The default mode uses a local skill vocabulary, aliases and explicitly listed custom skills. For embedding-based matching, install the optional dependencies and download the model once:

```bash
python -m pip install -r requirements-semantic.txt
python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2').save('models/all-MiniLM-L6-v2')"
python app.py
```

The download requires internet access and the model and dependencies use disk space. The app automatically loads the saved model. Alternatively, set `RESUME_SBERT_MODEL` to an existing local model directory. The UI shows the active matching mode. In semantic mode, unmatched skills are compared with resume lines using cosine similarity. Scores at or above 0.78 are marked for review. Similarity is a heuristic and can produce false matches.

## Features

- **Semantic skill matching** — explicit aliases and optional Sentence-BERT similarity with evidence.
- **Explainable scores** — skill, experience, education and project contributions are shown for each candidate.
- **Recruiter chat** — local, rule-based answers about scores, skills, experience, education and gaps.
- **Skill gaps** — requirements not detected in a resume are listed for verification.
- **Interview questions** — tailored technical, project and HR prompts generated from extracted evidence.
- **Screening history** — save multiple screenings and switch between roles using Screenings.
- **Candidate comparison** — select up to three profiles from any saved screening for a side-by-side evidence table. Scores are relative to each role.
- **Recruitment pipeline** — manually move applications between Screening, Shortlisted, Interview and Selected.
- **Skill heatmap** — inspect explicit, semantic and missing skill matches across candidates.
- **Resume preview** — open the original PDF or extracted text alongside evidence; download the original uploaded file.
- **Analytics** — view score distribution, skill coverage and pipeline counts.

## Scoring

The default weights are skills 55, experience 25, education 10 and projects 10. Dimensions absent from the job description are omitted and remaining weights are normalized. Experience uses the highest explicit number of years found in the text. Education uses the highest detected degree. Project relevance counts required skills in a labeled project section when the job description mentions projects. Clearly labeled preferred requirements are excluded from scoring.

For best results, use a line such as `Required skills: Python, SQL, Budget forecasting` and label optional requirements `Preferred: ...`. Short comma-separated custom skills in the required-skills line are added to the vocabulary. Extraction is heuristic, and complex formatting, negation, dates or ambiguous requirements can produce incorrect results.

## Review and privacy

Scores are screening aids. Recruiters should verify source resumes, requirements and semantic matches, and make decisions through a consistent human review process. The system does not use age, gender or other protected traits as scoring inputs. It does not infer years from employment dates or verify credentials. Uploads are processed by the local server. Screenings, uploaded files, comparison selections and pipeline stages are stored locally in the browser using IndexedDB. Each new screening is saved separately. Open Screenings to switch between them. Browser profiles and different localhost ports have separate histories. Use the menu beside the session indicator to reset the workspace and remove all saved data. If browser storage is unavailable, changes last for the current session. No external chatbot service is used.

## Tests

```bash
python -m unittest discover -s tests -v
node --check static/app.js
```

## Structure

- `app.py` — local HTTP server and file extraction
- `screening.py` — extraction, matching, scoring, chat and questions
- `static/` — responsive browser workspace
- `examples/` — fictional job description and resumes
- `tests/` — unit tests
