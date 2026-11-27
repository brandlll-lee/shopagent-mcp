"""Verify the forward migration against populated historical SQLite state."""
import json
from pathlib import Path
import sqlite3
import unittest

ROOT=Path(__file__).resolve().parents[1]
class MigrationTest(unittest.TestCase):
 def test_preserves_purchase_facts_and_frozen_approval(self):
  db=sqlite3.connect(':memory:')
  db.execute('PRAGMA foreign_keys=ON')
  for path in sorted((ROOT/'migrations').glob('*.sql'))[:5]:db.executescript(path.read_text(encoding='utf-8-sig'))
  owner='11111111-1111-4111-8111-111111111111';checkout='22222222-2222-4222-8222-222222222222';order='33333333-3333-4333-8333-333333333333'
  db.execute('INSERT INTO sessions(id,token_digest) VALUES (?,?)',(owner,'token-hash'))
  db.execute('INSERT INTO carts(session_id,version) VALUES (?,?)',(owner,2))
  db.execute('INSERT INTO cart_items VALUES (?,?,?)',(owner,'variant',2))
  snapshot=json.dumps({'cart':{'items':[{'variant_id':'variant','quantity':2}]}})
  db.execute('INSERT INTO checkouts VALUES (?,?,?,?,?,?,?,?)',(checkout,owner,2,snapshot,'digest','facts','key','fingerprint'))
  db.execute('INSERT INTO buyer_reviews VALUES (?,?,?,?,?)',(checkout,'review-hash','digest',9999999999,123))
  db.execute('INSERT INTO payment_orders(id,session_id,checkout_id,key_digest,fingerprint,snapshot,snapshot_digest,total,app_url,created_at,state) VALUES (?,?,?,?,?,?,?,?,?,?,?)',(order,owner,checkout,'payment-key','payment-fingerprint',snapshot,'digest',1580,'https://example.test',123,'PAYMENT_UNCERTAIN'))
  db.execute('INSERT INTO payment_events VALUES (?,?,?,?,?)',('event',order,'test','cs_test_migration',123))
  db.commit()
  db.executescript((ROOT/'migrations/0006_purchase_lifecycle.sql').read_text(encoding='utf-8-sig'))
  self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(),[])
  self.assertEqual(db.execute('SELECT snapshot,snapshot_digest,key_digest,fingerprint FROM checkouts').fetchone(),(snapshot,'digest','key','fingerprint'))
  self.assertEqual(db.execute('SELECT cart_id,status FROM checkouts').fetchone(),(checkout,'PAYMENT_FROZEN'))
  self.assertEqual(db.execute('SELECT state,cart_id,total FROM payment_orders').fetchone(),('PAYMENT_UNCERTAIN',checkout,1580))
  self.assertEqual(db.execute('SELECT confirmed_at FROM buyer_reviews').fetchone(),(123,))
  self.assertEqual(db.execute('SELECT quantity FROM cart_items WHERE cart_id=?',(checkout,)).fetchone(),(2,))
  self.assertEqual(db.execute('SELECT COUNT(*) FROM payment_events').fetchone(),(1,))
if __name__=='__main__':unittest.main()
