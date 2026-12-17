-- V2 callback idempotency: database-enforced uniqueness for anonymous records.
-- Forward-only DDL (no DML, no data rewrite). Keep uk_idem and add the
-- functional unique index uk_idem_anonymous on (scope, idempotency_key,
-- IF(user_id IS NULL, 1, NULL)).
-- Anonymous rows (user_id IS NULL) map to 1, so two anonymous rows with the
-- same scope and idempotency_key collide with a duplicate-key error. Real
-- users (including user_id = 0) map to NULL, and MySQL unique indexes allow
-- multiple NULLs, so authenticated rows, and anonymous-vs-authenticated rows,
-- never conflict through this index. If historical anonymous duplicates
-- exist, creating the index fails explicitly instead of rewriting records.
CREATE UNIQUE INDEX uk_idem_anonymous
  ON edu_idempotency_record (scope, idempotency_key, (IF(user_id IS NULL, 1, NULL)));
