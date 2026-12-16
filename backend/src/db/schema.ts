// Append new numbered migrations. Never mutate a migration that has been released.
export const migrations = [
  `
CREATE TABLE restaurants (
 id smallint PRIMARY KEY CHECK(id=1), name text NOT NULL,
 currency text NOT NULL DEFAULT 'INR', timezone text NOT NULL DEFAULT 'Asia/Kolkata'
);
INSERT INTO restaurants(id,name) VALUES(1,'Saffron Kitchen');
CREATE TABLE staff_users (
 id serial PRIMARY KEY, restaurant_id smallint NOT NULL DEFAULT 1 REFERENCES restaurants,
 name text NOT NULL, email text NOT NULL UNIQUE CHECK(lower(email)=email), password_hash text NOT NULL,
 active boolean NOT NULL DEFAULT true, must_change boolean NOT NULL DEFAULT true, version integer NOT NULL DEFAULT 1
);
CREATE TABLE staff_roles (name text PRIMARY KEY);
INSERT INTO staff_roles VALUES ('ADMIN'), ('MANAGER'), ('KITCHEN');
CREATE TABLE staff_user_roles (
 user_id integer REFERENCES staff_users, role text REFERENCES staff_roles, PRIMARY KEY(user_id,role)
);
CREATE TABLE staff_sessions (
 token_hash text PRIMARY KEY, user_id integer NOT NULL REFERENCES staff_users, version integer NOT NULL,
 last_seen timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL
);
CREATE INDEX session_users ON staff_sessions(user_id);
CREATE TABLE audit_logs (
 id bigserial PRIMARY KEY, actor integer REFERENCES staff_users, action text NOT NULL,
 target_id integer, created_at timestamptz NOT NULL DEFAULT now()
);
`,
  `
CREATE TABLE dishes (
 id serial PRIMARY KEY, name text NOT NULL, category text NOT NULL,
 price integer NOT NULL CHECK (price BETWEEN 1 AND 10000000),
 available boolean NOT NULL DEFAULT true, revision integer NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX dish_names ON dishes(lower(name));
CREATE TABLE visits (
 id serial PRIMARY KEY, table_no integer NOT NULL CHECK(table_no BETWEEN 1 AND 999),
 state text NOT NULL DEFAULT 'OPEN' CHECK(state IN ('OPEN','BILLED','PAID','CANCELLED')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX active_tables ON visits(table_no) WHERE state IN ('OPEN','BILLED');
CREATE TABLE orders (
 id serial PRIMARY KEY, visit_id integer NOT NULL REFERENCES visits, request text NOT NULL,
 decision text NOT NULL DEFAULT 'PENDING' CHECK(decision IN ('PENDING','ACCEPTED','REJECTED')),
 rejection text, created_by integer NOT NULL REFERENCES staff_users,
 submitted_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz, decided_by integer REFERENCES staff_users,
 operation_id uuid NOT NULL UNIQUE,
 CHECK((decision='REJECTED')=(rejection IS NOT NULL))
);
CREATE INDEX orders_by_visit ON orders(visit_id);
CREATE TABLE order_items (
 id serial PRIMARY KEY, order_id integer NOT NULL REFERENCES orders, dish_id integer NOT NULL REFERENCES dishes,
 name text NOT NULL, price integer NOT NULL CHECK(price>0), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 50),
 note text NOT NULL, status text NOT NULL DEFAULT 'WAITING'
 CHECK(status IN ('WAITING','CANCELLED','QUEUED','PREPARING','READY','SERVED')),
 changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lines_by_order ON order_items(order_id);
CREATE TABLE bills (
 id serial PRIMARY KEY, visit_id integer NOT NULL UNIQUE REFERENCES visits, amount bigint NOT NULL CHECK(amount>0),
 issued_at timestamptz NOT NULL DEFAULT now(), issued_by integer NOT NULL REFERENCES staff_users,
 method text CHECK(method IN ('CASH','CARD','UPI')), paid_at timestamptz, paid_by integer REFERENCES staff_users,
 CHECK((method IS NULL)=(paid_at IS NULL) AND (paid_at IS NULL)=(paid_by IS NULL))
);
`,
  `
CREATE TABLE staff_feature_settings (
 role text PRIMARY KEY REFERENCES staff_roles(name),
 disabled text[] NOT NULL DEFAULT '{}',
 version integer NOT NULL DEFAULT 0
);
INSERT INTO staff_feature_settings(role) SELECT name FROM staff_roles;
`,
];
