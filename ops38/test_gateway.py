import io,json,unittest,importlib.util,pathlib
spec=importlib.util.spec_from_file_location("gateway",pathlib.Path(__file__).with_name("ha_gateway.py"))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class FakeResponse(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self,*args): self.close()
class FakeOpener:
    def __init__(self,raw): self.raw=raw
    def open(self,req,timeout):
        assert req.get_method()=="GET"
        assert req.full_url.endswith("/api/states/sensor.t")
        assert req.get_header("Authorization")=="Bearer fake-test-token"
        return FakeResponse(json.dumps(self.raw).encode())
class TestGateway(unittest.TestCase):
    def test_units_and_unavailable(self):
        items=m.validate_config([{"id":"sensor.t","metric":"temperature","zone":"Pilot"}])
        raw={"entity_id":"sensor.t","state":"25.2","last_updated":"2026-12-05T00:00:00+00:00","attributes":{"unit_of_measurement":"°C"}}
        s=m.collect(items,"https://fake.invalid","fake-test-token",FakeOpener(raw))
        self.assertEqual(s["readings"][0]["value"],25.2)
        self.assertNotIn("fake-test-token",json.dumps(s))
        raw["attributes"]["unit_of_measurement"]="°F"
        self.assertIsNone(m.collect(items,"https://fake.invalid","fake-test-token",FakeOpener(raw))["readings"][0]["value"])
        raw["state"]="unavailable"
        self.assertIsNone(m.collect(items,"https://fake.invalid","fake-test-token",FakeOpener(raw))["readings"][0]["value"])
    def test_validation(self):
        with self.assertRaises(ValueError):m.validate_config([{"id":"sensor/../../api","metric":"temperature","zone":"Pilot"}])
        with self.assertRaises(ValueError):m.validate_config([{"id":"sensor.t","metric":"pump","zone":"Pilot"}])
    def test_dashboard_escapes_and_exposes_no_token(self):
        raw={"capturedAt":"now","readings":[{"zone":"<script>","metric":"temperature","value":None,"unit":"°C","at":"2026-12-05T00:00:00+00:00"}]}
        page=m.dashboard(raw).decode()
        self.assertNotIn("<script>",page)
        self.assertIn("&lt;script&gt;",page)
        self.assertIn("UNAVAILABLE",page)
if __name__=="__main__":unittest.main()
