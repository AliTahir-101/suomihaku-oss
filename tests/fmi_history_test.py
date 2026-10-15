import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location("capture",pathlib.Path(__file__).parents[1]/"scripts/fmi-history-capture.py");m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class History(unittest.TestCase):
 def setUp(self):self.body=(pathlib.Path(__file__).parent/"fixtures/fmi/history.xml").read_bytes()
 def test_fixture(self):
  d=m.parse(self.body,"2025-01-01","2025-01-02")
  self.assertEqual(len(d["stations"]),1);self.assertEqual(len(d["rows"]),2);self.assertEqual(d["rows"][0][0],"100683");self.assertIsNone(d["rows"][0][5]);self.assertEqual(d["rows"][0][2],-1.9)
 def test_partial_and_out_of_range(self):
  with self.assertRaises(ValueError):m.parse(self.body.replace(b'numberReturned="1"',b'numberReturned="0"'),"2025-01-01","2025-01-02")
  with self.assertRaises(ValueError):m.parse(self.body,"2025-01-02","2025-01-02")
 def test_entity_rejected(self):
  with self.assertRaises(ValueError):m.parse(b'<!DOCTYPE foo>'+self.body,"2025-01-01","2025-01-02")
if __name__=="__main__":unittest.main()
