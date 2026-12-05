"""One-time public licensed media acquisition; emit bounded preview bytes for review.
No credentials, no writes to GitHub, no user photos.
"""
import base64, hashlib, io, sys, urllib.request
from PIL import Image, ImageOps
FILES={
  "thrips": "https://upload.wikimedia.org/wikipedia/commons/b/bf/Thrips_tabaci%2C_Frankliniella_occidentalis.jpg",
  "whitefly": "https://upload.wikimedia.org/wikipedia/commons/0/01/Bemisia_tabaci_from_USDA_1.jpg",
  "spider": "https://upload.wikimedia.org/wikipedia/commons/c/c5/Tetranychus-urticae.jpg",
  "phyt": "https://upload.wikimedia.org/wikipedia/commons/a/a8/5411484-PPT-Phytophthora_blight_%28Phytophthora_capsici%29.jpg",
  "mildew": "https://upload.wikimedia.org/wikipedia/commons/8/8f/5573619-PPT-powdery_mildew_%28Leveillula_taurica%29.jpg",
  "botrytis": "https://upload.wikimedia.org/wikipedia/commons/7/77/Paprika_Botrytisbefall-nah.jpg",
  "shears": "https://upload.wikimedia.org/wikipedia/commons/1/15/Pruning_shears.jpg",
  "trap": "https://upload.wikimedia.org/wikipedia/commons/e/e6/Yellow_sticker_trap.jpg",
  "phmeter": "https://upload.wikimedia.org/wikipedia/commons/0/0f/PH_meter.jpg",
  "sunscald": "https://upload.wikimedia.org/wikipedia/commons/6/6e/5411486-PPT-Suncald_on_exposed_bell_pepper_fruit.jpg",
  "drip": "https://upload.wikimedia.org/wikipedia/commons/2/2c/Drip_irrigation.jpg",
  "manifold": "https://upload.wikimedia.org/wikipedia/commons/a/a1/Uninstalled_drip_irrigation_set_up.jpg",
  "ec": "https://upload.wikimedia.org/wikipedia/commons/3/36/Electrical_conductivity_meter.jpg"
}
FILES.update({"aphid":"https://upload.wikimedia.org/wikipedia/commons/c/cc/Paprika_mit_Blattlaus_Befall-2-Josef_Schlaghecken.jpg","leafminer":"https://upload.wikimedia.org/wikipedia/commons/6/6c/2510028-PPT-Leafminer_fly_%28Genus_Liriomyza%29.jpg","nematode":"https://upload.wikimedia.org/wikipedia/commons/c/c7/Meloidogyne_incognita_at_Capsicum_spp_%2801%29.jpg","bacterialspot":"https://upload.wikimedia.org/wikipedia/commons/0/0f/Bacterial_leaf_spot_of_pepper_%28Capsicum_sp.%29_%2843614805831%29.jpg","spottedwilt":"https://upload.wikimedia.org/wikipedia/commons/0/0d/Pepper_infected_with_tomato_spotted_wilt_virus.jpg"})
FILES.update({"broadmite":"https://upload.wikimedia.org/wikipedia/commons/8/84/2510006-PPT-broad_mite_%28Polyphagotarsonemus_latus%29.jpg","bacterialwilt":"https://upload.wikimedia.org/wikipedia/commons/4/4b/Bacterial_wilt_of_bell_pepper_Vascular_necrosis_%2811092023406%29.jpg","anthracnose":"https://upload.wikimedia.org/wikipedia/commons/7/7a/Pepper_Disease_in_Tropical_Bonakanda.jpg"})
for key in sys.argv[1:]:
    try:
        req=urllib.request.Request(FILES[key],headers={"User-Agent":"CapsicumAcademy/4.1 (educational public media, https://github.com/NarendraY11/capsicum-academy)"})
        with urllib.request.urlopen(req,timeout=12) as r:
            if not r.geturl().startswith("https://upload.wikimedia.org/wikipedia/commons/"):raise ValueError("unexpected redirect")
            data=r.read(12_000_001)
        if len(data)>12_000_000:raise ValueError("image too large")
        with Image.open(io.BytesIO(data)) as im:
            if im.format!="JPEG":raise ValueError("unexpected format")
            im=ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((600,600))
            buf=io.BytesIO();im.save(buf,"JPEG",quality=70,optimize=True)
        payload=buf.getvalue()
        if not 1000<len(payload)<160000:raise ValueError("unexpected preview size")
        print("MEDIA_SHA",key,hashlib.sha256(payload).hexdigest(),len(payload),flush=True)
        b=base64.b64encode(payload).decode("ascii")
        for n in range(0,len(b),800):print("MEDIA_CHUNK",key,n//800,b[n:n+800],flush=True)
        print("MEDIA_DONE",key,flush=True)
    except Exception as ex:
        print("MEDIA_UNAVAILABLE",key,type(ex).__name__,str(ex)[:160],flush=True)
