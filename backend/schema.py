# central location for all station token table and column names

STATION_TOKENS = "station_tokens"

class TokenCols:
    ID = "station_token_id"
    STATION_ID = "station_id"
    VALUE = "token_value"
    VALID_FROM = "valid_from"
    VALID_TO = "valid_to"
    STATUS = "status"
    REPLACED_BY = "replaced_by_token_id"

class TokenStatus:
    ACTIVE = "active"
    REPLACED = "replaced"