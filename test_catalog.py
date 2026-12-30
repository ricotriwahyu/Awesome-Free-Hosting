import unittest
from io import StringIO
from pathlib import Path

from check_catalog import check


class CatalogValidation(unittest.TestCase):
    def setUp(self):
        header, sample = Path('resources.tsv').read_text(encoding='utf-8').splitlines()[:2]
        self.columns = header.split('\t')
        self.sample = dict(zip(self.columns, sample.split('\t')))
        self.base = header + '\n' + sample + '\n'

    def appended(self, **fields):
        row = dict(self.sample, **fields)
        return StringIO(self.base + '\t'.join(row[k] for k in self.columns) + '\n')

    def test_invalid_submissions(self):
        for fields in [dict(icon=''), dict(name=self.sample['name'].upper()),
                       dict(url='https://example.org/pricing?ref=partner'),
                       dict(url='https://example.org/invite/reward'),
                       dict(url='https://example.org/%72ef/code'), dict(url='http://example.org/')]:
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                check(self.appended(**{'name':'New Tool', 'url':'https://example.org/', **fields}))

    def test_duplicate_source(self):
        with self.assertRaises(ValueError):
            check(self.appended(name='Different Name',url=self.sample['url'].rstrip('/')+'/#pricing'))

    def test_valid_resource(self):
        check(self.appended(name='Another tool',url='https://example.org/pricing'))
