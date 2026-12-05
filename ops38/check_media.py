import hashlib,json,pathlib
m=json.loads(pathlib.Path("ops38/media/manifest.json").read_text())
assert len(m)==13
for key,rec in m.items():
 p=pathlib.Path(rec["file"])
 b=p.read_bytes()
 assert len(b)==rec["bytes"],key
 assert hashlib.sha256(b).hexdigest()==rec["sha256"],key
 assert b.startswith(b"\xff\xd8"),key
print("Verified",len(m),"credited local JPEG files against acquisition hashes")
