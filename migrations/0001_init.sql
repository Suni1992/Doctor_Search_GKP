CREATE TABLE doctors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  qualification TEXT NOT NULL DEFAULT '',
  reg_no TEXT NOT NULL DEFAULT '',
  reg_checked INTEGER NOT NULL DEFAULT 0,
  start_year INTEGER,
  fee INTEGER,
  clinic TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  days TEXT NOT NULL DEFAULT '1111110',
  m_from TEXT NOT NULL DEFAULT '',
  m_to TEXT NOT NULL DEFAULT '',
  e_from TEXT NOT NULL DEFAULT '',
  e_to TEXT NOT NULL DEFAULT '',
  consent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  is_sample INTEGER NOT NULL DEFAULT 0,
  updated_on TEXT NOT NULL
);
CREATE INDEX doctors_status ON doctors(status);

-- One row per visitor, per day, per action. Repeat taps are not counted twice.
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  doctor_id INTEGER NOT NULL DEFAULT 0,
  specialty TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  q TEXT NOT NULL DEFAULT '',
  results INTEGER NOT NULL DEFAULT 0,
  visitor TEXT NOT NULL,
  UNIQUE (day, visitor, kind, doctor_id, specialty, area, q)
);

CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id INTEGER NOT NULL,
  problem TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  day TEXT NOT NULL
);

CREATE TABLE limits (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL
);
