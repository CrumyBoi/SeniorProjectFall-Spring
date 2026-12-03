# Vercel Python Serverless Function entrypoint for the FastAPI backend.
# Loads backend/api.py by file path to avoid colliding with this root `api` directory name.

import importlib.util
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_spec = importlib.util.spec_from_file_location("kitfox_backend_api", BACKEND_DIR / "api.py")
if _spec is None or _spec.loader is None:
    raise RuntimeError("Could not load backend/api.py")

_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_module)

app = _module.app
