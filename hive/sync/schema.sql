-- One save per person. "who" is GitHub's number for them; no name or address is kept.
CREATE TABLE IF NOT EXISTS saves (who INTEGER PRIMARY KEY, rev INTEGER NOT NULL, save TEXT NOT NULL, at INTEGER NOT NULL, device TEXT NOT NULL, far INTEGER NOT NULL);
