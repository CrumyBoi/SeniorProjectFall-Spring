# demo helper, not used in production
# python demo_tools.py station [station name]   new weekly link for a station, saves its QR
# python demo_tools.py ticket                   issues a ticket (stands in for Epic), saves its QR
# the images contain live tokens, so each run overwrites the last and the folder is git-ignored

import sys
from pathlib import Path

from qr_codes import qr_png_bytes
from repos.stations_repo import get_all_stations
from repos.tokens_repo import create_token, replace_other_active_tokens
from schema import StationCols, TokenCols
from station_tokens import new_station_link
from tickets import issue_ticket

OUT = Path(__file__).parent / "demo_output"

def save_qr(name: str, url: str) -> Path:
    OUT.mkdir(exist_ok=True)
    path = OUT / name
    path.write_bytes(qr_png_bytes(url))
    return path

def station_link(name: str | None) -> None:
    station = next((s for s in get_all_stations()
                    if not name or s[StationCols.NAME] == name), None)
    if station is None:
        raise SystemExit("station not found")
    url, token_hash = new_station_link()
    new_token = create_token(station[StationCols.ID], token_hash)
    replace_other_active_tokens(station[StationCols.ID], new_token[TokenCols.ID])
    path = save_qr("station_qr.png", url)
    print(f"Station: {station[StationCols.NAME]}\nLink: {url}\nQR image: {path}")

def ticket() -> None:
    url, _ = issue_ticket()
    path = save_qr("ticket_qr.png", url)
    print(f"Ticket link: {url}\nQR image: {path}")

if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    if command == "station":
        station_link(sys.argv[2] if len(sys.argv) > 2 else None)
    elif command == "ticket":
        ticket()
    else:
        raise SystemExit("usage: python demo_tools.py station [name] | ticket")