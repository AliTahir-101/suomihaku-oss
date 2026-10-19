import importlib.util
from pathlib import Path
import tempfile
import unittest
spec=importlib.util.spec_from_file_location("review",Path(__file__).resolve().parents[1]/"brain-jeffy-review.py")
review=importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)

class ReviewGuards(unittest.TestCase):
    def test_unknown_pickle_rejected_before_deserialization(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"model.pkl"
            path.write_bytes(b"cos\nsystem\n(S'echo should-not-execute'\ntR.")
            with self.assertRaisesRegex(ValueError,"Unreviewed"):
                review.reviewed_scaler(path,"en")
    def test_input_limits_before_encoder(self):
        for language,text in [("xx","hello"),("fi",""),("en","x"*1501)]:
            with self.assertRaisesRegex(ValueError,"Invalid classifier input"):
                review.predict(None,{},language,text)

if __name__=="__main__":unittest.main()
