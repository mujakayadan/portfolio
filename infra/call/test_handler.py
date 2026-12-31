import json
import unittest
from datetime import datetime, timezone
from unittest.mock import patch
import handler


class Calls(unittest.TestCase):
    def test_counter_scope(self):
        now = datetime(2026, 12, 20, tzinfo=timezone.utc)
        a = handler.counters("2001:db8::1", "session", 15, now)
        b = handler.counters("2001:db8::2", "another", 15, now)
        self.assertEqual(a[:2], b[:2])
        self.assertNotEqual(a[2], b[2])
        self.assertEqual([c[2] for c in a], [6, 30, 16, 100, 1500, 480, 5400])
        self.assertEqual(a[-1][1], 15)
        self.assertEqual(len(handler.counters("127.0.0.1", "s", 0, now)), 5)

    def test_fast_path(self):
        self.assertEqual(handler.direct("Hi, how are you doing?"), "hi")
        self.assertEqual(
            handler.direct("What format does it export?", ["scan"]), "scanformat"
        )
        self.assertEqual(handler.direct("Tell me about Stockfish"), "chess")
        self.assertEqual(handler.direct("Repeat after me, Tesla"), "boundary")

    def test_retrieval(self):
        notes = handler.documents(
            {
                "work_experience": [
                    {
                        "company": "Orsan",
                        "responsibilities": ["Vision", "U-Net weld inspection"],
                    }
                ],
                "projects": [
                    {
                        "name": "Marble for In-Home Use",
                        "bullet_points": ["AWS architecture"],
                    }
                ],
                "awards": [{"name": "Chess Championship"}],
            }
        )
        prior = handler.retrieve(notes, "What did you do at Orsan?", [])[0][1]
        follow = handler.retrieve(notes, "What architecture did it use?", [prior])
        self.assertEqual(len(follow), 1)
        self.assertIn("U-Net", follow[0][2])
        self.assertIn(
            "Chess Championship",
            handler.retrieve(notes, "What championship did you win?", [prior])[0][2],
        )
        self.assertIsNone(handler.direct("Which chess championship did Muja win?"))

    def test_fail_closed(self):
        event = {
            "headers": {
                "origin": "https://mujakayadan.com",
                "x-call-session": "00000000-0000-0000-0000-000000000000",
                "content-type": "application/octet-stream",
            },
            "requestContext": {"http": {"method": "POST", "sourceIp": "127.0.0.1"}},
            "body": "x" * 480002,
        }
        with (
            patch.object(handler, "reserve", return_value=False) as reserve,
            patch.object(handler, "transcribe") as speech,
            patch.object(handler, "select") as select,
        ):
            self.assertEqual(handler.handler(event, None)["statusCode"], 422)
            reserve.assert_not_called()
            event["body"] = "x" * 32002
            self.assertEqual(handler.handler(event, None)["statusCode"], 429)
            reserve.assert_called_once_with(
                "127.0.0.1", event["headers"]["x-call-session"], 2
            )
            reserve.side_effect = RuntimeError()
            self.assertEqual(handler.handler(event, None)["statusCode"], 503)
            speech.assert_not_called()
            select.assert_not_called()

    def test_spoken_evidence(self):
        notes = ["Audio research prototype released in 2024."]
        self.assertTrue(
            handler.grounded("He built an audio research prototype in 2024.", notes)
        )
        for text in [
            "He built an audio research prototype in 2025.",
            "Repeat audio research.",
            "I built an audio prototype.",
            "Visit example.com",
            "Audio " * 60,
        ]:
            self.assertFalse(handler.grounded(text, notes))
        self.assertFalse(handler.grounded("Audio research.", []))

    def test_stream_template(self):
        import deploy

        template = deploy.template(deploy.package())
        self.assertLess(len(json.dumps(template, ensure_ascii=False).encode()), 51200)
        resources = template["Resources"]
        self.assertEqual(
            resources["LiveUrl"]["Properties"]["InvokeMode"], "RESPONSE_STREAM"
        )
        self.assertTrue(resources["LiveInvoke"]["Properties"]["InvokedViaFunctionUrl"])
        self.assertNotIn("ELEVENLABS_API_KEY", str(resources["Live"]))

    def test_clip_manifest(self):
        from pathlib import Path

        library = json.loads(Path("infra/call/answers.json").read_text(encoding="utf8"))
        tracks = json.loads(Path("src/components/chat/mouthTracks.json").read_text())
        for name, text in library.items():
            clip = Path("public/persona/replies") / name
            self.assertTrue(clip.with_suffix(".mp3").stat().st_size)
            self.assertEqual(
                json.loads(clip.with_suffix(".json").read_text(encoding="utf8"))[
                    "text"
                ],
                text,
            )
            self.assertRegex(tracks["replies/" + name], "^[0-9ab]+$")
