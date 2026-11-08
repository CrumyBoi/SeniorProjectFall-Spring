# reads the stations table

from db import supabase
from schema import STATIONS, StationCols as C

def get_all_stations() -> list[dict]:
    return supabase.table(STATIONS).select("*").execute().data

def get_station(station_id: str) -> dict | None:
    result = supabase.table(STATIONS).select("*").eq(C.ID, station_id).limit(1).execute()
    return result.data[0] if result.data else None