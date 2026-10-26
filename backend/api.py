# HTTP routes the frontend calls
# hashing and token checks happen on the server so secrets never reach the app

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from auth import COOKIE_NAME, SESSION_HOURS, activate_station, require_station
from config import APP_ORIGIN, COOKIE_SECURE
from repos.stations_repo import get_station

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[APP_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

class ActivateRequest(BaseModel):
    token: str

@app.post("/api/station/activate")
def activate(body: ActivateRequest, response: Response):
    result = activate_station(body.token)
    if result is None:
        raise HTTPException(status_code=401, detail="Invalid or expired link")

    raw_session, session = result
    response.set_cookie(
        key=COOKIE_NAME,
        value=raw_session,
        max_age=SESSION_HOURS * 3600,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    response.headers["Cache-Control"] = "no-store"
    station = get_station(session["station_id"])
    return {"station_name": station["station_name"], "expires_at": session["expires_at"]}

@app.get("/api/station/me")
def current_station(session: dict = Depends(require_station)):
    station = get_station(session["station_id"])
    return {"station_name": station["station_name"], "expires_at": session["expires_at"]}