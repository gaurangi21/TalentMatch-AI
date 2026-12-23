import base64
import io
import json
import mimetypes
import re
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from xml.etree import ElementTree
from screening import screen, questions, chat

ROOT = Path(__file__).resolve().parent
JD = """Senior Machine Learning Engineer
We are looking for an engineer with 4+ years of experience and a Bachelor's degree.
Required skills: Python, SQL, Machine Learning, NLP, PyTorch, Docker, AWS, Git.
Experience with end-to-end machine learning projects and model deployment is required."""
SAMPLES = [
    ("Aarav Mehta", 5, "Master's", "Python, SQL, Machine Learning, NLP, PyTorch, Docker, AWS, Git, FastAPI", "Built an NLP document classification pipeline with PyTorch and Docker. Deployed Python models on AWS."),
    ("Ananya Sharma", 4, "Bachelor's", "Python, SQL, Machine Learning, NLP, PyTorch, Docker, Git, Pandas", "Developed a Python NLP search application using PyTorch and SQL."),
    ("Rohan Iyer", 6, "Master's", "Python, SQL, Machine Learning, TensorFlow, Docker, AWS, Git", "Deployed a Machine Learning service using Python, Docker and AWS."),
    ("Kavya Nair", 3, "Bachelor's", "Python, SQL, Machine Learning, NLP, Pandas, Git", "Built a Python NLP analysis project using SQL and Pandas."),
    ("Aditya Rao", 2, "Bachelor's", "Python, SQL, Pandas, Git, Tableau", "Created a SQL reporting dashboard with Tableau."),
]
def demo():
    return [{"id": str(i+1), "name": name, "filename": name.lower().replace(" ", "_") + ".txt",
             "text": f"{name}\nSummary\n{exp} years of experience\nEducation\n{edu} degree\nSkills\n{skills}\nProjects\n{project}"}
            for i,(name,exp,edu,skills,project) in enumerate(SAMPLES)]

def extract_file(filename, data):
    ext = Path(filename).suffix.lower()
    if ext == ".txt":
        return data.decode("utf-8", errors="replace")
    if ext == ".pdf":
        try:
            from pypdf import PdfReader
        except ImportError:
            raise ValueError("PDF support requires installing requirements.txt.")
        return "\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages)
    if ext == ".docx":
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            info = z.getinfo("word/document.xml")
            if info.file_size > 15_000_000:
                raise ValueError("Document is too large.")
            tree = ElementTree.fromstring(z.read(info))
            ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
            return "\n".join("".join(t.text or "" for t in p.findall(".//w:t", ns)) for p in tree.findall(".//w:p", ns))
    raise ValueError("Use PDF, DOCX or TXT files.")

class Handler(BaseHTTPRequestHandler):
    def send_json(self, value, status=200):
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/api/demo":
            candidates = demo()
            return self.send_json({"jd": JD, "inputs": candidates, "result": screen(JD, candidates)})
        path = {"/": "index.html", "/style.css": "style.css", "/app.js": "app.js"}.get(self.path.split("?")[0])
        if not path:
            return self.send_error(404)
        data = (ROOT / "static" / path).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(path)[0] or "application/octet-stream")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size > 45_000_000 or size <= 0:
                return self.send_json({"error": "Request is too large or empty."}, 400)
            body = json.loads(self.rfile.read(size))
            if self.path == "/api/extract":
                files = body.get("files", [])
                if len(files) > 30:
                    raise ValueError("Upload up to 30 resumes at a time.")
                out = []
                for i, f in enumerate(files):
                    data = base64.b64decode(f["data"], validate=True)
                    if len(data) > 10_000_000:
                        raise ValueError("Each file must be under 10 MB.")
                    name = Path(f["name"]).name
                    text = extract_file(name, data).strip()
                    if not text:
                        raise ValueError(f"No text found in {name}. Scanned PDFs need OCR first.")
                    out.append({"id": str(i+1), "name": Path(name).stem.replace("_", " ").replace("-", " ").title(), "filename": name, "text": text})
                return self.send_json({"inputs": out})
            if self.path == "/api/screen":
                jd = body.get("jd", "").strip()
                inputs = body.get("inputs", [])
                if not jd or not inputs or len(inputs) > 30:
                    raise ValueError("Provide a job description and 1–30 resumes.")
                return self.send_json(screen(jd, inputs))
            if self.path == "/api/chat":
                return self.send_json({"answer": chat(body.get("question", ""), body["result"])})
            if self.path == "/api/questions":
                return self.send_json({"questions": questions(body["candidate"], body["required"])})
            self.send_error(404)
        except (ValueError, KeyError, OSError, TypeError, zipfile.BadZipFile) as exc:
            self.send_json({"error": str(exc)}, 400)

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    print(f"Resume screening workspace: http://localhost:{args.port}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()
