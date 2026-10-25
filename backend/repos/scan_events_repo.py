# writes scan attempts to scan_events
# station_id and ticket_id may be empty so failed scans are still logged with failure_reason

from db import supabase
from schema import SCAN_EVENTS, ScanCols as C

def create_scan_event(
    status: str,
    station_id: str | None = None,
    ticket_id: str | None = None,
    failure_reason: str | None = None,
    latitude: float | None = None,
    longitude: float | None = None,
    gps_accuracy: float | None = None,
) -> dict:
    result = supabase.table(SCAN_EVENTS).insert({
        C.STATUS: status,
        C.STATION_ID: station_id,
        C.TICKET_ID: ticket_id,
        C.FAILURE_REASON: failure_reason,
        C.LATITUDE: latitude,
        C.LONGITUDE: longitude,
        C.GPS_ACCURACY: gps_accuracy,
    }).execute()
    return result.data[0]