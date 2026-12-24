# TalentMatch AI

## Resume screening and recruiter review

TalentMatch AI is a browser-based resume screening workspace. It extracts text from resumes, compares that evidence with a job description, ranks candidates, and gives recruiters tools to inspect and organize the results.

The project supports human review. Its score is a structured screening aid, not a hiring decision.

## Contents

- [Project overview](#project-overview)
- [Features](#features)
- [Technologies](#technologies)
- [How screening works](#how-screening-works)
- [Scoring](#scoring)
- [Run the project](#run-the-project)
- [Use the workspace](#use-the-workspace)
- [Data, privacy, and responsible use](#data-privacy-and-responsible-use)
- [Advantages](#advantages)
- [Project structure](#project-structure)
- [Tests](#tests)

## Project overview

**Project name:** TalentMatch AI

**Domain:** Artificial Intelligence and Machine Learning (AIML)

**Problem addressed:** Recruiters may need to read and compare many resumes for one role. Manual review can be repetitive and can make it difficult to consistently track requirements, evidence, and candidate progress.

**What it does:** A recruiter enters a job description and uploads resumes. The system extracts text, identifies supported skills and other requirements, calculates a per-role match score, and shows the evidence and gaps behind each result.

**What it does not do:** The system does not make hiring decisions or verify a candidate's claims. Recruiters remain responsible for reviewing the original material and deciding next steps.

## Features

### Job description and resume intake

Paste a role description and upload up to 30 resumes in PDF, DOCX, or TXT format. Each file can be up to 10 MB. The candidate name is initially derived from the filename and can be edited before screening. Scanned image-only PDFs do not contain extractable text and need OCR before upload.

### Evidence-based candidate ranking

Ranks candidates for the current role and presents the total score with a breakdown for the dimensions requested in the job description. Select a candidate to inspect the matching evidence and resume.

### Skill matching and gap review

The default matcher uses a built-in skill vocabulary, known aliases, and short custom skills explicitly listed in the job description. It displays matched skills with their evidence and lists skills it did not detect as gaps. A gap means the parser did not find evidence in the resume. It does not prove the candidate lacks that skill.

### Optional Sentence-BERT matching

The optional semantic mode uses Sentence-BERT with the local all-MiniLM-L6-v2 model. For a required skill not found by the explicit matcher, it compares the skill text with resume lines using cosine similarity. Similarity at or above 0.78 is reported as a semantic match for recruiter review, along with the resume line used as evidence.

The semantic threshold is a heuristic. A semantic match can be incorrect, so recruiters should check the evidence before relying on it. The model runs locally after its dependencies and model files have been installed. Semantic inference is set to CPU so it works on macOS versions where PyTorch's Metal GPU backend may be incompatible.

### Explainable score breakdown

Shows the contribution and supporting reason for each scored dimension, including skills, experience, education, and project relevance when applicable. Requirements not present in the job description are left out and the remaining weights are normalized.

### Recruiter chat

Provides local, rule-based answers about the current screening results. It can list candidates with a skill, summarize a named candidate, compare rankings, report experience or education, and show identified skill gaps. This feature uses the screening data and rules in the application. It is not a general-purpose language model chatbot.

### Interview question prompts

Creates technical questions from matched and missing skills, a project question from the candidate's project excerpt, and an HR prompt. These are starting points for an interviewer to adapt.

### Screening history and comparison

Saves multiple screening sessions in the browser so recruiters can return to a previous role. Candidates from saved sessions can be compared side by side, up to three at a time. Since scores are calculated against each role's own requirements, scores from different screenings are not directly equivalent.

### Recruiter workflow and insights

Recruiters can assign candidates to Screening, Shortlisted, Interview, or Selected stages. The skill heatmap compares required-skill matches across the current candidate pool. Analytics show score distribution, skill coverage, and pipeline counts.

### Resume preview

Opens the original uploaded PDF or the extracted text beside the screening evidence. The original file can be downloaded from the preview.

## Technologies

| Technology | Role in TalentMatch AI |
| --- | --- |
| Python | Resume extraction, matching, scoring, chat rules, and interview prompts |
| Python standard library | Local HTTP server, file handling, JSON, ZIP/XML parsing, regular expressions, and routing |
| HTML | Workspace structure and page content |
| CSS | Layout, styling, and responsive presentation |
| JavaScript | Browser interactions, API requests, visualizations, IndexedDB storage, and screening navigation |
| pypdf | Extracts text from PDF files |
| DOCX XML support | Reads paragraphs from DOCX document XML using Python ZIP and XML tools |
| Sentence-Transformers | Optional local loading and use of the Sentence-BERT model |
| all-MiniLM-L6-v2 | Optional pretrained Sentence-BERT embedding model for semantic skill matching |
| unittest | Python tests for matching, scoring, and interview question behavior |

The default skill matcher and score calculation are implemented in Python with rules, aliases, and regular expressions. Sentence-BERT is optional and only adds semantic comparison of otherwise unmatched skills. The project does not train a new resume model.

## How screening works

1. The user enters a job description and selects resume files in the browser.
2. The browser sends the job description and files to the local Python HTTP server.
3. The server extracts text from TXT files, PDF pages, or DOCX paragraph XML. It returns an error when the file type is unsupported, extraction fails, or no readable text is found.
4. The matcher separates clearly labeled preferred requirements from required requirements. It recognizes supported skills and aliases, degree levels, explicit year counts, and project sections.
5. For each resume, the system records detected skills, education, experience, project evidence, matched skills, and missing skills.
6. It scores only the dimensions the job description specifies, normalizes the available weights, and ranks candidates for that role.
7. The browser displays the results, evidence, gaps, and recruiter workflow tools. The recruiter can inspect original resumes and adjust pipeline stages.

## Scoring

The default maximum weights are:

| Dimension | Default weight | When it is included |
| --- | ---: | --- |
| Skills | 55 | The job description contains recognized required skills |
| Experience | 25 | The job description states a number of years |
| Education | 10 | The job description specifies a degree level |
| Projects | 10 | The job description requests projects or a portfolio and includes required skills |

Dimensions absent from the job description are omitted. The remaining weights are rescaled so the candidate's total is on a 0 to 100 scale. Clearly labeled preferred requirements are listed separately and do not contribute to the score. If the job description contains no recognizable scoring dimensions, the candidate is shown as unscored.

Experience is estimated from the highest explicit number of years found in the text. The system does not calculate experience from employment dates. Education is based on the highest degree level detected. Project relevance counts required skills found in a labeled project section when the job description asks for projects. These are text extraction heuristics, so recruiters should verify the source resume.

For best recognition of custom skills, list them in a clear line such as `Required skills: Python, SQL, Budget forecasting`. Mark optional requirements with a separate line such as `Preferred: Tableau`.

## Run the project

Use Python 3.11 or later. Open Terminal in the project folder and run each command:

    python3 -m venv .venv
    source .venv/bin/activate
    python -m pip install -r requirements.txt
    python app.py

Open http://localhost:8000. The app server binds to 127.0.0.1. To use another port, run:

    python app.py --port 8765

Then open http://localhost:8765. If the server reports that a port is already in use, stop the other process or choose a different port.

### Enable Sentence-BERT

The regular local skill matcher works without Sentence-BERT. To enable semantic matching, install the optional dependencies and download the model once:

    python -m pip install -r requirements-semantic.txt
    python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2').save('models/all-MiniLM-L6-v2')"
    python app.py

The model download requires internet access and disk space. The application loads the saved local model automatically. Alternatively, set `RESUME_SBERT_MODEL` to a local model directory before starting the app.

## Use the workspace

1. Start a new screening and paste the job description.
2. Add one or more PDF, DOCX, or TXT resumes. Review and edit the candidate names if needed.
3. Run the screening to view the ranked list and score summaries.
4. Select a candidate to review matched skills, evidence, missing skills, and score details.
5. Preview the original resume and generate interview question prompts when useful.
6. Use the recruiter chat, skill heatmap, analytics, comparison, and pipeline views to support the review.
7. Open **Screenings** to return to another saved role. Each screening is stored separately in the browser.

The examples directory contains a sample job description and fictional resume text files that can be used to explore the workflow.

## Data, privacy, and responsible use

TalentMatch AI does not use a fixed external resume dataset to train a candidate-ranking model. Sample candidates and resume files in the examples directory are fictional. The role-specific screening runs on the job description and resumes provided by the user.

When the app is run locally, file extraction and screening occur in the local Python server. Screenings, uploaded resume content, comparison selections, and pipeline stages are stored in IndexedDB in the browser on that device. Browser profiles and different localhost ports keep separate data. Reset the workspace from its menu to delete the saved local screening data.

If the app is deployed to a remote server, uploaded files are processed by that server. The local-storage description above applies to the included local version.

Recruiters should use consistent job-related requirements, review original resumes and cited evidence, and make decisions through human review. A detected match is not proof of a qualification, and a missing match is not proof that a candidate lacks that qualification. The project does not use protected traits as scoring inputs.

## Advantages

- **More efficient first review:** brings resume extraction, requirement matching, ranking, and evidence review into one workspace.
- **Consistent role-based comparison:** applies the same stated criteria and scoring dimensions across resumes for a screening.
- **Transparent scoring:** shows dimension contributions and reasons so recruiters can inspect how a score was formed.
- **Flexible skill discovery:** combines exact skill aliases and explicit custom skills, with optional Sentence-BERT similarity.
- **Useful recruiter workflow:** saves multiple role screenings and supports candidate comparison, pipeline tracking, a skill heatmap, and analytics.
- **Interview preparation:** proposes questions based on each candidate's matched skills, identified gaps, and project evidence.
- **Local-first setup:** can run on a recruiter's machine and keep screening data in that browser's local storage.

## Project structure

    app.py                    Local HTTP server and PDF/DOCX/TXT extraction
    screening.py              Skill matching, scoring, chat, and question prompts
    static/index.html         Workspace interface and navigation
    static/style.css          Responsive visual design
    static/app.js             Browser behavior, API calls, IndexedDB, and views
    examples/                 Fictional role description and resumes
    tests/test_screening.py   Python unit tests
    requirements.txt          Core dependency: pypdf
    requirements-semantic.txt Optional Sentence-Transformers dependencies

## Tests

Run the Python tests and check the browser JavaScript syntax with:

    python -m unittest discover -s tests -v
    node --check static/app.js

## Credits

The default skill and education vocabularies are maintained in screening.py. The optional semantic matcher uses the pretrained all-MiniLM-L6-v2 model from the Sentence-Transformers ecosystem. No external resume dataset is included; the example candidate records are fictional.
