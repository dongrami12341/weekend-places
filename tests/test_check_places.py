import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from check_places import validate_data, decode_image

class DataChecks(unittest.TestCase):
    def setUp(self):
        self.data = {'regions': ['서울'], 'places': [{'region': '서울', 'name': '명소', 'desc': '설명', 'indoor': False, 'image': 'images/sample.svg'}]}
    def test_valid_data(self):
        self.assertEqual(validate_data(self.data), [])
    def test_missing_required_fields(self):
        for key in ('region', 'name', 'desc', 'image'):
            data = copy.deepcopy(self.data)
            del data['places'][0][key]
            self.assertTrue(any(key in error for error in validate_data(data)))
    def test_boolean_is_required(self):
        for value in ('true', 0, 1, None):
            self.data['places'][0]['indoor'] = value
            self.assertTrue(any('indoor' in error for error in validate_data(self.data)))
    def test_unknown_region_and_duplicate(self):
        self.data['places'].append(copy.deepcopy(self.data['places'][0]))
        self.assertTrue(any('duplicate' in error for error in validate_data(self.data)))
        self.data['places'][0]['region'] = '부산'
        self.assertTrue(any('unknown region' in error for error in validate_data(self.data)))
    def test_html_is_not_an_image(self):
        with self.assertRaises(Exception):
            decode_image(b'<html>not an image</html>', 'image/png', 'fake.png')
        with self.assertRaises(ValueError):
            decode_image(b'<html/>', 'image/svg+xml', 'fake.svg')
        decode_image(b'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', 'image/svg+xml', 'ok.svg')

if __name__ == '__main__':
    unittest.main()
