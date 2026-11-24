# checks that every table responds and every column in schema.py exists
import schema
from db import supabase

CHECKS = {
    schema.STATIONS: schema.StationCols,
    schema.STATION_TOKENS: schema.TokenCols,
    schema.TICKETS: schema.TicketCols,
    schema.SCAN_EVENTS: schema.ScanCols,
    schema.STATION_SESSIONS: schema.SessionCols,
}

failed = False
for table, cols in CHECKS.items():
    names = [v for k, v in vars(cols).items() if not k.startswith("_")]
    try:
        supabase.table(table).select(",".join(names)).limit(1).execute()
        print("OK  ", table)
    except Exception as exc:
        failed = True
        print("FAIL", table, "-", exc)

raise SystemExit(1 if failed else 0)