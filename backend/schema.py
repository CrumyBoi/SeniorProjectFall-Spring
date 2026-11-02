# central location for all station token table and column names

STATIONS = "stations"
STATION_TOKENS = "station_tokens"
TICKETS = "tickets"
SCAN_EVENTS = "scan_events"
STATION_SESSIONS = "station_sessions"

class StationCols:
    ID = "station_id"
    NAME = "station_name"
    MANAGER_PHONE = "manager_phone"
    LATITUDE = "latitude"
    LONGITUDE = "longitude"

class TokenCols:
    ID = "station_token_id"
    STATION_ID = "station_id"
    VALUE = "token_value"            # stores the HASH of the token
    STATUS = "status"
    VALID_FROM = "valid_from"
    VALID_TO = "valid_to"
    REPLACED_BY = "replaced_by_token_id"
    UPDATED_AT = "updated_at"

class TokenStatus:                   # TODO: confirm
    ACTIVE = "active"
    REPLACED = "replaced"
    REVOKED = "revoked"

class TicketCols:
    ID = "ticket_id"
    CODE = "ticket_code"             # HASH of the ticket token
    STATUS = "status"
    ISSUED_AT = "issued_at"
    EXPIRES_AT = "expires_at"
    REDEEMED_AT = "redeemed_at"

class TicketStatus:                  # TODO: confirm
    ISSUED = "issued"
    REDEEMED = "redeemed"

class ScanCols:
    ID = "event_id"
    STATION_ID = "station_id"
    TICKET_ID = "ticket_id"
    STATUS = "status"
    FAILURE_REASON = "failure_reason"
    LATITUDE = "latitude"
    LONGITUDE = "longitude"
    GPS_ACCURACY = "gps_accuracy"

class ScanStatus:
    SUCCESS = "scanned_at_station"   # TODO: confirm
    FAILED = "failed"

class SessionCols:
    STATION_ID = "station_id"
    HASH = "session_hash"
    CREATED_AT = "created_at"
    EXPIRES_AT = "expires_at"
    REVOKED_AT = "revoked_at"