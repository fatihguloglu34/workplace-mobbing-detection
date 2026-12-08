"""Serve the local, trusted training artifact over HTTP."""

import json
import logging
import math
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import joblib
import pandas as pd

# The notebook saved these classes as __main__ symbols. Running this module
# as the entry point restores those names before joblib loads the pipeline.
from model.transformers import BooleanToNumeric, ColumnDropper, Log1pTransformer, UpperWinsorizer

DIRECTORY = Path(__file__).resolve().parent
MAX_BODY_BYTES = 16_384


class Predictor:
    def __init__(self):
        self.model = joblib.load(DIRECTORY / "logistic_regression_pipeline.pkl")
        self.threshold = float((DIRECTORY / "decision_threshold.txt").read_text(encoding="utf-8").strip())
        if not 0 <= self.threshold <= 1:
            raise ValueError("Decision threshold must be between 0 and 1")
        self.columns = list(self.model.feature_names_in_)
        self.positive_index = list(self.model.classes_).index(1)

    def predict(self, features):
        if not isinstance(features, dict) or set(features) != set(self.columns):
            raise ValueError("Supply exactly the features expected by the trained model")
        for value in features.values():
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
                raise ValueError("Model features must be finite numbers")
        frame = pd.DataFrame([[features[name] for name in self.columns]], columns=self.columns)
        probability = float(self.model.predict_proba(frame)[0, self.positive_index])
        if not 0 <= probability <= 1:
            raise RuntimeError("The model returned an invalid probability")
        return {"probability": probability, "threshold": self.threshold}


def handler_for(predictor):
    class Handler(BaseHTTPRequestHandler):
        def respond(self, status, body):
            payload = json.dumps(body, allow_nan=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            if self.path == "/health":
                self.respond(200, {"model": True})
            else:
                self.respond(404, {"error": "Not found"})

        def do_POST(self):
            if self.path != "/predict":
                self.respond(404, {"error": "Not found"})
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= MAX_BODY_BYTES:
                    self.respond(413, {"error": "Invalid request length"})
                    return
                features = json.loads(self.rfile.read(size))
                result = predictor.predict(features)
            except (ValueError, OverflowError) as error:
                self.respond(422, {"error": str(error)})
            except Exception:
                logging.exception("Prediction failed")
                self.respond(500, {"error": "Prediction failed"})
            else:
                self.respond(200, result)

    return Handler


if __name__ == "__main__":
    host = os.environ.get("MODEL_HOST", "127.0.0.1")
    port = int(os.environ.get("MODEL_PORT", "8001"))
    with ThreadingHTTPServer((host, port), handler_for(Predictor())) as server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
