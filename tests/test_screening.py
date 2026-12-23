import io
import unittest
import zipfile
from app import JD, demo, extract_file
from screening import screen, extract_skills, questions, chat, split_requirements

class ScreeningTests(unittest.TestCase):
    def test_demo_rank_and_explanations(self):
        r = screen(JD, demo())
        self.assertEqual(len(r["candidates"]), 5)
        scores = [c["score"] for c in r["candidates"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual(r["candidates"][0]["name"], "Aarav Mehta")
        self.assertTrue(all(0 <= n <= 100 for n in scores))
        self.assertAlmostEqual(sum(d["max"] for d in r["candidates"][0]["breakdown"]), 100)

    def test_aliases_and_boundaries(self):
        self.assertIn("SQL", extract_skills("PostgreSQL"))
        self.assertNotIn("Java", extract_skills("JavaScript"))
        self.assertNotIn("Git", extract_skills("digital"))

    def test_preferred_and_custom_skills(self):
        r = screen("Required skills: Budget forecasting, Python.\nPreferred: AWS.",
                   [{"id":"1","name":"Test","text":"Budget forecasting and Python"}])
        self.assertIn("Budget forecasting", r["required"])
        self.assertNotIn("AWS", r["required"])
        self.assertIn("AWS", r["preferred"])
        self.assertEqual(r["candidates"][0]["score"], 100)

    def test_missing_requirements(self):
        r = screen("A role", [{"id":"1","name":"Test","text":"A person"}])
        self.assertIsNone(r["candidates"][0]["score"])

    def test_questions_and_chat_grounded(self):
        r = screen(JD, demo())
        c = r["candidates"][0]
        qs = questions(c, r["required"])
        self.assertEqual({q["type"] for q in qs}, {"Technical","Project","HR"})
        self.assertIn("classification", next(q["question"] for q in qs if q["type"] == "Project"))
        self.assertIn("Aarav Mehta", chat("Who has Python?", r))
        self.assertIn("AWS", chat("Show skill gaps", r))

    def test_file_extraction(self):
        self.assertEqual(extract_file("a.txt", b"Python"), "Python")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Python</w:t></w:r></w:p></w:body></w:document>')
        self.assertEqual(extract_file("a.docx", buf.getvalue()), "Python")
        with self.assertRaises(ValueError):
            extract_file("a.exe", b"test")

if __name__ == "__main__":
    unittest.main()
