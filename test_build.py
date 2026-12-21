import csv
import unittest
from datetime import date
from unittest.mock import patch

from build import refresh, validate


class DirectoryTests(unittest.TestCase):
    def setUp(self):
        with open('resources.tsv', encoding='utf-8') as f:
            self.row = next(csv.DictReader(f, delimiter='\t'))

    def test_invalid_sources_and_duplicate_entries_are_rejected(self):
        for field, value in [('url','http://example.org'), ('url','https://127.0.0.1/'),
                             ('name','=SUM(A1:A2)'), ('card','Probably'), ('access','Forever')]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate([{**self.row, field:value}],date.max)
        with self.assertRaises(ValueError):
            validate([self.row,dict(self.row)],date.max)

    @patch('build.probe',return_value=0)
    def test_total_outage_does_not_replace_snapshot(self, probe):
        with self.assertRaises(RuntimeError):
            refresh([self.row,dict(self.row)],{},'2026-12-22',True)
        probe.assert_called_once()

    @patch('build.probe')
    def test_partial_failure_preserves_last_success(self, probe):
        old = {'items':[dict(self.row,added='2026-12-01',lastReachable='2026-12-21')]}
        probe.side_effect = lambda url: 403 if url==self.row['url'] else 200
        results = refresh([self.row,dict(self.row,name='Another',url='https://example.org')],old,'2026-12-22',True)
        self.assertEqual(results[0]['status'],403)
        self.assertEqual(results[0]['lastReachable'],'2026-12-21')
        self.assertEqual(results[1]['lastReachable'],'2026-12-22')
