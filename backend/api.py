# HTTP routes the frontend calls
# hashing and token checks happen on the server so secrets never reach the app

import secrets

from fastapi import Depends, FastAPI, Header, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from auth import COOKIE_NAME, SESSION_HOURS, activate_station, require_station, require_station_optional
from config import APP_ORIGIN, COOKIE_SECURE, EPIC_API_KEY
from repos.stations_repo import get_station
from schema import SessionCols, StationCols, TicketCols
from scans import process_scan
from tickets import issue_ticket

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        APP_ORIGIN,
        "http://localhost:19006",
        "http://127.0.0.1:19006",
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Station-Session"],
)

class ActivateRequest(BaseModel):
    token: str

class ScanRequest(BaseModel):
    station_id: str | None = Field(default=None)
    ticket_token: str = Field(min_length=20, max_length=128)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    accuracy: float | None = Field(default=None, ge=0)

def _valid_api_key(provided: str | None) -> bool:
    if not EPIC_API_KEY or not provided:
        return False
    return secrets.compare_digest(provided.encode(), EPIC_API_KEY.encode())

def station_summary(session: dict) -> dict:
    station = get_station(session[SessionCols.STATION_ID])
    if station is None:
        raise HTTPException(status_code=401, detail="Station no longer exists")
    return {
        "station_name": station[StationCols.NAME],
        "expires_at": session[SessionCols.EXPIRES_AT],
    }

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
    return {
        **station_summary(session),
        "session_token": raw_session,
    }

@app.get("/api/station/me")
def current_station(response: Response, session: dict = Depends(require_station)):
    response.headers["Cache-Control"] = "no-store"
    return station_summary(session)

@app.post("/api/scans")
def record_scan(body: ScanRequest, response: Response, session: dict | None = Depends(require_station_optional)):
    response.headers["Cache-Control"] = "no-store"
    station_id = session[SessionCols.STATION_ID] if session else body.station_id
    if not station_id:
        raise HTTPException(status_code=401, detail="Station not activated")
    return process_scan(
        station_id,
        body.ticket_token,
        body.latitude,
        body.longitude,
        body.accuracy,
    )

@app.post("/api/tickets")
def create_ticket_for_epic(response: Response, x_api_key: str | None = Header(default=None)):
    if not EPIC_API_KEY:
        raise HTTPException(status_code=503, detail="Ticket issuing is not configured")
    if not _valid_api_key(x_api_key):
        raise HTTPException(status_code=401, detail="Invalid API key")
    url, ticket = issue_ticket()
    response.headers["Cache-Control"] = "no-store"
    return {"url": url, "expires_at": ticket[TicketCols.EXPIRES_AT]}