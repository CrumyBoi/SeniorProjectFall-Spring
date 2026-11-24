# Checks tickets store only a hash and the URL carries the raw token

import tickets
from station_tokens import hash_token

def test_issue_ticket_stores_only_the_hash(mocker):
    create = mocker.patch("tickets.create_ticket", return_value={"ticket_id": "t1"})

    url, _ = tickets.issue_ticket()

    token = url.rsplit("/", 1)[1]
    stored_hash = create.call_args.args[0]
    assert stored_hash == hash_token(token)
    assert token not in stored_hash

def test_url_uses_ticket_path(mocker):
    mocker.patch("tickets.create_ticket", return_value={})
    url, _ = tickets.issue_ticket()
    assert "/t/" in url

def test_two_tickets_get_different_tokens(mocker):
    mocker.patch("tickets.create_ticket", return_value={})
    first, _ = tickets.issue_ticket()
    second, _ = tickets.issue_ticket()
    assert first != second