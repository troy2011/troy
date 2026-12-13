-- Preserve the former free ship for every registered player at the changeover.
-- Existing loadouts and wallets are left untouched.
INSERT INTO ship_ownership(user_id,ship_id,mutation,applied)
SELECT user_id,'ranger','starter-ranger-legacy-v1',1 FROM profiles WHERE true
ON CONFLICT(user_id,ship_id) DO NOTHING;
